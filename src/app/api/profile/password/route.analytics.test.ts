import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'u1', role: 'USER', email: 'a@b.com' })) }))
vi.mock('@/lib/profile/password', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile/password')>()),
  changePassword: vi.fn(),
}))

import { changePassword } from '@/lib/profile/password'
import { record } from '@/lib/analytics'
import { POST } from './route'

const body = { currentPassword: 'oldpassword', newPassword: 'newpassword', confirmPassword: 'newpassword' }
const call = () => POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }))

describe('POST /api/profile/password analytics', () => {
  test('changed: password_changed', async () => {
    vi.mocked(changePassword).mockResolvedValue('ok')
    await call()
    expect(record).toHaveBeenCalledWith('password_changed', {}, { userId: 'u1' })
  })
  test('wrong current password: password_change_failed', async () => {
    vi.mocked(changePassword).mockResolvedValue('wrong-current')
    await call()
    expect(record).toHaveBeenCalledWith('password_change_failed', { reason: 'wrong_current' }, { userId: 'u1' })
  })
})
