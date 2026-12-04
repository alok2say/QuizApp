import type { signIn as nextAuthSignIn } from 'next-auth/react'

// Client-safe: used by the code sign-up form in the browser.

// Logs a just-created code account in. Never throws: any failure (refused,
// network error, bad response) returns false so the caller can fall back to
// the login page instead of leaving the form stuck.
export async function logInAfterCodeSignup(
  signIn: typeof nextAuthSignIn,
  code: string,
  password: string,
): Promise<boolean> {
  try {
    const result = await signIn('credentials', { identifier: code, password, redirect: false })
    return result?.ok === true
  } catch {
    return false
  }
}

// The password the new account logs in with right after code sign-up
export function codeSignupLoginPassword(choice: 'keep' | 'own', codePassword: string, ownPassword: string): string {
  return choice === 'own' ? ownPassword : codePassword
}
