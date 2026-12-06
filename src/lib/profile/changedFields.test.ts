import { describe, expect, test } from 'vitest'
import { changedFields } from './details'

describe('changedFields', () => {
  test('compares saved details with the new ones (blank = cleared)', () => {
    const before = { email: 'a@b.com', name: 'Asha', mobile: null, institution: 'IIT' }
    expect(changedFields(before, { name: 'Asha', institution: 'IIT' })).toEqual([])
    expect(changedFields(before, { name: 'Asha R', mobile: '123 4567', institution: undefined })).toEqual(['name', 'mobile', 'institution'])
  })
})
