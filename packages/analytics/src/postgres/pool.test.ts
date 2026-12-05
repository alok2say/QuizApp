import { describe, expect, test } from 'vitest'
import { resolveConnectionString } from './pool.ts'

describe('resolveConnectionString', () => {
  test('prefers ANALYTICS_DATABASE_URL', () => {
    expect(resolveConnectionString({ ANALYTICS_DATABASE_URL: 'postgres://a', DATABASE_URL: 'postgres://b' })).toBe('postgres://a')
  })
  test('falls back to the app database', () => {
    expect(resolveConnectionString({ DATABASE_URL: 'postgres://b' })).toBe('postgres://b')
  })
  test('blank values count as unset', () => {
    expect(resolveConnectionString({ ANALYTICS_DATABASE_URL: ' ', DATABASE_URL: 'postgres://b' })).toBe('postgres://b')
  })
  test('neither set: a clear error', () => {
    expect(() => resolveConnectionString({})).toThrow(/ANALYTICS_DATABASE_URL or DATABASE_URL/)
  })
})
