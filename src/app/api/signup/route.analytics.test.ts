import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: vi.fn(), create: vi.fn() } } }))

import { prisma } from '@/lib/prisma'
import { linkVisitor, record } from '@/lib/analytics'
import { POST } from './route'

const req = (body: unknown) => new Request('http://localhost/api/signup', { method: 'POST', body: JSON.stringify(body) })

beforeEach(() => vi.stubEnv('SIGNUP_MODE', 'open'))
afterEach(() => vi.unstubAllEnvs())

describe('POST /api/signup analytics', () => {
  test('created: signup_completed (open) and the visitor linked', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    vi.mocked(prisma.user.create).mockResolvedValue({ id: 'u1', email: 'a@b.com', name: null } as never)
    await POST(req({ email: 'a@b.com', password: 'longenough1' }))
    expect(record).toHaveBeenCalledWith('signup_completed', { method: 'open' }, { userId: 'u1' })
    expect(linkVisitor).toHaveBeenCalledWith('u1')
  })

  test('email taken or invalid: signup_failed with the reason', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'x' } as never)
    await POST(req({ email: 'a@b.com', password: 'longenough1' }))
    await POST(req({ email: 'nope', password: '1' }))
    expect(vi.mocked(record).mock.calls).toEqual([
      ['signup_failed', { method: 'open', reason: 'email_exists' }],
      ['signup_failed', { method: 'open', reason: 'invalid' }],
    ])
  })

  test('closed in code mode: nothing recorded', async () => {
    vi.stubEnv('SIGNUP_MODE', 'code')
    await POST(req({ email: 'a@b.com', password: 'longenough1' }))
    expect(record).not.toHaveBeenCalled()
  })
})
