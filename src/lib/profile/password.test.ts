import { beforeEach, describe, expect, test, vi } from 'vitest'
import { changePassword, passwordChangeSchema } from './password'

vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: vi.fn(), update: vi.fn() } } }))
vi.mock('@/lib/password', () => ({
  hashPassword: vi.fn(async (plain: string) => `hash(${plain})`),
  verifyPassword: vi.fn(async (plain: string, hash: string) => hash === `hash(${plain})`),
}))

import { prisma } from '@/lib/prisma'

beforeEach(() => vi.clearAllMocks())

const valid = { currentPassword: 'oldpassword', newPassword: 'newpassword', confirmPassword: 'newpassword' }
const issue = (input: object) => passwordChangeSchema.safeParse(input).error?.issues[0].message

describe('passwordChangeSchema', () => {
  test('accepts a valid change', () => {
    expect(passwordChangeSchema.safeParse(valid).success).toBe(true)
  })
  test('needs the current password', () => {
    expect(issue({ ...valid, currentPassword: '' })).toMatch(/current password/i)
  })
  test('new password: 8+ characters, not only spaces', () => {
    expect(issue({ ...valid, newPassword: 'short', confirmPassword: 'short' })).toMatch(/8 characters/)
    expect(issue({ ...valid, newPassword: '         ', confirmPassword: '         ' })).toMatch(/spaces/i)
  })
  test('the two new passwords must match', () => {
    expect(issue({ ...valid, confirmPassword: 'different1' })).toMatch(/don't match/i)
  })
  test('the new password must differ from the current one', () => {
    expect(issue({ ...valid, newPassword: 'oldpassword', confirmPassword: 'oldpassword' })).toMatch(/different/i)
  })
})

describe('changePassword', () => {
  test('a wrong current password changes nothing', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ passwordHash: 'hash(realpassword)' } as never)
    expect(await changePassword('u1', 'guess', 'newpassword')).toBe('wrong-current')
    expect(prisma.user.update).not.toHaveBeenCalled()
  })
  test('a missing user counts as wrong-current', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    expect(await changePassword('u1', 'x', 'newpassword')).toBe('wrong-current')
  })
  test('the right current password stores the new hash', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ passwordHash: 'hash(oldpassword)' } as never)
    expect(await changePassword('u1', 'oldpassword', 'newpassword')).toBe('ok')
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { passwordHash: 'hash(newpassword)' } })
  })
})
