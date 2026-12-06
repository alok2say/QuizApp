import { getCurrentUser } from '@/lib/session'
import { changedFields, detailsSchema, getProfile, updateDetails } from '@/lib/profile/details'
import { record } from '@/lib/analytics'

// The signed-in user edits their own details (never email)
export async function PATCH(request: Request) {
  const user = await getCurrentUser()
  if (!user) return Response.json({ error: 'Log in first.' }, { status: 401 })

  const parsed = detailsSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const before = await getProfile(user.id)
  await updateDetails(user.id, parsed.data)
  const fields = before ? changedFields(before, parsed.data) : []
  if (fields.length > 0) record('profile_updated', { fields }, { userId: user.id })
  return Response.json({ ok: true })
}
