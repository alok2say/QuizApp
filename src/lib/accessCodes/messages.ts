import type { ClaimResult } from './claim'

// User-facing copy for code sign-up and login, fixed by the design doc
export const MESSAGES = {
  mismatch: "That code and password don't match.",
  claimed: "This code has already been used. If it's yours, log in with it.",
  emailTaken: 'An account with this email already exists. Log in instead.',
  loginFailed: "Those details don't match. Try again or create an account.",
}

export function limitedMessage(minutes: number): string {
  return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`
}

// HTTP status + copy for every non-success result of a check or claim
export function failureResponse(result: Exclude<ClaimResult, { status: 'created' }>): Response {
  switch (result.status) {
    case 'mismatch':
      return Response.json({ error: MESSAGES.mismatch }, { status: 400 })
    case 'emailTaken':
      return Response.json({ error: MESSAGES.emailTaken }, { status: 400 })
    case 'claimed':
      return Response.json({ error: MESSAGES.claimed }, { status: 409 })
    case 'limited':
      return Response.json({ error: limitedMessage(result.retryAfterMinutes) }, { status: 429 })
  }
}
