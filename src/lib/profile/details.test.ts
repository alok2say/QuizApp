import { beforeEach, describe, expect, test, vi } from 'vitest'
import { detailsSchema, getProfile, updateDetails } from './details'

vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: vi.fn(), update: vi.fn() } } }))

import { prisma } from '@/lib/prisma'

beforeEach(() => vi.clearAllMocks())

describe('detailsSchema', () => {
  test('uses the sign-up rules', () => {
    expect(detailsSchema.safeParse({ name: 'a'.repeat(61) }).success).toBe(false)
    expect(detailsSchema.safeParse({ institution: 'a'.repeat(121) }).success).toBe(false)
    expect(detailsSchema.safeParse({ mobile: '12345' }).success).toBe(false)
    expect(detailsSchema.safeParse({ name: 'Asha', mobile: '+91 98765-43210', institution: 'IIT' }).success).toBe(true)
  })

  test('ignores an email sent with the details', () => {
    const result = detailsSchema.safeParse({ email: 'other@x.com', name: 'Asha' })
    expect(result.data).toEqual({ name: 'Asha' })
  })
})

describe('getProfile', () => {
  test('selects the details but never the password hash', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    expect(await getProfile('u1')).toBeNull()
    const args = vi.mocked(prisma.user.findUnique).mock.calls[0][0]
    expect(args.where).toEqual({ id: 'u1' })
    expect(args.select).toEqual({ email: true, name: true, mobile: true, institution: true })
  })
})

describe('updateDetails', () => {
  test('a field left blank is cleared, not kept', async () => {
    const parsed = detailsSchema.parse({ name: 'Asha', mobile: ' ', institution: '' })
    await updateDetails('u1', parsed)
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { name: 'Asha', mobile: null, institution: null },
    })
  })
})
