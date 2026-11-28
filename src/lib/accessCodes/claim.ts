import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { hashPassword, verifyPassword } from '@/lib/password'
import { normalizeCode } from './codes'
import { checkRateLimit, recordFailure } from './rateLimit'

export type CheckResult =
  | { status: 'ok'; codeId: string }
  | { status: 'mismatch' }
  | { status: 'claimed' }
  | { status: 'limited'; retryAfterMinutes: number }

export type ProfileInput = { email: string; name?: string; mobile?: string; institution?: string; password?: string }

export type ClaimResult = { status: 'created'; userId: string } | { status: 'emailTaken' } | Exclude<CheckResult, { status: 'ok' }>

// Is this pair valid and unclaimed? Claims nothing.
export async function checkCode({ code, password, ip }: { code: string; password: string; ip: string }): Promise<CheckResult> {
  const normalized = normalizeCode(code)

  // when limited, don't even look at the pair
  const limit = await checkRateLimit({ ip, code: normalized })
  if (limit.limited) return { status: 'limited', retryAfterMinutes: limit.retryAfterMinutes }

  const accessCode = await prisma.accessCode.findUnique({ where: { code: normalized } })
  // unknown code and wrong password look the same, so codes can't be probed
  if (!accessCode || !(await verifyPassword(password, accessCode.passwordHash))) {
    await recordFailure({ ip, code: normalized })
    return { status: 'mismatch' }
  }

  // safe to say: the caller has proven they hold the password
  if (accessCode.claimedByUserId) return { status: 'claimed' }
  return { status: 'ok', codeId: accessCode.id }
}

class CodeAlreadyClaimed extends Error {}

// Re-checks the pair, then creates the user and claims the code in one
// transaction. The claim only matches an unclaimed row, so a lost race
// throws and the new user is rolled back.
export async function claimCodeAndCreateUser({
  code,
  codePassword,
  ip,
  profile,
}: {
  code: string
  codePassword: string
  ip: string
  profile: ProfileInput
}): Promise<ClaimResult> {
  const check = await checkCode({ code, password: codePassword, ip })
  if (check.status !== 'ok') return check

  const { password, ...details } = profile
  if (await prisma.user.findUnique({ where: { email: details.email } })) return { status: 'emailTaken' }

  // no own password = keep the code's password
  const passwordHash = await hashPassword(password ?? codePassword)

  try {
    const userId = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { ...details, passwordHash } })
      const claim = await tx.accessCode.updateMany({
        where: { id: check.codeId, claimedByUserId: null },
        data: { claimedByUserId: user.id, claimedAt: new Date() },
      })
      if (claim.count !== 1) throw new CodeAlreadyClaimed()
      return user.id
    })
    return { status: 'created', userId }
  } catch (error) {
    if (error instanceof CodeAlreadyClaimed) return { status: 'claimed' }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const target = String(error.meta?.target ?? '')
      return target.includes('email') ? { status: 'emailTaken' } : { status: 'claimed' }
    }
    throw error
  }
}
