// Per-deployment sign-up setting. Server-only: read from SIGNUP_MODE in .env
// (never NEXT_PUBLIC_), so changing it needs a server restart.
export type SignupMode = 'open' | 'code'

// Fails closed: only an explicit "open" allows sign-up without a code
export function signupMode(): SignupMode {
  return process.env.SIGNUP_MODE?.trim().toLowerCase() === 'open' ? 'open' : 'code'
}

export function signupPath(mode: SignupMode): '/signup' | '/signup/code' {
  return mode === 'open' ? '/signup' : '/signup/code'
}

// The password the new account logs in with right after code sign-up
export function codeSignupLoginPassword(choice: 'keep' | 'own', codePassword: string, ownPassword: string): string {
  return choice === 'own' ? ownPassword : codePassword
}
