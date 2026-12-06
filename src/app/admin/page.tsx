import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { adminStatsFresh, loadAdminOverview } from '@/lib/admin/loadOverview'
import { AdminHomeStreamed, AdminHomeView } from '@/features/admin/AdminHomeView'

export default async function AdminHomePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  // belt-and-suspenders: the proxy already blocks non-admins on /admin/*
  if (user.role !== 'ADMIN') notFound()

  // numbers in memory: render at once. Otherwise send the skeleton first and
  // stream the page in when they've been read (no loading.tsx: that would
  // show a skeleton on every visit, cached or not)
  if (adminStatsFresh()) return <AdminHomeView overview={await loadAdminOverview()} />
  return <AdminHomeStreamed overview={loadAdminOverview()} />
}
