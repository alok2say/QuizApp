import { getCurrentUser } from '@/lib/session'
import { detailsSchema, updateDetails } from '@/lib/profile/details'

// The signed-in user edits their own details (never email)
export async function PATCH(request: Request) {
  const user = await getCurrentUser()
  if (!user) return Response.json({ error: 'Log in first.' }, { status: 401 })

  const parsed = detailsSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 })

  await updateDetails(user.id, parsed.data)
  return Response.json({ ok: true })
}
