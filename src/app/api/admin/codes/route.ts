import { z } from 'zod'
import { addCode, listCodes } from '@/lib/accessCodes/admin'
import { adminGuard } from '@/lib/requireAdmin'

export async function GET() {
  const denied = await adminGuard()
  if (denied) return denied
  return Response.json({ codes: await listCodes() })
}

const bodySchema = z.object({ code: z.string(), password: z.string() })

// Add one code
export async function POST(request: Request) {
  const denied = await adminGuard()
  if (denied) return denied

  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return Response.json({ error: 'Send a code and a password.' }, { status: 400 })

  const result = await addCode(body.data.code, body.data.password)
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 })
  return Response.json({ ok: true }, { status: 201 })
}
