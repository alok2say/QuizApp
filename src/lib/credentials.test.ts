import { describe, it, expect, vi, beforeEach } from 'vitest'
import { verifyCredentials } from './credentials'

vi.mock('@/lib/prisma', () => ({
  prisma: { user: { findUnique: vi.fn() }, accessCode: { findUnique: vi.fn() } },
}))
vi.mock('@/lib/password', () => ({
  DUMMY_PASSWORD_HASH: 'dummy-hash',
  verifyPassword: vi.fn(),
}))
vi.mock('@/lib/accessCodes/rateLimit', () => ({ beginAttempt: vi.fn() }))

import { prisma } from '@/lib/prisma'
import { verifyPassword } from '@/lib/password'
import { beginAttempt } from '@/lib/accessCodes/rateLimit'

const ip = '1.1.1.1'
const user = { id: 'u1', email: 'user@example.com', passwordHash: 'hashed', role: 'USER' }
const succeed = vi.fn()

describe('verifyCredentials', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(beginAttempt).mockResolvedValue({ limited: false, succeed })
  })

  describe('by email', () => {
    it('returns null when no user matches the email', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
      expect(await verifyCredentials('nobody@example.com', 'password123', ip)).toBeNull()
    })

    it('returns null when the password does not match', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(user as never)
      vi.mocked(verifyPassword).mockResolvedValue(false)
      expect(await verifyCredentials('user@example.com', 'wrong', ip)).toBeNull()
    })

    it('returns the user id/email/role when the password matches', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ ...user, role: 'ADMIN' } as never)
      vi.mocked(verifyPassword).mockResolvedValue(true)
      const result = await verifyCredentials('user@example.com', 'correct', ip)
      expect(result).toEqual({ id: 'u1', email: 'user@example.com', role: 'ADMIN' })
    })

    it('trims the email and is never rate-limited', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
      await verifyCredentials(' user@example.com ', 'pw', ip)
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'user@example.com' } })
      expect(beginAttempt).not.toHaveBeenCalled()
    })
  })

  describe('by code', () => {
    it("looks the code up normalized and checks the claimant's own password", async () => {
      vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ claimedBy: user } as never)
      vi.mocked(verifyPassword).mockResolvedValue(true)
      const result = await verifyCredentials(' abc123 ', 'theirs', ip)
      expect(beginAttempt).toHaveBeenCalledWith({ ip, code: 'ABC123' })
      expect(prisma.accessCode.findUnique).toHaveBeenCalledWith({ where: { code: 'ABC123' }, include: { claimedBy: true } })
      expect(verifyPassword).toHaveBeenCalledWith('theirs', 'hashed')
      expect(result).toEqual({ id: 'u1', email: 'user@example.com', role: 'USER' })
      expect(succeed).toHaveBeenCalled()
    })

    it('an unclaimed or released code never logs in, and stays a failure', async () => {
      vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ claimedBy: null } as never)
      vi.mocked(verifyPassword).mockResolvedValue(false)
      expect(await verifyCredentials('abc123', 'pw', ip)).toBeNull()
      expect(succeed).not.toHaveBeenCalled()
    })

    it('an unclaimed or unknown code still runs a comparison, so timing reveals nothing', async () => {
      vi.mocked(prisma.accessCode.findUnique).mockResolvedValue(null)
      vi.mocked(verifyPassword).mockResolvedValue(true)
      // even a "matching" dummy comparison must never log anyone in
      expect(await verifyCredentials('abc123', 'pw', ip)).toBeNull()
      expect(verifyPassword).toHaveBeenCalledWith('pw', 'dummy-hash')
    })

    it('a wrong password stays a failure', async () => {
      vi.mocked(prisma.accessCode.findUnique).mockResolvedValue({ claimedBy: user } as never)
      vi.mocked(verifyPassword).mockResolvedValue(false)
      expect(await verifyCredentials('abc123', 'bad', ip)).toBeNull()
      expect(succeed).not.toHaveBeenCalled()
    })

    it('when limited, throws with the wait and checks nothing', async () => {
      vi.mocked(beginAttempt).mockResolvedValue({ limited: true, retryAfterMinutes: 7 })
      await expect(verifyCredentials('abc123', 'pw', ip)).rejects.toThrow('RATE_LIMITED:7')
      expect(prisma.accessCode.findUnique).not.toHaveBeenCalled()
      expect(verifyPassword).not.toHaveBeenCalled()
    })
  })
})
