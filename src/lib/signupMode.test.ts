import { afterEach, describe, expect, it, vi } from 'vitest'
import { codeSignupLoginPassword, signupMode, signupPath } from './signupMode'

describe('signupMode', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('defaults to code when unset', () => {
    vi.stubEnv('SIGNUP_MODE', undefined)
    expect(signupMode()).toBe('code')
  })

  it('is open only for "open", ignoring case and spaces', () => {
    vi.stubEnv('SIGNUP_MODE', 'open')
    expect(signupMode()).toBe('open')
    vi.stubEnv('SIGNUP_MODE', ' Open ')
    expect(signupMode()).toBe('open')
  })

  it('treats any other value as code', () => {
    vi.stubEnv('SIGNUP_MODE', 'code')
    expect(signupMode()).toBe('code')
    vi.stubEnv('SIGNUP_MODE', 'banana')
    expect(signupMode()).toBe('code')
  })
})

describe('signupPath', () => {
  it('points at the sign-up page for the mode', () => {
    expect(signupPath('open')).toBe('/signup')
    expect(signupPath('code')).toBe('/signup/code')
  })
})

describe('codeSignupLoginPassword', () => {
  it("uses the code's password when kept, the new one when set", () => {
    expect(codeSignupLoginPassword('keep', 'c', 'o')).toBe('c')
    expect(codeSignupLoginPassword('own', 'c', 'o')).toBe('o')
  })
})
