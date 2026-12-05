import { describe, it, expect } from 'vitest'
import { formatDate, formatDuration } from './format'

describe('formatDuration', () => {
  it('formats seconds as m:ss', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(5)).toBe('0:05')
    expect(formatDuration(125)).toBe('2:05')
    expect(formatDuration(3600)).toBe('60:00')
  })

  it('clamps negatives to 0:00', () => {
    expect(formatDuration(-3)).toBe('0:00')
  })
})

describe('formatDate', () => {
  it('day, short month, year', () => {
    expect(formatDate(new Date('2026-12-05T10:00:00Z'))).toBe('5 Dec 2026')
  })
})
