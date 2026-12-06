import { describe, it, expect } from 'vitest'
import { formatDate, formatDateTime, formatDuration, formatTime } from './format'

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
  it('in India time: 20:00 UTC on the 4th is already the 5th', () => {
    expect(formatDate(new Date('2026-12-04T20:00:00Z'))).toBe('5 Dec 2026')
  })
})

describe('formatDateTime', () => {
  it('date and 12-hour time in India time', () => {
    expect(formatDateTime(new Date('2026-12-05T14:19:25Z'))).toBe('5 Dec 2026, 7:49 pm')
  })
})

describe('formatTime', () => {
  it('the time of day in IST', () => {
    expect(formatTime(new Date('2026-12-05T14:19:25Z'))).toBe('7:49 pm')
  })
})
