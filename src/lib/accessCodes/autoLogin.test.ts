import { describe, expect, it, vi } from 'vitest'
import { codeSignupLoginPassword, logInAfterCodeSignup } from './autoLogin'

describe('logInAfterCodeSignup', () => {
  it('signs in with the code as the identifier and reports success', async () => {
    const signIn = vi.fn().mockResolvedValue({ ok: true })
    expect(await logInAfterCodeSignup(signIn as never, 'abc123', 'pw')).toBe(true)
    expect(signIn).toHaveBeenCalledWith('credentials', { identifier: 'abc123', password: 'pw', redirect: false })
  })

  it('reports failure when sign-in is refused', async () => {
    const signIn = vi.fn().mockResolvedValue({ ok: false, error: 'CredentialsSignin' })
    expect(await logInAfterCodeSignup(signIn as never, 'abc123', 'pw')).toBe(false)
  })

  it('reports failure instead of throwing when sign-in errors', async () => {
    const signIn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await logInAfterCodeSignup(signIn as never, 'abc123', 'pw')).toBe(false)
  })
})

describe('codeSignupLoginPassword', () => {
  it("uses the code's password when kept, the new one when set", () => {
    expect(codeSignupLoginPassword('keep', 'c', 'o')).toBe('c')
    expect(codeSignupLoginPassword('own', 'c', 'o')).toBe('o')
  })
})
