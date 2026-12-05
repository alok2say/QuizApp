import { beforeEach, describe, expect, test, vi } from 'vitest'
import { POST } from './route'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/accessCodes/admin', () => ({ importCodes: vi.fn() }))

import { getCurrentUser } from '@/lib/session'
import { importCodes } from '@/lib/accessCodes/admin'

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/admin/codes/import', { method: 'POST', body: JSON.stringify(body) }))

describe('POST /api/admin/codes/import', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'a1', role: 'ADMIN', email: 'a@b.com' })
  })

  test('401 when logged out, 403 for a USER', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    expect((await post({ csv: 'x' })).status).toBe(401)
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', role: 'USER', email: 'a@b.com' })
    expect((await post({ csv: 'x' })).status).toBe(403)
    expect(importCodes).not.toHaveBeenCalled()
  })

  test('returns the import summary', async () => {
    const summary = { added: 2, skipped: ['ABC'], invalid: [{ line: 4, reason: 'Missing password' }] }
    vi.mocked(importCodes).mockResolvedValue(summary)
    const res = await post({ csv: 'code,password\n' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(summary)
    expect(importCodes).toHaveBeenCalledWith('code,password\n')
  })

  test('400 without csv text', async () => {
    expect((await post({})).status).toBe(400)
  })
})
