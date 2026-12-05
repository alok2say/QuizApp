import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/accessCodes/claim', () => ({ claimCodeAndCreateUser: vi.fn() }))

import { claimCodeAndCreateUser } from '@/lib/accessCodes/claim'
import { linkVisitor, record } from '@/lib/analytics'
import { POST } from './route'

const valid = { code: 'abc', codePassword: 'pw', email: 'new@example.com' }
const req = (body: unknown) => new Request('http://localhost/api/signup/code', { method: 'POST', body: JSON.stringify(body) })

describe('POST /api/signup/code analytics', () => {
  test('created with the code password: signup_completed, ownPassword false; visitor linked', async () => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'created', userId: 'u1' })
    await POST(req(valid))
    expect(record).toHaveBeenCalledWith('signup_completed', { method: 'code', ownPassword: false }, { userId: 'u1' })
    expect(linkVisitor).toHaveBeenCalledWith('u1')
  })

  test('created with an own password: ownPassword true', async () => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'created', userId: 'u1' })
    await POST(req({ ...valid, password: 'myownpass1' }))
    expect(record).toHaveBeenCalledWith('signup_completed', { method: 'code', ownPassword: true }, { userId: 'u1' })
  })

  test.each([
    ['mismatch', 'code_mismatch'],
    ['claimed', 'code_used'],
    ['emailTaken', 'email_exists'],
  ] as const)('%s → signup_failed %s', async (status, reason) => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status } as never)
    await POST(req(valid))
    expect(record).toHaveBeenCalledWith('signup_failed', { method: 'code', reason })
  })

  test('limited → rate_limited; invalid profile → invalid', async () => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'limited', retryAfterMinutes: 1 })
    await POST(req(valid))
    await POST(req({ ...valid, mobile: '12' }))
    expect(vi.mocked(record).mock.calls).toEqual([
      ['signup_failed', { method: 'code', reason: 'rate_limited' }],
      ['signup_failed', { method: 'code', reason: 'invalid' }],
    ])
  })
})
