import { beforeEach, describe, expect, test, vi } from 'vitest'
import { PATCH } from './route'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/profile/details', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile/details')>()),
  updateDetails: vi.fn(),
  getProfile: vi.fn(async () => null),
}))

import { getCurrentUser } from '@/lib/session'
import { updateDetails } from '@/lib/profile/details'

const req = (body: unknown) => new Request('http://localhost/api/profile', { method: 'PATCH', body: JSON.stringify(body) })

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', role: 'USER', email: 'a@b.com' })
})

describe('PATCH /api/profile', () => {
  test('needs a session', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    expect((await PATCH(req({ name: 'A' }))).status).toBe(401)
    expect(updateDetails).not.toHaveBeenCalled()
  })

  test('rejects invalid details with the field message', async () => {
    const res = await PATCH(req({ mobile: '12' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/mobile/i)
    expect(updateDetails).not.toHaveBeenCalled()
  })

  test('saves the signed-in user’s details only', async () => {
    const res = await PATCH(req({ name: 'Asha', institution: '', email: 'x@y.com' }))
    expect(res.status).toBe(200)
    expect(updateDetails).toHaveBeenCalledWith('u1', { name: 'Asha' })
  })
})
