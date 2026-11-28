import { getCurrentUser } from '@/lib/session'

// For admin API routes: a 401/403 response to return, or null to carry on
export async function adminGuard(): Promise<Response | null> {
  const user = await getCurrentUser()
  if (!user) return Response.json({ error: 'Not authenticated.' }, { status: 401 })
  if (user.role !== 'ADMIN') return Response.json({ error: 'Forbidden.' }, { status: 403 })
  return null
}
