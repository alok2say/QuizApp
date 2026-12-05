import { beforeEach, describe, expect, test, vi } from 'vitest'
import { GET, POST } from './route'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/accessCodes/admin', () => ({ listCodes: vi.fn(), addCode: vi.fn() }))

import { getCurrentUser } from '@/lib/session'
import { addCode, listCodes } from '@/lib/accessCodes/admin'

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/admin/codes', { method: 'POST', body: JSON.stringify(body) }))

describe('/api/admin/codes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'a1', role: 'ADMIN', email: 'a@b.com' })
  })

  test('401 when logged out, 403 for a USER', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    expect((await GET()).status).toBe(401)
    expect((await post({ code: 'A', password: 'p' })).status).toBe(401)
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', role: 'USER', email: 'a@b.com' })
    expect((await GET()).status).toBe(403)
    expect((await post({ code: 'A', password: 'p' })).status).toBe(403)
    expect(listCodes).not.toHaveBeenCalled()
    expect(addCode).not.toHaveBeenCalled()
  })

  test('GET lists the codes', async () => {
    vi.mocked(listCodes).mockResolvedValue([])
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ codes: [] })
  })

  test('POST adds one code, or 400 with the reason', async () => {
    vi.mocked(addCode).mockResolvedValue({ ok: true })
    expect((await post({ code: 'abc', password: 'pw' })).status).toBe(201)
    expect(addCode).toHaveBeenCalledWith('abc', 'pw')

    vi.mocked(addCode).mockResolvedValue({ ok: false, error: 'ABC is already on the list.' })
    const res = await post({ code: 'abc', password: 'pw' })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('ABC is already on the list.')
  })

  test('POST with a malformed body → 400', async () => {
    expect((await post({ code: 'abc' })).status).toBe(400)
    expect(addCode).not.toHaveBeenCalled()
  })
})
