import { describe, expect, test } from 'vitest'
import { profileSchema } from './profile'

const base = { email: 'a@b.com' }
const parse = (extra: object) => profileSchema.safeParse({ ...base, ...extra })

describe('profileSchema', () => {
  test('needs a valid email', () => {
    expect(profileSchema.safeParse({}).success).toBe(false)
    expect(profileSchema.safeParse({ email: 'nope' }).success).toBe(false)
    expect(parse({}).success).toBe(true)
  })

  test('mobile: 7 to 15 digits with + - ( ) and spaces', () => {
    expect(parse({ mobile: '+91 98765-43210' }).success).toBe(true)
    expect(parse({ mobile: '(022) 2345 678' }).success).toBe(true)
    expect(parse({ mobile: '12345' }).success).toBe(false)
    expect(parse({ mobile: '98765abc43' }).success).toBe(false)
    expect(parse({ mobile: '1234567890123456' }).success).toBe(false)
  })

  test('limits name and institution length', () => {
    expect(parse({ name: 'a'.repeat(60) }).success).toBe(true)
    expect(parse({ name: 'a'.repeat(61) }).success).toBe(false)
    expect(parse({ institution: 'a'.repeat(121) }).success).toBe(false)
  })

  test('an own password needs 8 characters', () => {
    expect(parse({ password: 'short' }).success).toBe(false)
    expect(parse({ password: 'longenough' }).success).toBe(true)
  })

  test('an own password made only of spaces is rejected, not ignored', () => {
    const result = parse({ password: '        ' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toMatch(/spaces/i)
  })

  test('empty optional fields become undefined', () => {
    const result = parse({ name: '', mobile: ' ', institution: '', password: '' })
    expect(result.success).toBe(true)
    expect(result.data).toEqual(base)
  })
})
