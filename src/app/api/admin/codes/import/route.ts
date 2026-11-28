import { z } from 'zod'
import { importCodes } from '@/lib/accessCodes/admin'
import { adminGuard } from '@/lib/requireAdmin'

const bodySchema = z.object({ csv: z.string() })

// Bulk-add codes from CSV text ("code,password")
export async function POST(request: Request) {
  const denied = await adminGuard()
  if (denied) return denied

  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return Response.json({ error: 'Send the CSV text as { csv }.' }, { status: 400 })

  return Response.json(await importCodes(body.data.csv))
}
