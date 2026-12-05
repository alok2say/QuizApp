import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/session', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/lib/library/catalog', () => ({ getDocument: vi.fn() }))
vi.mock('next/navigation', () => ({ notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }) }))

import { getCurrentUser } from '@/lib/session'
import { getDocument } from '@/lib/library/catalog'
import { record } from '@/lib/analytics'
import LibraryDocumentPage from './page'

const open = (slug: string) => LibraryDocumentPage({ params: Promise.resolve({ slug }) })

describe('library document page analytics', () => {
  test('opening a document: library_doc_opened, with the user if logged in', async () => {
    vi.mocked(getDocument).mockReturnValue({ slug: 'cardiology-chap-2' } as never)
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1', role: 'USER', email: 'a@b.com' })
    await open('cardiology-chap-2')
    expect(record).toHaveBeenCalledWith('library_doc_opened', { slug: 'cardiology-chap-2' }, { userId: 'u1' })
  })

  test('logged out: recorded without a user', async () => {
    vi.mocked(getDocument).mockReturnValue({ slug: 'x' } as never)
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    await open('x')
    expect(record).toHaveBeenCalledWith('library_doc_opened', { slug: 'x' }, { userId: null })
  })

  test('unknown document: nothing recorded', async () => {
    vi.mocked(getDocument).mockReturnValue(undefined as never)
    await expect(open('nope')).rejects.toThrow('NEXT_NOT_FOUND')
    expect(record).not.toHaveBeenCalled()
  })
})
