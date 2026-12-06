import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/credentials', () => ({ verifyCredentials: vi.fn() }))

import { verifyCredentials } from '@/lib/credentials'
import { linkVisitor, record } from '@/lib/analytics'
import { logIn } from './logIn'

const user = { id: 'u1', email: 'a@b.com', role: 'USER' as const }

describe('logIn', () => {
  test('email login: login_succeeded; the browser is not linked (only sign-up links, see reader)', async () => {
    vi.mocked(verifyCredentials).mockResolvedValue(user)
    expect(await logIn('a@b.com', 'pw', '1.1.1.1')).toEqual(user)
    expect(record).toHaveBeenCalledWith('login_succeeded', { method: 'email' }, { userId: 'u1' })
    // a first login on someone else's browser must not claim their anonymous visits
    expect(linkVisitor).not.toHaveBeenCalled()
  })

  test('code login refused: login_failed mismatch, without the code', async () => {
    vi.mocked(verifyCredentials).mockResolvedValue(null)
    expect(await logIn('ABC123', 'pw', '1.1.1.1')).toBeNull()
    expect(record).toHaveBeenCalledWith('login_failed', { method: 'code', reason: 'mismatch' })
    expect(JSON.stringify(vi.mocked(record).mock.calls)).not.toContain('ABC123')
  })

  test('rate limited: login_failed rate_limited, and the error still reaches the form', async () => {
    vi.mocked(verifyCredentials).mockRejectedValue(new Error('RATE_LIMITED:3'))
    await expect(logIn('ABC123', 'pw', '1.1.1.1')).rejects.toThrow('RATE_LIMITED:3')
    expect(record).toHaveBeenCalledWith('login_failed', { method: 'code', reason: 'rate_limited' })
  })

  test('any other error is passed on, not recorded as a failed login', async () => {
    vi.mocked(verifyCredentials).mockRejectedValue(new Error('db down'))
    await expect(logIn('a@b.com', 'pw', '1.1.1.1')).rejects.toThrow('db down')
    expect(record).not.toHaveBeenCalled()
  })
})
