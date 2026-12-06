import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/password'
import { signupMode } from '@/lib/signupMode'
import { linkVisitor, record } from '@/lib/analytics'

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().optional(),
})

export async function POST(request: Request) {
  // code-only deployments close open sign-up at the API, not just the links
  if (signupMode() === 'code') return Response.json({ error: 'Sign-up needs an access code.' }, { status: 403 })

  const json = await request.json()
  const parsed = signupSchema.safeParse(json)

  if (!parsed.success) {
    record('signup_failed', { method: 'open', reason: 'invalid' })
    return Response.json({ error: 'Invalid email or password (min 8 characters).' }, { status: 400 })
  }

  const { email, password, name } = parsed.data

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    record('signup_failed', { method: 'open', reason: 'email_exists' })
    return Response.json({ error: 'An account with this email already exists.' }, { status: 400 })
  }

  const passwordHash = await hashPassword(password)
  const user = await prisma.user.create({
    data: { email, passwordHash, name },
  })

  record('signup_completed', { method: 'open' }, { userId: user.id })
  linkVisitor(user.id)
  return Response.json({ id: user.id, email: user.email, name: user.name }, { status: 201 })
}
