import { describe, expect, test } from 'vitest'
import { PACKAGE_NAME } from '@alok2say/analytics'

// The quiz app reaches the package through the workspace link, like any other app would
describe('analytics package link', () => {
  test('the app can import @alok2say/analytics', () => {
    expect(PACKAGE_NAME).toBe('@alok2say/analytics')
  })
})
