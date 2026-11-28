import { beforeEach, describe, expect, test, vi } from 'vitest'
import { POST } from './route'

vi.mock('@/lib/accessCodes/claim', () => ({ checkCode: vi.fn() }))

import { checkCode } from '@/lib/accessCodes/claim'

const request = (body: unknown, ip = '9.9.9.9, 10.0.0.1') =>
  new Request('http://localhost/api/signup/code/check', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
  })

describe('POST /api/signup/code/check', () => {
  beforeEach(() => vi.clearAllMocks())

  test('ok → 200 and the caller IP is passed on', async () => {
    vi.mocked(checkCode).mockResolvedValue({ status: 'ok', codeId: 'c1' })
    const res = await POST(request({ code: 'abc', password: 'pw' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(checkCode).toHaveBeenCalledWith({ code: 'abc', password: 'pw', ip: '9.9.9.9' })
  })

  test('mismatch → 400', async () => {
    vi.mocked(checkCode).mockResolvedValue({ status: 'mismatch' })
    const res = await POST(request({ code: 'abc', password: 'pw' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe("That code and password don't match.")
  })

  test('claimed → 409', async () => {
    vi.mocked(checkCode).mockResolvedValue({ status: 'claimed' })
    const res = await POST(request({ code: 'abc', password: 'pw' }))
    expect(res.status).toBe(409)
    expect((await res.json()).error).toBe("This code has already been used. If it's yours, log in with it.")
  })

  test('limited → 429 with the wait', async () => {
    vi.mocked(checkCode).mockResolvedValue({ status: 'limited', retryAfterMinutes: 7 })
    const res = await POST(request({ code: 'abc', password: 'pw' }))
    expect(res.status).toBe(429)
    expect((await res.json()).error).toBe('Too many attempts. Try again in 7 minutes.')
  })

  test('bad JSON or missing fields → 400 without a check', async () => {
    expect((await POST(request('{nope'))).status).toBe(400)
    expect((await POST(request({ code: 'abc' }))).status).toBe(400)
    expect(checkCode).not.toHaveBeenCalled()
  })
})
