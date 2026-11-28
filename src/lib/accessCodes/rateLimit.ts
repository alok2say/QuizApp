import { prisma } from '@/lib/prisma'

// Two limits on failed code attempts: per code stops guessing one code's
// password; per IP (looser, so a group on one network isn't locked out by
// each other's typos) stops sweeping many codes. Stored in Postgres because
// in-memory counters aren't shared between serverless instances.
export const PER_CODE_LIMIT = 10
export const PER_IP_LIMIT = 50
export const WINDOW_MS = 15 * 60 * 1000

export type Limit = { limited: false } | { limited: true; retryAfterMinutes: number }

export function clientIp(forwardedFor: string | null | undefined): string {
  const first = forwardedFor?.split(',')[0]?.trim()
  return first || 'local'
}

// code must already be normalized
export async function checkRateLimit({ ip, code, now = new Date() }: { ip: string; code: string; now?: Date }): Promise<Limit> {
  const createdAt = { gt: new Date(now.getTime() - WINDOW_MS) }
  const byCode = { code, createdAt }
  const byIp = { ip, createdAt }

  const tripped =
    (await prisma.codeAttempt.count({ where: byCode })) >= PER_CODE_LIMIT
      ? byCode
      : (await prisma.codeAttempt.count({ where: byIp })) >= PER_IP_LIMIT
        ? byIp
        : null
  if (!tripped) return { limited: false }

  const oldest = await prisma.codeAttempt.findFirst({ where: tripped, orderBy: { createdAt: 'asc' } })
  const freesAt = (oldest?.createdAt.getTime() ?? now.getTime()) + WINDOW_MS
  return { limited: true, retryAfterMinutes: Math.max(1, Math.ceil((freesAt - now.getTime()) / 60_000)) }
}

export async function recordFailure({ ip, code, now = new Date() }: { ip: string; code: string; now?: Date }): Promise<void> {
  await prisma.codeAttempt.create({ data: { ip, code, createdAt: now } })
  await prisma.codeAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - WINDOW_MS) } } })
}
