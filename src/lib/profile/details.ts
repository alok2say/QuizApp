import type { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { profileSchema } from '@/lib/accessCodes/profile'

// The editable part of an account. Same rules as code sign-up; email is not
// editable, so it is left out (and stripped if a client sends it).
export const detailsSchema = profileSchema.pick({ name: true, mobile: true, institution: true })
export type Details = z.infer<typeof detailsSchema>

export type Profile = { email: string; name: string | null; mobile: string | null; institution: string | null }

export async function getProfile(userId: string): Promise<Profile | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true, mobile: true, institution: true },
  })
}

// A field left blank parses to undefined; store null so clearing it sticks
export async function updateDetails(userId: string, details: Details): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { name: details.name ?? null, mobile: details.mobile ?? null, institution: details.institution ?? null },
  })
}
