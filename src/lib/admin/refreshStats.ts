'use server'

import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { forgetAdminStats } from '@/lib/admin/loadOverview'

// The admin home's "Refresh now": forget the cached numbers. The browser
// then refreshes the page (router.refresh), which reads them all again
// while it shows a skeleton under the header.
// A server action is a public endpoint, so it checks the role itself.
export async function refreshAdminStats() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (user.role !== 'ADMIN') notFound()

  forgetAdminStats()
}
