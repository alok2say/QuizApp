import { describe, expect, test } from 'vitest'
import { CODE_ALPHABET, generateCode, isValidCode, looksLikeEmail, normalizeCode } from './codes'

describe('access code helpers', () => {
  test('normalizeCode trims and upper-cases', () => {
    expect(normalizeCode('  abc123 ')).toBe('ABC123')
  })

  test('isValidCode rejects empty, @ and inner whitespace', () => {
    expect(isValidCode('ABC123')).toBe(true)
    expect(isValidCode('   ')).toBe(false)
    expect(isValidCode('A@B')).toBe(false)
    expect(isValidCode('AB C')).toBe(false)
    expect(isValidCode('A'.repeat(65))).toBe(false)
  })

  test('looksLikeEmail is true only with an @', () => {
    expect(looksLikeEmail('a@b.com')).toBe(true)
    expect(looksLikeEmail('ABC123')).toBe(false)
  })

  test('generateCode makes 10 unambiguous characters', () => {
    expect(CODE_ALPHABET).toHaveLength(32)
    expect(generateCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/)
    expect(new Set(Array.from({ length: 50 }, generateCode)).size).toBe(50)
  })
})
