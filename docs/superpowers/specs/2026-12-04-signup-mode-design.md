# Sign-up mode per deployment + auto-login after code sign-up

Date: 2026-12-04 · Status: approved

## Intent
Some deployments should only let people join with an access code; others keep
open sign-up. And a user who has just proven their code shouldn't have to type
the same credentials again on the login page.

## Goals
- `SIGNUP_MODE` env setting: `open` = today's behaviour (both sign-up pages),
  `code` or unset = code sign-up only.
- In `code` mode the open sign-up path is gone, not just unlinked.
- After a successful code sign-up the user is logged in automatically (both modes).

## Non-goals
- Per-hostname switching inside one deployment, admin UI for the setting.
- Changing the code sign-up steps or the login form fields.

## Approaches
1. **Server-only env var + client `signIn` after sign-up (chosen).** Read the mode
   on the server, pass it as props; the form already holds code + password, so it
   calls the same `signIn('credentials')` as the login page.
2. Server sets the session cookie inside `POST /api/signup/code` — rejected:
   works against how NextAuth 4 issues JWT sessions, more code, separate path.
3. Remove open sign-up entirely — rejected: varies by deployment.

## Design
- `src/lib/signupMode.ts`: `signupMode(): 'open' | 'code'` — `'open'` only when
  `process.env.SIGNUP_MODE === 'open'` (trimmed, case-insensitive); anything else
  `'code'` (fail closed). Server-only, never `NEXT_PUBLIC_`. Change needs restart.
- `code` mode:
  - root layout passes the mode to `SiteHeader`; "Sign up" → `/signup/code`.
  - login page passes it to `LoginForm`; its sign-up link → `/signup/code`.
  - `/signup` page redirects to `/signup/code`, keeping a safe `callbackUrl`.
  - `POST /api/signup` → 403 `{ error }`.
  - `CodeSignupForm` hides the "No code? Sign up without one" footer.
- Auto-login: after `201` from `/api/signup/code`, call
  `signIn('credentials', { identifier: code, password: own ? newPassword : codePassword, redirect: false })`.
  Success → `router.push(callbackUrl)` + `router.refresh()`. Failure → fall back
  to `/login?created=1` (account exists, nothing lost).

## Left to the builder
Exact 403 message wording; test structure.
