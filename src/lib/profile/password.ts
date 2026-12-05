import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { hashPassword, verifyPassword } from '@/lib/password'
import { passwordRule } from '@/lib/accessCodes/profile'

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: "The new passwords don't match", path: ['confirmPassword'] })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Choose a password different from your current one',
    path: ['newPassword'],
  })

// Only someone who knows the current password can set a new one. This is also
// the password a claimed access code logs in with.
export async function changePassword(userId: string, current: string, next: string): Promise<'ok' | 'wrong-current'> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } })
  if (!user || !(await verifyPassword(current, user.passwordHash))) return 'wrong-current'
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } })
  return 'ok'
}
