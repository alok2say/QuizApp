import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/admin/loadOverview', () => ({ forgetAdminStats: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
  redirect: vi.fn((to: string) => { throw new Error(`NEXT_REDIRECT ${to}`) }),
}))

import { getCurrentUser } from '@/lib/session'
import { forgetAdminStats } from '@/lib/admin/loadOverview'
import { refreshAdminStats } from './refreshStats'

describe('refreshAdminStats', () => {
  test('anyone but an admin: refused, nothing forgotten', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    await expect(refreshAdminStats()).rejects.toThrow(/NEXT_REDIRECT \/login/)
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u', role: 'USER', email: 'a@b.com' })
    await expect(refreshAdminStats()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(forgetAdminStats).not.toHaveBeenCalled()
  })

  test('admin: the cached numbers are forgotten; no redirect (the browser refreshes the page itself)', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'a', role: 'ADMIN', email: 'admin@x.com' })
    await expect(refreshAdminStats()).resolves.toBeUndefined()
    expect(forgetAdminStats).toHaveBeenCalledTimes(1)
  })
})
