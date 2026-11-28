import { beforeEach, describe, expect, test, vi } from 'vitest'
import { checkRateLimit, clientIp, recordFailure, WINDOW_MS } from './rateLimit'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    codeAttempt: { count: vi.fn(), findFirst: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  },
}))

import { prisma } from '@/lib/prisma'

const now = new Date('2026-11-29T10:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms)

// count() is called per code first, then per IP
function counts(code: number, ip: number) {
  vi.mocked(prisma.codeAttempt.count).mockImplementation((async (args: { where: { code?: string } }) =>
    args.where.code ? code : ip) as never)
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

describe('checkRateLimit', () => {
  beforeEach(() => vi.clearAllMocks())

  test('is not limited just under both limits', async () => {
    counts(9, 49)
    expect(await checkRateLimit({ ip: '1.1.1.1', code: 'ABC', now })).toEqual({ limited: false })
  })

  test('limits at 10 failures for one code', async () => {
    counts(10, 0)
    vi.mocked(prisma.codeAttempt.findFirst).mockResolvedValue({ createdAt: ago(60_000) } as never)
    expect(await checkRateLimit({ ip: '1.1.1.1', code: 'ABC', now })).toEqual({ limited: true, retryAfterMinutes: 14 })
  })

  test('limits at 50 failures from one IP', async () => {
    counts(0, 50)
    vi.mocked(prisma.codeAttempt.findFirst).mockResolvedValue({ createdAt: ago(14 * 60_000 + 30_000) } as never)
    expect(await checkRateLimit({ ip: '1.1.1.1', code: 'ABC', now })).toEqual({ limited: true, retryAfterMinutes: 1 })
  })

  test('only counts failures inside the window', async () => {
    counts(0, 0)
    await checkRateLimit({ ip: '1.1.1.1', code: 'ABC', now })
    const since = ago(WINDOW_MS)
    expect(prisma.codeAttempt.count).toHaveBeenCalledWith({ where: { code: 'ABC', createdAt: { gt: since } } })
    expect(prisma.codeAttempt.count).toHaveBeenCalledWith({ where: { ip: '1.1.1.1', createdAt: { gt: since } } })
  })
})

describe('recordFailure', () => {
  beforeEach(() => vi.clearAllMocks())

  test('stores the failure and prunes old rows', async () => {
    await recordFailure({ ip: '1.1.1.1', code: 'ABC', now })
    expect(prisma.codeAttempt.create).toHaveBeenCalledWith({ data: { ip: '1.1.1.1', code: 'ABC', createdAt: now } })
    expect(prisma.codeAttempt.deleteMany).toHaveBeenCalledWith({ where: { createdAt: { lt: ago(WINDOW_MS) } } })
  })
})
