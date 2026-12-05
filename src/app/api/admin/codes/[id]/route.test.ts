import { beforeEach, describe, expect, test, vi } from 'vitest'
import { DELETE } from './route'
import { POST as RELEASE } from './release/route'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/accessCodes/admin', () => ({ revokeCode: vi.fn(), releaseCode: vi.fn() }))

import { getCurrentUser } from '@/lib/session'
import { releaseCode, revokeCode } from '@/lib/accessCodes/admin'

const ctx = { params: Promise.resolve({ id: 'c1' }) }
const req = () => new Request('http://localhost/api/admin/codes/c1', { method: 'POST' })

describe('/api/admin/codes/[id] (revoke) and /release', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'a1', role: 'ADMIN', email: 'a@b.com' })
  })

  test('401 when logged out, 403 for a USER', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    expect((await DELETE(req(), ctx)).status).toBe(401)
    expect((await RELEASE(req(), ctx)).status).toBe(401)
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', role: 'USER', email: 'a@b.com' })
    expect((await DELETE(req(), ctx)).status).toBe(403)
    expect((await RELEASE(req(), ctx)).status).toBe(403)
    expect(revokeCode).not.toHaveBeenCalled()
    expect(releaseCode).not.toHaveBeenCalled()
  })

  test('revoke and release succeed with ok', async () => {
    vi.mocked(revokeCode).mockResolvedValue({ ok: true })
    vi.mocked(releaseCode).mockResolvedValue({ ok: true })
    expect((await DELETE(req(), ctx)).status).toBe(200)
    expect(revokeCode).toHaveBeenCalledWith('c1')
    expect((await RELEASE(req(), ctx)).status).toBe(200)
    expect(releaseCode).toHaveBeenCalledWith('c1')
  })

  test('refusals pass their status and message through', async () => {
    vi.mocked(revokeCode).mockResolvedValue({ ok: false, status: 409, error: 'in use' })
    const revoked = await DELETE(req(), ctx)
    expect(revoked.status).toBe(409)
    expect((await revoked.json()).error).toBe('in use')
    vi.mocked(releaseCode).mockResolvedValue({ ok: false, status: 404, error: 'gone' })
    expect((await RELEASE(req(), ctx)).status).toBe(404)
  })
})
