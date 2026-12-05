import { getCurrentUser } from '@/lib/session'
import { changePassword, passwordChangeSchema } from '@/lib/profile/password'

// Changing the password needs the current one
export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return Response.json({ error: 'Log in first.' }, { status: 401 })

  const parsed = passwordChangeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const result = await changePassword(user.id, parsed.data.currentPassword, parsed.data.newPassword)
  if (result === 'wrong-current') return Response.json({ error: 'Your current password is wrong.' }, { status: 400 })
  return Response.json({ ok: true })
}
