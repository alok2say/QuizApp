import { releaseCode } from '@/lib/accessCodes/admin'
import { adminGuard } from '@/lib/requireAdmin'

// Unlink a used code from its account: stops code login only
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminGuard()
  if (denied) return denied

  const result = await releaseCode((await params).id)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  return Response.json({ ok: true })
}
