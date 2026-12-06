import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { loadAdminOverview } from '@/lib/admin/loadOverview'
import { AdminHomeView } from '@/features/admin/AdminHomeView'

export default async function AdminHomePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  // belt-and-suspenders: middleware already blocks non-admins on /admin/*
  if (user.role !== 'ADMIN') notFound()

  return <AdminHomeView overview={await loadAdminOverview()} />
}
