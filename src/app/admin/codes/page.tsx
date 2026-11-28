import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { listCodes } from '@/lib/accessCodes/admin'
import { AccessCodesView } from '@/features/admin/AccessCodesView'

export default async function AdminCodesPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  // belt-and-suspenders: middleware already blocks non-admins on /admin/*
  if (user.role !== 'ADMIN') notFound()

  return <AccessCodesView codes={await listCodes()} />
}
