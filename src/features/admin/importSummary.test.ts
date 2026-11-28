import { describe, expect, test } from 'vitest'
import { summarize } from './ImportCodesForm'

describe('import summary sentence', () => {
  test('matches the design doc example', () => {
    expect(
      summarize({ added: 48, skipped: ['ABC1', 'XYZ9'], invalid: [{ line: 7, reason: 'Missing password' }] }),
    ).toBe('Added 48. Skipped 2 already on the list: ABC1, XYZ9. 1 row invalid: line 7 (missing password).')
  })

  test('leaves out empty parts and keeps the whole-file reason as is', () => {
    expect(summarize({ added: 3, skipped: [], invalid: [] })).toBe('Added 3.')
    expect(summarize({ added: 0, skipped: [], invalid: [{ line: 0, reason: 'More than 2000 rows' }] })).toBe(
      'Added 0. 1 row invalid: More than 2000 rows.',
    )
  })
})
