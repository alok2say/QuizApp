import { describe, expect, test } from 'vitest'
import { releaseMessage } from './messages'

describe('release dialog copy', () => {
  test('says what release really does: new account on re-claim, never for someone else', () => {
    const text = releaseMessage('a@b.com')
    expect(text).toContain('a@b.com will no longer be able to log in with this code.')
    expect(text).toContain('Their email login keeps working.')
    expect(text).toContain('creates a new account')
    expect(text).toContain('never to give it to someone else')
  })
})
