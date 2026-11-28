import { revokeCode } from '@/lib/accessCodes/admin'
import { adminGuard } from '@/lib/requireAdmin'

// Revoke (delete) an unused code
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard()
  if (denied) return denied

  const result = await revokeCode((await params).id)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json({ ok: true })
}
