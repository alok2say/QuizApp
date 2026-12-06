import { prisma } from '@/lib/prisma'

export type AdminUserRow = { id: string; email: string; name: string | null; role: 'USER' | 'ADMIN'; createdAt: Date }

const SELECT = { id: true, email: true, name: true, role: true, createdAt: true } as const

// No search: the 20 newest users. Search: part of the email, any case.
export async function searchUsers(search?: string): Promise<AdminUserRow[]> {
  const q = search?.trim()
  return prisma.user.findMany({
    where: q ? { email: { contains: q, mode: 'insensitive' } } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: SELECT,
  })
}

export async function getUserForAdmin(id: string) {
  return prisma.user.findUnique({ where: { id }, select: { ...SELECT, mobile: true, institution: true } })
}

// Quiz ids in analytics → titles for display
export async function quizTitles(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await prisma.quiz.findMany({ where: { id: { in: unique } }, select: { id: true, title: true } })
  return new Map(rows.map((r) => [r.id, r.title]))
}
