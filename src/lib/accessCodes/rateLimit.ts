import { prisma } from '@/lib/prisma'

// Two limits on failed code attempts: per code stops guessing one code's
// password; per IP (looser, so a group on one network isn't locked out by
// each other's typos) stops sweeping many codes. Stored in Postgres because
// in-memory counters aren't shared between serverless instances.
export const PER_CODE_LIMIT = 10
export const PER_IP_LIMIT = 50
export const WINDOW_MS = 15 * 60 * 1000

export type Attempt = { limited: true; retryAfterMinutes: number } | { limited: false; succeed: () => Promise<void> }

export function clientIp(forwardedFor: string | null | undefined): string {
  const first = forwardedFor?.split(',')[0]?.trim()
  return first || 'local'
}

// Every attempt is written as a failure *before* the password is checked, then
// counted including itself. Parallel guesses therefore see each other: a burst
// of 200 can't all read "9 so far". A correct password calls succeed(), which
// removes the row, so only failures are kept. code must already be normalized.
export async function beginAttempt({ ip, code, now = new Date() }: { ip: string; code: string; now?: Date }): Promise<Attempt> {
  const windowStart = new Date(now.getTime() - WINDOW_MS)
  await prisma.codeAttempt.deleteMany({ where: { createdAt: { lt: windowStart } } })
  const { id } = await prisma.codeAttempt.create({ data: { ip, code, createdAt: now } })
  const succeed = async () => {
    await prisma.codeAttempt.delete({ where: { id } })
  }

  const createdAt = { gt: windowStart }
  const byCode = { code, createdAt }
  const byIp = { ip, createdAt }
  const tripped =
    (await prisma.codeAttempt.count({ where: byCode })) > PER_CODE_LIMIT
      ? byCode
      : (await prisma.codeAttempt.count({ where: byIp })) > PER_IP_LIMIT
        ? byIp
        : null
  if (!tripped) return { limited: false, succeed }

  // a refused attempt isn't a guess: drop it so it doesn't extend the wait
  await succeed()
  const oldest = await prisma.codeAttempt.findFirst({ where: tripped, orderBy: { createdAt: 'asc' } })
  const freesAt = (oldest?.createdAt.getTime() ?? now.getTime()) + WINDOW_MS
  return { limited: true, retryAfterMinutes: Math.max(1, Math.ceil((freesAt - now.getTime()) / 60_000)) }
}
