import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { searchUsers } from '@/lib/admin/users'
import { UsersView } from '@/features/admin/UsersView'

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const viewer = await getCurrentUser()
  if (!viewer) redirect('/login')
  if (viewer.role !== 'ADMIN') notFound()

  const raw = (await searchParams).q
  const q = (Array.isArray(raw) ? raw[0] : raw)?.slice(0, 100) ?? ''
  return <UsersView query={q} users={await searchUsers(q)} />
}
