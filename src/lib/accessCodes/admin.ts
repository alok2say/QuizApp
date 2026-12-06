import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/password'
import { isValidCode, normalizeCode } from './codes'
import { parseCodesCsv } from './csv'

export type CodeRow = {
  id: string
  code: string
  createdAt: Date
  claimedAt: Date | null
  claimedBy: { id: string; email: string; name: string | null } | null
}

type Outcome = { ok: true } | { ok: false; status: 404 | 409; error: string }

// What the admin page lists. Never selects the password hash.
export async function listCodes(): Promise<CodeRow[]> {
  return prisma.accessCode.findMany({
    orderBy: { createdAt: 'desc' },
    select: { id: true, code: true, createdAt: true, claimedAt: true, claimedBy: { select: { id: true, email: true, name: true } } },
  })
}

export async function addCode(rawCode: string, rawPassword: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const code = normalizeCode(rawCode)
  // trimmed like CSV import, so a pasted trailing space can't make a code unusable
  const password = rawPassword.trim()
  if (!isValidCode(code)) return { ok: false, error: "A code can't be empty or contain spaces or @." }
  if (!password) return { ok: false, error: 'Enter a password for the code.' }
  if (await prisma.accessCode.findUnique({ where: { code } })) return { ok: false, error: `${code} is already on the list.` }

  await prisma.accessCode.create({ data: { code, passwordHash: await hashPassword(password) } })
  return { ok: true }
}

export async function importCodes(
  text: string,
): Promise<{ added: number; skipped: string[]; invalid: { line: number; reason: string }[] }> {
  const { rows, invalid } = parseCodesCsv(text)

  // a code repeated inside the file counts once (the first row wins)
  const seen = new Set<string>()
  const firstRows = rows.filter((row) => !seen.has(row.code) && seen.add(row.code))

  const existing = await prisma.accessCode.findMany({
    where: { code: { in: firstRows.map((row) => row.code) } },
    select: { code: true },
  })
  const taken = new Set(existing.map((row) => row.code))
  const fresh = firstRows.filter((row) => !taken.has(row.code))

  if (fresh.length > 0) {
    const data = await Promise.all(fresh.map(async (row) => ({ code: row.code, passwordHash: await hashPassword(row.password) })))
    await prisma.accessCode.createMany({ data })
  }
  return { added: fresh.length, skipped: firstRows.filter((row) => taken.has(row.code)).map((row) => row.code), invalid }
}

// Revoke = delete. Only for codes nobody has claimed.
export async function revokeCode(id: string): Promise<Outcome> {
  const code = await prisma.accessCode.findUnique({ where: { id } })
  if (!code) return { ok: false, status: 404, error: 'That code no longer exists.' }
  if (code.claimedByUserId) return { ok: false, status: 409, error: 'This code is in use. Release it instead.' }

  await prisma.accessCode.delete({ where: { id } })
  return { ok: true }
}

// Release = unlink from the account: stops code login only; email login keeps
// working and the code can be claimed again (by the same person; see spec).
export async function releaseCode(id: string): Promise<Outcome> {
  const code = await prisma.accessCode.findUnique({ where: { id } })
  if (!code) return { ok: false, status: 404, error: 'That code no longer exists.' }
  if (!code.claimedByUserId) return { ok: false, status: 409, error: "This code isn't in use." }

  await prisma.accessCode.update({ where: { id }, data: { claimedByUserId: null, claimedAt: null } })
  return { ok: true }
}
