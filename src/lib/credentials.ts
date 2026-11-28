import { prisma } from '@/lib/prisma'
import { verifyPassword } from '@/lib/password'
import { looksLikeEmail, normalizeCode } from '@/lib/accessCodes/codes'
import { checkRateLimit, recordFailure } from '@/lib/accessCodes/rateLimit'

type AuthUser = { id: string; email: string; role: 'USER' | 'ADMIN' }

// The identifier is an email (contains @) or an access code. Either way the
// password is the account's own login password. Only code logins are
// rate-limited; a limited one throws RATE_LIMITED:<minutes> for the form.
export async function verifyCredentials(identifier: string, password: string, ip: string): Promise<AuthUser | null> {
  const user = looksLikeEmail(identifier)
    ? await userForEmail(identifier.trim(), password)
    : await userForCode(normalizeCode(identifier), password, ip)
  if (!user) return null

  return { id: user.id, email: user.email, role: user.role as AuthUser['role'] }
}

async function userForEmail(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } })
  return user && (await verifyPassword(password, user.passwordHash)) ? user : null
}

async function userForCode(code: string, password: string, ip: string) {
  const limit = await checkRateLimit({ ip, code })
  if (limit.limited) throw new Error(`RATE_LIMITED:${limit.retryAfterMinutes}`)

  const accessCode = await prisma.accessCode.findUnique({ where: { code }, include: { claimedBy: true } })
  // unclaimed and released codes have no account to log into
  const user = accessCode?.claimedBy ?? null
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await recordFailure({ ip, code })
    return null
  }
  return user
}
