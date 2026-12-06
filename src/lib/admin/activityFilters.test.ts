import { describe, expect, test } from 'vitest'
import { activityHref, parseActivityFilters } from './activityFilters'

const NOW = new Date('2026-12-06T10:00:00Z')

describe('parseActivityFilters', () => {
  test('defaults: all events, last 30 days, first page', () => {
    expect(parseActivityFilters({}, NOW)).toEqual({ type: 'all', range: '30d', names: undefined, from: new Date('2026-11-06T10:00:00Z'), cursor: null })
  })

  test('a known event type and range', () => {
    expect(parseActivityFilters({ type: 'quiz_submitted', range: '7d', cursor: 'abc' }, NOW)).toEqual({
      type: 'quiz_submitted', range: '7d', names: ['quiz_submitted'], from: new Date('2026-11-29T10:00:00Z'), cursor: 'abc',
    })
  })

  test('"quiz" groups the quiz events; "all" range has no start', () => {
    const f = parseActivityFilters({ type: 'quiz', range: 'all' }, NOW)
    expect(f.names).toEqual(['quiz_started', 'quiz_resumed', 'quiz_submitted', 'leaderboard_viewed'])
    expect(f.from).toBeUndefined()
  })

  test('built-in object names are not mistaken for filters (no crash)', () => {
    expect(parseActivityFilters({ type: 'constructor', range: 'toString' }, NOW)).toMatchObject({ type: 'all', range: '30d', names: undefined })
    expect(parseActivityFilters({ type: '__proto__', range: 'hasOwnProperty' }, NOW).from).toEqual(new Date('2026-11-06T10:00:00Z'))
  })

  test('unknown values fall back to the defaults; repeated params use the first', () => {
    expect(parseActivityFilters({ type: 'drop table', range: '9999d' }, NOW)).toMatchObject({ type: 'all', range: '30d' })
    expect(parseActivityFilters({ type: ['login', 'quiz'] }, NOW).type).toBe('login')
  })
})

describe('activityHref', () => {
  test('keeps the filters in the address; defaults left out', () => {
    expect(activityHref('u1', { type: 'all', range: '30d' })).toBe('/admin/users/u1/activity')
    expect(activityHref('u1', { type: 'quiz', range: '7d', cursor: 'c1' })).toBe('/admin/users/u1/activity?type=quiz&range=7d&cursor=c1')
  })
})

describe('library filter', () => {
  test('covers opening a document and PDF reading', () => {
    expect(parseActivityFilters({ type: 'library' }, NOW).names).toEqual([
      'library_doc_opened', 'pdf_opened', 'pdf_progress', 'pdf_closed', 'pdf_load_failed',
    ])
  })
})
