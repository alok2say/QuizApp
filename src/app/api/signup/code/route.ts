import { z } from 'zod'
import { claimCodeAndCreateUser } from '@/lib/accessCodes/claim'
import { failureResponse, MESSAGES } from '@/lib/accessCodes/messages'
import { profileSchema } from '@/lib/accessCodes/profile'
import { clientIp } from '@/lib/accessCodes/rateLimit'
import { linkVisitor, record } from '@/lib/analytics'

const FAILURE_REASON = {
  mismatch: 'code_mismatch',
  claimed: 'code_used',
  limited: 'rate_limited',
  emailTaken: 'email_exists',
} as const

const codeSchema = z.object({ code: z.string().min(1), codePassword: z.string().min(1) })

// Step 2 of code sign-up: re-check the pair, then create the account and claim the code
export async function POST(request: Request) {
  const json = await request.json().catch(() => null)

  const code = codeSchema.safeParse(json)
  if (!code.success) return Response.json({ error: MESSAGES.mismatch }, { status: 400 })

  const profile = profileSchema.safeParse(json)
  if (!profile.success) {
    record('signup_failed', { method: 'code', reason: 'invalid' })
    return Response.json({ error: profile.error.issues[0].message }, { status: 400 })
  }

  const result = await claimCodeAndCreateUser({
    ...code.data,
    ip: clientIp(request.headers.get('x-forwarded-for')),
    profile: profile.data,
  })
  if (result.status === 'created') {
    record('signup_completed', { method: 'code', ownPassword: profile.data.password !== undefined }, { userId: result.userId })
    linkVisitor(result.userId)
    return Response.json({ id: result.userId }, { status: 201 })
  }
  record('signup_failed', { method: 'code', reason: FAILURE_REASON[result.status] })
  return failureResponse(result)
}
