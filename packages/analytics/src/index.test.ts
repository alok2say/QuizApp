import { describe, expect, test } from 'vitest'
import { PACKAGE_NAME } from './index'

describe('@alok2say/analytics', () => {
  test('the package entry loads', () => {
    expect(PACKAGE_NAME).toBe('@alok2say/analytics')
  })
})
