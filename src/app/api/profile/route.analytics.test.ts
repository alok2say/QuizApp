import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn(async () => ({ id: 'u1', role: 'USER', email: 'a@b.com' })) }))
vi.mock('@/lib/profile/details', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/profile/details')>()),
  getProfile: vi.fn(async () => ({ email: 'a@b.com', name: 'Asha', mobile: null, institution: 'IIT' })),
  updateDetails: vi.fn(),
}))

import { record } from '@/lib/analytics'
import { PATCH } from './route'

const call = (body: object) => PATCH(new Request('http://localhost', { method: 'PATCH', body: JSON.stringify(body) }))

describe('PATCH /api/profile analytics', () => {
  test('records which fields changed, never their values', async () => {
    await call({ name: 'Asha', mobile: '+91 98765 43210', institution: '' })
    expect(record).toHaveBeenCalledWith('profile_updated', { fields: ['mobile', 'institution'] }, { userId: 'u1' })
    expect(JSON.stringify(vi.mocked(record).mock.calls)).not.toContain('98765')
  })

  test('nothing changed: nothing recorded', async () => {
    await call({ name: 'Asha', institution: 'IIT' })
    expect(record).not.toHaveBeenCalled()
  })
})
