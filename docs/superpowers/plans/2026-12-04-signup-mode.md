# Sign-up Mode + Auto-login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `SIGNUP_MODE` env setting that makes code sign-up the only way in (default), and automatic login after a successful code sign-up.

**Architecture:** A server-only helper reads the env var; routes pass the mode as props to views. The open sign-up page and API are closed in `code` mode. `CodeSignupForm` calls NextAuth `signIn('credentials')` with the code and the password it already holds.

**Tech Stack:** Next.js 16 App Router, NextAuth 4, Vitest 4 (node environment — no component tests exist; behaviour that can be tested lives in `src/lib`).

**Spec:** `docs/superpowers/specs/2026-12-04-signup-mode-design.md`

## Global Constraints

- `'open'` only when `SIGNUP_MODE` is `open` (trimmed, case-insensitive); anything else, including unset, is `'code'`.
- Never expose via `NEXT_PUBLIC_`; read only on the server.
- Routes stay thin (CLAUDE.md layering); test mocks use `as never`.

## Review Focus

- `SIGNUP_MODE=" Open "` → `open` (whitespace/case) — test in Task 1.
- `/signup?callbackUrl=//evil.com` in code mode → redirect to `/signup/code` with no callbackUrl (sanitised) — test in Task 2.
- `POST /api/signup` in code mode with a valid body → 403 and no DB call — test in Task 2.
- Auto-login sign-in fails (e.g. rate limited) → user still lands on `/login?created=1` — manual check in Task 3.
- "Set my own" password chosen → auto-login uses the new password, not the code's — `codeSignupLoginPassword` test in Task 1.

---

### Task 1: Mode helper and pure helpers

**Files:**
- Create: `src/lib/signupMode.ts`, `src/lib/signupMode.test.ts`

**Interfaces — Produces:**
- `type SignupMode = 'open' | 'code'`
- `signupMode(): SignupMode` — reads `process.env.SIGNUP_MODE`
- `signupPath(mode: SignupMode): '/signup' | '/signup/code'`
- `codeSignupLoginPassword(choice: 'keep' | 'own', codePassword: string, ownPassword: string): string`

- [ ] Tests: unset → `code`; `open`, ` Open ` → `open`; `code`, `banana` → `code`; `signupPath('open') === '/signup'`, `signupPath('code') === '/signup/code'`; `codeSignupLoginPassword('keep','c','o') === 'c'`, `('own','c','o') === 'o'`. Use `vi.stubEnv`.
- [ ] Run `npx vitest run src/lib/signupMode.test.ts` → FAIL; implement; → PASS.
- [ ] Add `SIGNUP_MODE="code"` with a comment to `.env.example`. Commit.

### Task 2: Close the open sign-up path in code mode

**Files:**
- Modify: `src/app/api/signup/route.ts`, `src/app/api/signup/route.test.ts`
- Modify: `src/app/signup/page.tsx`; Create `src/app/signup/page.test.ts`
- Modify: `src/app/layout.tsx`, `src/features/site/SiteHeader.tsx` (prop `signupHref: string`)
- Modify: `src/app/login/page.tsx`, `src/features/auth/LoginForm.tsx` (prop `signupHref: string`)
- Modify: `src/app/signup/code/page.tsx`, `src/features/auth/CodeSignupForm.tsx` (prop `openSignup: boolean`; footer only when true)

- [ ] API tests: with `vi.stubEnv('SIGNUP_MODE','code')` a valid body → 403, `error` matches `/access code/i`, `prisma.user.create` not called. Existing tests stub `open`.
- [ ] Page test: mock `next/navigation` `redirect`; code mode + `callbackUrl=/quizzes` → `redirect('/signup/code?callbackUrl=%2Fquizzes')`; `callbackUrl=//evil.com` → `redirect('/signup/code')`; open mode → no redirect.
- [ ] Implement: API first line `if (signupMode() === 'code') return 403 { error: 'Sign-up needs an access code.' }`; page redirects via `withCallbackUrl(signupPath('code'), safeCallbackUrl(...))`; routes pass `signupPath(signupMode())` / `signupMode() === 'open'`; views use the props (LoginForm keeps `withCallbackUrl(signupHref, callbackUrl)`).
- [ ] `npm test`, `npx tsc --noEmit`, `npm run lint` → clean. Commit.

### Task 3: Auto-login after code sign-up

**Files:** Modify `src/features/auth/CodeSignupForm.tsx`

- [ ] In `createAccount`, after `ok`: `const result = await signIn('credentials', { identifier: code, password: codeSignupLoginPassword(passwordChoice, codePassword, profile.password), redirect: false })`. If `result?.ok` → `router.push(callbackUrl)`, `router.refresh()`; else the existing `/login?created=1` push. Keep the button disabled ("Logging you in…") while signing in.
- [ ] tsc + lint clean. Manual check in the browser: import a code, sign up with "keep" → lands on `/` logged in; another code with "own" → logged in; rate-limit fallback reaches `/login?created=1`. Commit.

### Task 4: Docs

- [ ] `docs/NAVIGATION.md`: add `SIGNUP_MODE` to access control, update `/signup` row and the navigation map (code sign-up → logged in → callbackUrl). Append a `docs/LEARNING_LOG.md` entry (why server-only env + why client `signIn`). Commit.
