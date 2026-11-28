import { beforeEach, describe, expect, test, vi } from 'vitest'
import { beginAttempt, clientIp, WINDOW_MS } from './rateLimit'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    codeAttempt: { count: vi.fn(), findFirst: vi.fn(), create: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() },
  },
}))

import { prisma } from '@/lib/prisma'

const now = new Date('2026-11-29T10:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms)
const args = { ip: '1.1.1.1', code: 'ABC', now }

// counts include this attempt's own row, which is written first
function counts(code: number, ip: number) {
  vi.mocked(prisma.codeAttempt.count).mockImplementation((async (a: { where: { code?: string } }) =>
    a.where.code ? code : ip) as never)
}

describe('clientIp', () => {
  test('takes the first forwarded address', () => {
    expect(clientIp('1.2.3.4, 10.0.0.1')).toBe('1.2.3.4')
  })

  test('falls back to a fixed key without the header', () => {
    expect(clientIp(null)).toBe('local')
    expect(clientIp(undefined)).toBe('local')
    expect(clientIp('  ')).toBe('local')
  })
})

describe('beginAttempt', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(prisma.codeAttempt.create).mockResolvedValue({ id: 'a1' } as never)
  })

  test('writes its own row before counting, so parallel guesses see each other', async () => {
    const order: string[] = []
    vi.mocked(prisma.codeAttempt.create).mockImplementation((async () => {
      order.push('create')
      return { id: 'a1' }
    }) as never)
    vi.mocked(prisma.codeAttempt.count).mockImplementation((async () => {
      order.push('count')
      return 1
    }) as never)
    await beginAttempt(args)
    expect(order[0]).toBe('create')
    expect(prisma.codeAttempt.create).toHaveBeenCalledWith({ data: { ip: '1.1.1.1', code: 'ABC', createdAt: now } })
  })

  test('the 10th failure for a code is still checked, the 11th is not', async () => {
    counts(10, 10)
    expect(await beginAttempt(args)).toMatchObject({ limited: false })
    counts(11, 11)
    vi.mocked(prisma.codeAttempt.findFirst).mockResolvedValue({ createdAt: ago(60_000) } as never)
    expect(await beginAttempt(args)).toEqual({ limited: true, retryAfterMinutes: 14 })
  })

  test('limits at the 51st attempt from one IP', async () => {
    counts(1, 50)
    expect(await beginAttempt(args)).toMatchObject({ limited: false })
    counts(1, 51)
    vi.mocked(prisma.codeAttempt.findFirst).mockResolvedValue({ createdAt: ago(14 * 60_000 + 30_000) } as never)
    expect(await beginAttempt(args)).toEqual({ limited: true, retryAfterMinutes: 1 })
  })

  test('a limited attempt removes its own row, so waiting is not extended', async () => {
    counts(11, 0)
    vi.mocked(prisma.codeAttempt.findFirst).mockResolvedValue({ createdAt: ago(60_000) } as never)
    await beginAttempt(args)
    expect(prisma.codeAttempt.delete).toHaveBeenCalledWith({ where: { id: 'a1' } })
  })

  test('succeed() removes the row: only failures are kept', async () => {
    counts(1, 1)
    const attempt = await beginAttempt(args)
    expect(prisma.codeAttempt.delete).not.toHaveBeenCalled()
    if (attempt.limited) throw new Error('expected an open attempt')
    await attempt.succeed()
    expect(prisma.codeAttempt.delete).toHaveBeenCalledWith({ where: { id: 'a1' } })
  })

  test('only counts rows inside the window and prunes older ones', async () => {
    counts(1, 1)
    await beginAttempt(args)
    const since = ago(WINDOW_MS)
    expect(prisma.codeAttempt.count).toHaveBeenCalledWith({ where: { code: 'ABC', createdAt: { gt: since } } })
    expect(prisma.codeAttempt.count).toHaveBeenCalledWith({ where: { ip: '1.1.1.1', createdAt: { gt: since } } })
    expect(prisma.codeAttempt.deleteMany).toHaveBeenCalledWith({ where: { createdAt: { lt: since } } })
  })
})
