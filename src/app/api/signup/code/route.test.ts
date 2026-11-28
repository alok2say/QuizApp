import { beforeEach, describe, expect, test, vi } from 'vitest'
import { POST } from './route'

vi.mock('@/lib/accessCodes/claim', () => ({ claimCodeAndCreateUser: vi.fn() }))

import { claimCodeAndCreateUser } from '@/lib/accessCodes/claim'

const valid = { code: 'abc', codePassword: 'pw', email: 'new@example.com', institution: '' }
const request = (body: unknown) =>
  new Request('http://localhost/api/signup/code', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '9.9.9.9' },
  })

describe('POST /api/signup/code', () => {
  beforeEach(() => vi.clearAllMocks())

  test('created → 201 with the parsed profile passed on', async () => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'created', userId: 'u1' })
    const res = await POST(request(valid))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: 'u1' })
    expect(claimCodeAndCreateUser).toHaveBeenCalledWith({
      code: 'abc',
      codePassword: 'pw',
      ip: '9.9.9.9',
      profile: { email: 'new@example.com' },
    })
  })

  test('an invalid profile → 400 without claiming', async () => {
    const res = await POST(request({ ...valid, mobile: '123' }))
    expect(res.status).toBe(400)
    expect(claimCodeAndCreateUser).not.toHaveBeenCalled()
  })

  test('missing code fields or bad JSON → 400', async () => {
    expect((await POST(request({ email: 'a@b.com' }))).status).toBe(400)
    expect((await POST(request('{nope'))).status).toBe(400)
  })

  test('emailTaken → 400 with the log-in hint', async () => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'emailTaken' })
    const res = await POST(request(valid))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('An account with this email already exists. Log in instead.')
  })

  test('mismatch 400, claimed 409, limited 429', async () => {
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'mismatch' })
    expect((await POST(request(valid))).status).toBe(400)
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'claimed' })
    expect((await POST(request(valid))).status).toBe(409)
    vi.mocked(claimCodeAndCreateUser).mockResolvedValue({ status: 'limited', retryAfterMinutes: 1 })
    const res = await POST(request(valid))
    expect(res.status).toBe(429)
    expect((await res.json()).error).toBe('Too many attempts. Try again in 1 minute.')
  })
})
