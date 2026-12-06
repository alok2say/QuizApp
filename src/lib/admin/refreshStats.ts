'use server'

import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { forgetAdminStats } from '@/lib/admin/loadOverview'

// The admin home's "Refresh now": forget the cached numbers and load the
// page again, which then reads them all (showing the skeleton meanwhile).
// A server action is a public endpoint, so it checks the role itself.
export async function refreshAdminStats() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (user.role !== 'ADMIN') notFound()

  forgetAdminStats()
  // back to plain /admin, so a browser reload doesn't refresh again
  redirect('/admin')
}
