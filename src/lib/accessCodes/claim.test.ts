import { beforeEach, describe, expect, test, vi } from 'vitest'
import { Prisma } from '@prisma/client'
import { checkCode, claimCodeAndCreateUser } from './claim'

const tx = { user: { create: vi.fn() }, accessCode: { updateMany: vi.fn() } }

vi.mock('@/lib/prisma', () => ({
  prisma: {
    accessCode: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}))
vi.mock('@/lib/password', () => ({
  DUMMY_PASSWORD_HASH: 'dummy-hash',
  verifyPassword: vi.fn(),
  hashPassword: vi.fn(async (plain: string) => `hash(${plain})`),
}))
vi.mock('./rateLimit', () => ({ beginAttempt: vi.fn() }))

import { prisma } from '@/lib/prisma'
import { verifyPassword } from '@/lib/password'
import { beginAttempt } from './rateLimit'

const unclaimed = { id: 'code1', code: 'ABC123', passwordHash: 'h', claimedByUserId: null }
const ip = '1.1.1.1'
// succeed() = "not a failure": the attempt row is removed
const succeed = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(beginAttempt).mockResolvedValue({ limited: false, succeed })
  vi.mocked(prisma.$transaction).mockImplementation((async (fn: (t: typeof tx) => unknown) => fn(tx)) as never)
})

describe('checkCode', () => {
  test('looks the code up normalized', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    await checkCode({ code: ' abc123 ', password: 'pw', ip })
    expect(prisma.accessCode.findUnique).toHaveBeenCalledWith({ where: { code: 'ABC123' } })
  })

  test('when limited, does not look at the pair', async () => {
    vi.mocked(beginAttempt).mockResolvedValue({ limited: true, retryAfterMinutes: 5 })
    expect(await checkCode({ code: 'abc123', password: 'pw', ip })).toEqual({ status: 'limited', retryAfterMinutes: 5 })
    expect(beginAttempt).toHaveBeenCalledWith({ ip, code: 'ABC123' })
    expect(prisma.accessCode.findUnique).not.toHaveBeenCalled()
    expect(verifyPassword).not.toHaveBeenCalled()
  })

  test('an unknown code is a mismatch that stays a failure', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    vi.mocked(verifyPassword).mockResolvedValue(false)
    expect(await checkCode({ code: 'nope', password: 'pw', ip })).toEqual({ status: 'mismatch' })
    expect(succeed).not.toHaveBeenCalled()
  })

  test('an unknown code still runs a password comparison, so timing reveals nothing', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
    vi.mocked(verifyPassword).mockResolvedValue(false)
    await checkCode({ code: 'nope', password: 'pw', ip })
    expect(verifyPassword).toHaveBeenCalledWith('pw', 'dummy-hash')
  })

  test('a wrong password is a mismatch that stays a failure', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(unclaimed as never)
    vi.mocked(verifyPassword).mockResolvedValue(false)
    expect(await checkCode({ code: 'abc123', password: 'bad', ip })).toEqual({ status: 'mismatch' })
    expect(succeed).not.toHaveBeenCalled()
  })

  test('the right password on a claimed code says claimed, not a failure', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ ...unclaimed, claimedByUserId: 'u1' } as never)
    vi.mocked(verifyPassword).mockResolvedValue(true)
    expect(await checkCode({ code: 'abc123', password: 'pw', ip })).toEqual({ status: 'claimed' })
    expect(succeed).toHaveBeenCalled()
  })

  test('the right password on an unclaimed code is ok, not a failure', async () => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(unclaimed as never)
    vi.mocked(verifyPassword).mockResolvedValue(true)
    expect(await checkCode({ code: 'abc123', password: 'pw', ip })).toEqual({ status: 'ok', codeId: 'code1' })
    expect(succeed).toHaveBeenCalled()
  })
})

describe('claimCodeAndCreateUser', () => {
  const profile = { email: 'new@example.com', name: 'Dr A', mobile: '+91 98765 43210', institution: 'AIIMS' }

  beforeEach(() => {
    vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(unclaimed as never)
    vi.mocked(verifyPassword).mockResolvedValue(true)
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    tx.user.create.mockResolvedValue({ id: 'u-new' })
    tx.accessCode.updateMany.mockResolvedValue({ count: 1 })
  })

  test('passes a failed check straight through', async () => {
    vi.mocked(verifyPassword).mockResolvedValue(false)
    expect(await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'bad', ip, profile })).toEqual({ status: 'mismatch' })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  test('an existing email is refused before any write', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'old' } as never)
    expect(await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'pw', ip, profile })).toEqual({ status: 'emailTaken' })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  test("keeping the code's password hashes the code password", async () => {
    await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'codepw', ip, profile })
    expect(tx.user.create.mock.calls[0][0].data).toMatchObject({ ...profile, passwordHash: 'hash(codepw)' })
  })

  test('setting their own password hashes that instead', async () => {
    await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'codepw', ip, profile: { ...profile, password: 'mine1234' } })
    expect(tx.user.create.mock.calls[0][0].data.passwordHash).toBe('hash(mine1234)')
    expect(tx.user.create.mock.calls[0][0].data).not.toHaveProperty('password')
  })

  test('claims the code only if it is still unclaimed', async () => {
    expect(await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'pw', ip, profile })).toEqual({
      status: 'created',
      userId: 'u-new',
    })
    const args = tx.accessCode.updateMany.mock.calls[0][0]
    expect(args.where).toEqual({ id: 'code1', claimedByUserId: null })
    expect(args.data.claimedByUserId).toBe('u-new')
    expect(args.data.claimedAt).toBeInstanceOf(Date)
  })

  test('losing a race reports claimed and rolls the user back', async () => {
    tx.accessCode.updateMany.mockResolvedValue({ count: 0 })
    let committed = true
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: (t: typeof tx) => unknown) => {
      try {
        return await fn(tx)
      } catch (error) {
        committed = false
        throw error
      }
    }) as never)
    expect(await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'pw', ip, profile })).toEqual({ status: 'claimed' })
    expect(committed).toBe(false)
  })

  test('an email taken in the meantime reports emailTaken', async () => {
    tx.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['email'] },
      }),
    )
    expect(await claimCodeAndCreateUser({ code: 'abc123', codePassword: 'pw', ip, profile })).toEqual({ status: 'emailTaken' })
  })
})
