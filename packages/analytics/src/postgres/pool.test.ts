import { describe, expect, test, vi } from 'vitest'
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

describe('createPool', () => {
  test('a dropped idle connection is reported, not an uncaught crash', async () => {
    const { createPool } = await import('./pool.ts')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const pool = createPool('postgres://user:pw@127.0.0.1:1/none')
    expect(pool.listenerCount('error')).toBeGreaterThan(0)
    expect(() => pool.emit('error', new Error('terminating connection due to administrator command'))).not.toThrow()
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[analytics\].*terminating connection/))
    warn.mockRestore()
    await pool.end()
  })

  test('connecting gives up quickly instead of holding a request', async () => {
    const { createPool } = await import('./pool.ts')
    const pool = createPool('postgres://user:pw@127.0.0.1:1/none')
    expect(pool.options.connectionTimeoutMillis).toBe(2000)
    expect(pool.options.idleTimeoutMillis).toBe(10_000)
    await pool.end()
  })
})
