import { beforeEach, describe, expect, test, vi } from 'vitest'
import { addCode, importCodes, listCodes, releaseCode, revokeCode } from './admin'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    accessCode: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
  },
}))
vi.mock('@/lib/password', () => ({ hashPassword: vi.fn(async (plain: string) => `hash(${plain})`) }))

import { prisma } from '@/lib/prisma'

beforeEach(() => vi.clearAllMocks())

describe('listCodes', () => {
  test('returns rows newest first with who claimed them, never the hash', async () => {
    vi.mocked(prisma.accessCode.findMany).mockResolvedValue([])
    await listCodes()
    const args = vi.mocked(prisma.accessCode.findMany).mock.calls[0][0]
    expect(args?.orderBy).toEqual({ createdAt: 'desc' })
    expect(args?.select).not.toHaveProperty('passwordHash')
    expect(args?.select?.claimedBy).toEqual({ select: { id: true, email: true, name: true } })
  })
})

describe('addCode', () => {
  test('stores the normalized code and a hashed password', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    expect(await addCode(' abc ', 'pw')).toEqual({ ok: true })
    expect(prisma.accessCode.create).toHaveBeenCalledWith({ data: { code: 'ABC', passwordHash: 'hash(pw)' } })
  })

  test('trims the password, the same way CSV import does', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    await addCode('abc', ' abc123 ')
    expect(prisma.accessCode.create).toHaveBeenCalledWith({ data: { code: 'ABC', passwordHash: 'hash(abc123)' } })
  })

  test('refuses an invalid code, an empty password or a duplicate', async () => {
    expect(await addCode('a@b', 'pw')).toMatchObject({ ok: false })
    expect(await addCode('abc', ' ')).toMatchObject({ ok: false })
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ id: 'x' } as never)
    expect(await addCode('abc', 'pw')).toEqual({ ok: false, error: 'ABC is already on the list.' })
    expect(prisma.accessCode.create).not.toHaveBeenCalled()
  })
})

describe('importCodes', () => {
  test('adds new codes once, skips ones already on the list', async () => {
    vi.mocked(prisma.accessCode.findMany).mockResolvedValue([{ code: 'ABC' }] as never)
    const result = await importCodes('code,password\nABC,p1\nnew,p2\nnew,p3\n')
    expect(result).toEqual({ added: 1, skipped: ['ABC'], invalid: [] })
    expect(prisma.accessCode.createMany).toHaveBeenCalledWith({ data: [{ code: 'NEW', passwordHash: 'hash(p2)' }] })
  })

  test('passes invalid rows through and writes nothing when no rows are new', async () => {
    vi.mocked(prisma.accessCode.findMany).mockResolvedValue([] as never)
    const result = await importCodes('code,password\nx@y,pw\n')
    expect(result).toEqual({ added: 0, skipped: [], invalid: [{ line: 2, reason: "Code can't contain @" }] })
    expect(prisma.accessCode.createMany).not.toHaveBeenCalled()
  })
})

describe('revokeCode', () => {
  test('deletes an unused code', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ id: 'c1', claimedByUserId: null } as never)
    expect(await revokeCode('c1')).toEqual({ ok: true })
    expect(prisma.accessCode.delete).toHaveBeenCalledWith({ where: { id: 'c1' } })
  })

  test('refuses a used code and a missing one', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ id: 'c1', claimedByUserId: 'u1' } as never)
    expect(await revokeCode('c1')).toMatchObject({ ok: false, status: 409 })
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    expect(await revokeCode('c1')).toMatchObject({ ok: false, status: 404 })
    expect(prisma.accessCode.delete).not.toHaveBeenCalled()
  })
})

describe('releaseCode', () => {
  test('unlinks a used code', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ id: 'c1', claimedByUserId: 'u1' } as never)
    expect(await releaseCode('c1')).toEqual({ ok: true })
    expect(prisma.accessCode.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { claimedByUserId: null, claimedAt: null },
    })
  })

  test('refuses an unused code and a missing one', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ id: 'c1', claimedByUserId: null } as never)
    expect(await releaseCode('c1')).toMatchObject({ ok: false, status: 409 })
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    expect(await releaseCode('c1')).toMatchObject({ ok: false, status: 404 })
    expect(prisma.accessCode.update).not.toHaveBeenCalled()
  })
})
