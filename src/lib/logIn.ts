import { looksLikeEmail } from '@/lib/accessCodes/codes'
import { verifyCredentials } from '@/lib/credentials'
import { linkVisitor, record } from '@/lib/analytics'

// verifyCredentials plus analytics. Never records what was typed (the email
// or code), only which kind it was.
export async function logIn(identifier: string, password: string, ip: string) {
  const method = looksLikeEmail(identifier) ? 'email' : 'code'
  let user: Awaited<ReturnType<typeof verifyCredentials>>
  try {
    user = await verifyCredentials(identifier, password, ip)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('RATE_LIMITED:')) {
      record('login_failed', { method, reason: 'rate_limited' })
    }
    throw error
  }
  if (!user) {
    record('login_failed', { method, reason: 'mismatch' })
    return null
  }
  record('login_succeeded', { method }, { userId: user.id })
  linkVisitor(user.id)
  return user
}
