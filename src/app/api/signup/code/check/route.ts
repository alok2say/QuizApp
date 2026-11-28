import { z } from 'zod'
import { checkCode } from '@/lib/accessCodes/claim'
import { failureResponse, MESSAGES } from '@/lib/accessCodes/messages'
import { clientIp } from '@/lib/accessCodes/rateLimit'

const bodySchema = z.object({ code: z.string().min(1), password: z.string().min(1) })

// Step 1 of code sign-up: is this pair valid and unused? Claims nothing.
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return Response.json({ error: MESSAGES.mismatch }, { status: 400 })

  const result = await checkCode({ ...body.data, ip: clientIp(request.headers.get('x-forwarded-for')) })
  if (result.status === 'ok') return Response.json({ ok: true })
  return failureResponse(result)
}
