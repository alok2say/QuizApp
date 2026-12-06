import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/admin/loadOverview', () => ({
  loadAdminOverview: vi.fn(async () => ({ cards: null, health: [], platform: null, summary: null, statsAsOf: null })),
  adminStatsFresh: vi.fn(() => true),
}))
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
  redirect: vi.fn((to: string) => { throw new Error(`NEXT_REDIRECT ${to}`) }),
}))

import { getCurrentUser } from '@/lib/session'
import { adminStatsFresh, loadAdminOverview } from '@/lib/admin/loadOverview'
import { AdminHomeStreamed, AdminHomeView } from '@/features/admin/AdminHomeView'
import AdminHomePage from './page'

describe('admin home page', () => {
  test('logged out → login; not an admin → 404; nothing loaded', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    await expect(AdminHomePage()).rejects.toThrow(/NEXT_REDIRECT \/login/)
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u', role: 'USER', email: 'a@b.com' })
    await expect(AdminHomePage()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(loadAdminOverview).not.toHaveBeenCalled()
  })

  test('admin, numbers in memory: the page at once, no skeleton', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'a', role: 'ADMIN', email: 'admin@x.com' })
    vi.mocked(adminStatsFresh).mockReturnValue(true)
    const element = await AdminHomePage()
    expect(loadAdminOverview).toHaveBeenCalled()
    expect(element.type).toBe(AdminHomeView)
    expect(element.props.overview).toEqual({ cards: null, health: [], platform: null, summary: null, statsAsOf: null })
  })

  test('admin, numbers to be read: the skeleton first, the page streamed in when they arrive', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'a', role: 'ADMIN', email: 'admin@x.com' })
    vi.mocked(adminStatsFresh).mockReturnValue(false)
    const element = await AdminHomePage()
    expect(element.type).toBe(AdminHomeStreamed)
    await expect(element.props.overview).resolves.toMatchObject({ health: [] })
  })
})
