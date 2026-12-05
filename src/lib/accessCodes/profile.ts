import { z } from 'zod'

// blank optional fields are treated as not given
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional())

const mobile = z
  .string()
  .trim()
  .regex(/^[\d\s+\-()]+$/, 'Mobile number can only contain digits, spaces and + - ( )')
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length
    return digits >= 7 && digits <= 15
  }, 'Mobile number needs 7 to 15 digits')

// A password someone chooses: at sign-up (own password) and on the profile page
export const passwordRule = z
  .string()
  .refine((value) => value.trim() !== '', "Password can't be only spaces")
  .refine((value) => value.length >= 8, 'Password needs at least 8 characters')

// The account details a code holder fills in at step 2
export const profileSchema = z.object({
  email: z.email('Enter a valid email address'),
  name: optional(z.string().trim().max(60, 'Username can be at most 60 characters')),
  mobile: optional(mobile),
  institution: optional(z.string().trim().max(120, 'Institution can be at most 120 characters')),
  // absent or "" = keep the code's password. Only exactly "" counts as absent:
  // a password of only spaces is a mistake to report, not to silently drop
  password: z.preprocess(
    (value) => (value === '' ? undefined : value),
    passwordRule.optional(),
  ),
})
