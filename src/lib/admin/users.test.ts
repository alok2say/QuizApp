import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: { user: { findMany: vi.fn(async () => []), findUnique: vi.fn() }, quiz: { findMany: vi.fn(async () => []) } } }))

import { prisma } from '@/lib/prisma'
import { getUserForAdmin, quizTitles, searchUsers } from './users'

describe('searchUsers', () => {
  test('no search: the 20 newest users, never the password hash', async () => {
    await searchUsers()
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: undefined,
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    })
  })

  test('search: part of the email, any case', async () => {
    await searchUsers('  Asha ')
    expect(vi.mocked(prisma.user.findMany).mock.calls[0][0]?.where).toEqual({ email: { contains: 'Asha', mode: 'insensitive' } })
  })
})

describe('getUserForAdmin', () => {
  test('selects details, never the password hash', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    expect(await getUserForAdmin('u1')).toBeNull()
    expect(vi.mocked(prisma.user.findUnique).mock.calls[0][0].select).not.toHaveProperty('passwordHash')
  })
})

describe('quizTitles', () => {
  test('looks up only the ids asked for, once each', async () => {
    vi.mocked(prisma.quiz.findMany).mockResolvedValue([{ id: 'q1', title: 'Sample Quiz' }] as never)
    expect(await quizTitles(['q1', 'q1', 'q2'])).toEqual(new Map([['q1', 'Sample Quiz']]))
    expect(vi.mocked(prisma.quiz.findMany).mock.calls[0][0]).toEqual({ where: { id: { in: ['q1', 'q2'] } }, select: { id: true, title: true } })
  })

  test('no ids: no query', async () => {
    expect(await quizTitles([])).toEqual(new Map())
    expect(prisma.quiz.findMany).not.toHaveBeenCalled()
  })
})
