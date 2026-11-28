import { describe, it, expect } from 'vitest'
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password'

describe('password hashing', () => {
  it('the dummy hash is a real bcrypt hash (same cost) that matches nothing', async () => {
    expect(DUMMY_PASSWORD_HASH).toMatch(/^\$2b\$10\$/)
    expect(await verifyPassword('', DUMMY_PASSWORD_HASH)).toBe(false)
    expect(await verifyPassword('password', DUMMY_PASSWORD_HASH)).toBe(false)
  })

  it('produces a hash different from the plaintext', async () => {
    const hash = await hashPassword('correct-horse-battery-staple')
    expect(hash).not.toBe('correct-horse-battery-staple')
  })

  it('verifies a correct password against its hash', async () => {
    const hash = await hashPassword('correct-horse-battery-staple')
    expect(await verifyPassword('correct-horse-battery-staple', hash)).toBe(true)
  })

  it('rejects an incorrect password against a hash', async () => {
    const hash = await hashPassword('correct-horse-battery-staple')
    expect(await verifyPassword('wrong-password', hash)).toBe(false)
  })
})
