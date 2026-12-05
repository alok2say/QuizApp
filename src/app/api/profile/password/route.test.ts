import { beforeEach, describe, expect, test, vi } from 'vitest'
import { POST } from './route'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/profile/password', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile/password')>()),
  changePassword: vi.fn(),
}))

import { getCurrentUser } from '@/lib/session'
import { changePassword } from '@/lib/profile/password'

const valid = { currentPassword: 'oldpassword', newPassword: 'newpassword', confirmPassword: 'newpassword' }
const req = (body: unknown) => new Request('http://localhost/api/profile/password', { method: 'POST', body: JSON.stringify(body) })

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', role: 'USER', email: 'a@b.com' })
})

describe('POST /api/profile/password', () => {
  test('needs a session', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    expect((await POST(req(valid))).status).toBe(401)
  })

  test('rejects an invalid new password without checking the current one', async () => {
    const res = await POST(req({ ...valid, confirmPassword: 'nope' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/don't match/i)
    expect(changePassword).not.toHaveBeenCalled()
  })

  test('a wrong current password is refused', async () => {
    vi.mocked(changePassword).mockResolvedValue('wrong-current')
    const res = await POST(req(valid))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/current password is wrong/i)
  })

  test('changes it for the signed-in user', async () => {
    vi.mocked(changePassword).mockResolvedValue('ok')
    expect((await POST(req(valid))).status).toBe(200)
    expect(changePassword).toHaveBeenCalledWith('u1', 'oldpassword', 'newpassword')
  })
})
