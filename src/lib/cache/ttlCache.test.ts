import { describe, expect, test, vi } from 'vitest'
import { createTtlCache } from './ttlCache'

const at = (seconds: number) => new Date(Date.UTC(2026, 11, 6, 10, 0, seconds))

describe('createTtlCache', () => {
  test('loads once, then serves the same value until it is ttl old', async () => {
    const cache = createTtlCache<number>(180_000)
    const load = vi.fn(async () => 7)
    expect(await cache.get(at(0), load)).toEqual({ value: 7, at: at(0) })
    expect(await cache.get(at(179), load)).toEqual({ value: 7, at: at(0) })
    expect(load).toHaveBeenCalledTimes(1)
  })

  test('at ttl the value is stale and loaded again', async () => {
    const cache = createTtlCache<number>(180_000)
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2)
    await cache.get(at(0), load)
    expect(await cache.get(at(180), load)).toEqual({ value: 2, at: at(180) })
    expect(load).toHaveBeenCalledTimes(2)
  })

  test('a failed load is not kept: the error reaches the caller and the next call tries again', async () => {
    const cache = createTtlCache<number>(180_000)
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(3)
    await expect(cache.get(at(0), load)).rejects.toThrow('down')
    expect(await cache.get(at(1), load)).toEqual({ value: 3, at: at(1) })
  })

  test('callers arriving while a load is running share it instead of starting another', async () => {
    const cache = createTtlCache<number>(180_000)
    let finish!: (n: number) => void
    const load = vi.fn(() => new Promise<number>((resolve) => { finish = resolve }))
    const first = cache.get(at(0), load)
    const second = cache.get(at(0), load)
    finish(5)
    expect(await first).toEqual({ value: 5, at: at(0) })
    expect(await second).toEqual({ value: 5, at: at(0) })
    expect(load).toHaveBeenCalledTimes(1)
  })

  test('isFresh says whether get would answer from memory, without loading anything', async () => {
    const cache = createTtlCache<number>(180_000)
    const load = vi.fn(async () => 1)
    expect(cache.isFresh(at(0))).toBe(false)
    await cache.get(at(0), load)
    expect(cache.isFresh(at(179))).toBe(true)
    expect(cache.isFresh(at(180))).toBe(false)
    expect(load).toHaveBeenCalledTimes(1)
  })

  test('clear forgets the value, so the next get loads again', async () => {
    const cache = createTtlCache<number>(180_000)
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2)
    await cache.get(at(0), load)
    cache.clear()
    expect(cache.isFresh(at(1))).toBe(false)
    expect(await cache.get(at(1), load)).toEqual({ value: 2, at: at(1) })
  })
})
