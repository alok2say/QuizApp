# Access-Code Sign-up and Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a second, code-gated sign-up path, email-or-code login, an admin page to manage codes, and rate limiting on code attempts, without changing open sign-up or what logged-in users can see.

**Architecture:** A new `AccessCode` model links one code to at most one `User`. Pure helpers (normalize, generate, CSV parse) and DB-backed services (rate limit, check/claim, admin operations) live in `src/lib/accessCodes/`. Thin route handlers call them. NextAuth's existing Credentials provider resolves email vs code inside `verifyCredentials`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + Postgres, NextAuth 4 (Credentials, JWT), Zod 4, bcrypt, shadcn (Base UI), Vitest 4.

**Spec:** `docs/superpowers/specs/2026-11-29-code-signup-design.md`

## Global Constraints

- Codes are normalized with `trim()` + upper-case everywhere (import, add, check, claim, login).
- A code may not contain `@` (login treats anything with `@` as an email).
- Code passwords are bcrypt-hashed via `src/lib/password.ts`; never stored, returned or logged in plain text.
- Rate limits: **per code 10 failures / 15 min**, **per IP 50 failures / 15 min**. Only failures are recorded. When limited, the pair is **not** checked.
- IP = first entry of `x-forwarded-for`, trimmed; fallback key `'local'`.
- Copy (verbatim):
  - mismatch: `That code and password don't match.`
  - claimed: `This code has already been used. If it's yours, log in with it.`
  - limited: `Too many attempts. Try again in N minutes.` (N = minutes until the oldest counted failure leaves the window, rounded up, min 1)
  - email taken: `An account with this email already exists. Log in instead.`
  - login failure: `Those details don't match. Try again or create an account.`
  - release dialog: `<email> will no longer be able to log in with this code. Their email login keeps working. Only release a code so the same person can claim it again.`
- Profile validation: email required and valid; own `password` ≥ 8 chars; `name` ≤ 60; `institution` ≤ 120; `mobile` only digits, spaces, `+ - ( )`, with 7–15 digits.
- CSV: header `code,password`; max 2,000 data rows.
- Generated codes: 10 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `O 0 I 1`; exactly 32 chars, so `byte % 32` from `globalThis.crypto.getRandomValues` is uniform). Web Crypto works in both Node and the browser, so `generateCode` runs in the admin page's client component too.
- Layering: routes in `src/app` (auth + call lib), views in `src/features/<area>`, logic in `src/lib`. Tests beside code, `as never` for partial mocks. shadcn components only; design guards apply (no hex, no arbitrary Tailwind values).
- Admin API routes re-check `getCurrentUser()` → 401 / 403, like `src/app/api/admin/quizzes/[quizId]/route.ts`.
- Route handler `params` is a `Promise` (Next 16).

## Review Focus

1. A code typed with spaces or in lower case (`" abc123 "`) at sign-up and login: expected to match `ABC123`. Test in Tasks 3 and 5.
2. Two people submitting the same unused code at once: expected exactly one account, the other gets the "already used" 409, and no orphan user is left. Test in Task 3 (claim returns `claimed` when `updateMany` count is 0, transaction throws so the user create rolls back).
3. A released code: code login must fail, the same person's email login must still work, and the code must be claimable again. Tests in Tasks 3 and 5.
4. A CSV from Excel: UTF-8 BOM, `\r\n` line endings, blank trailing lines, header in other case (`Code,Password`), a code containing `@`. Expected: BOM/CRLF/blank lines ignored, header case-insensitive, `@` rows reported invalid. Test in Task 7.
5. A request with no `x-forwarded-for` (local dev): expected to be limited under the `'local'` key, not to crash. Test in Task 2.

---

### Task 1: Schema, migration and pure code helpers

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_access_codes/` (generated)
- Create: `src/lib/accessCodes/codes.ts`
- Test: `src/lib/accessCodes/codes.test.ts`

**Interfaces:**
- Produces:
  - Prisma models `AccessCode { id, code @unique, passwordHash, createdAt, claimedByUserId String? @unique, claimedBy User?, claimedAt DateTime? }` and `CodeAttempt { id, ip, code, createdAt @default(now()), @@index([ip, createdAt]), @@index([code, createdAt]) }`; `User` gains `mobile String?`, `institution String?`, `accessCode AccessCode?`.
  - `normalizeCode(raw: string): string`
  - `isValidCode(code: string): boolean` — non-empty after normalize, ≤ 64 chars, no `@`, no whitespace inside
  - `looksLikeEmail(identifier: string): boolean` — contains `@`
  - `generateCode(): string`
  - `CODE_ALPHABET` constant

- [ ] **Step 1: Add the models and fields to `prisma/schema.prisma`** exactly as in the spec "Data" section, plus `CodeAttempt.code String`.
- [ ] **Step 2: Run `npx prisma migrate dev --name access_codes` then `npx prisma generate`.** Expected: migration created and applied, client regenerated, `npx tsc --noEmit` clean.
- [ ] **Step 3: Write failing tests** in `codes.test.ts`:

```ts
expect(normalizeCode('  abc123 ')).toBe('ABC123')
expect(isValidCode('ABC123')).toBe(true)
expect(isValidCode('   ')).toBe(false)
expect(isValidCode('A@B')).toBe(false)
expect(isValidCode('AB C')).toBe(false)
expect(looksLikeEmail('a@b.com')).toBe(true)
expect(looksLikeEmail('ABC123')).toBe(false)
const code = generateCode()
expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/)
expect(new Set(Array.from({ length: 50 }, generateCode)).size).toBe(50)
```

- [ ] **Step 4: Run `npx vitest run src/lib/accessCodes/codes.test.ts`.** Expected: FAIL (module not found).
- [ ] **Step 5: Implement `codes.ts`.**
- [ ] **Step 6: Run the test.** Expected: PASS.
- [ ] **Step 7: Commit** `feat: access code schema and code helpers`.

### Task 2: Rate limiter

**Files:**
- Create: `src/lib/accessCodes/rateLimit.ts`
- Test: `src/lib/accessCodes/rateLimit.test.ts`

**Interfaces:**
- Consumes: `prisma.codeAttempt` (Task 1)
- Produces:
  - `PER_CODE_LIMIT = 10`, `PER_IP_LIMIT = 50`, `WINDOW_MS = 15 * 60 * 1000`
  - `clientIp(forwardedFor: string | null | undefined): string`
  - `type Limit = { limited: false } | { limited: true; retryAfterMinutes: number }`
  - `checkRateLimit(args: { ip: string; code: string; now?: Date }): Promise<Limit>` — `code` already normalized
  - `recordFailure(args: { ip: string; code: string; now?: Date }): Promise<void>` — also deletes rows older than `WINDOW_MS` (`deleteMany`)

- [ ] **Step 1: Write failing tests** (mock `@/lib/prisma` with `codeAttempt: { count, findFirst, create, deleteMany }`):
  - `clientIp('1.2.3.4, 10.0.0.1')` → `'1.2.3.4'`; `clientIp(null)` → `'local'`; `clientIp('  ')` → `'local'`.
  - not limited when code count is 9 and IP count is 49.
  - limited when code count is 10 (IP 0); limited when IP count is 50 (code 0).
  - `retryAfterMinutes`: oldest counted failure at `now - 14m30s` → `1`; at `now - 1m` → `14`.
  - counts are queried with `createdAt: { gt: now - WINDOW_MS }` (assert the `where` argument).
  - `recordFailure` calls `create` with `{ ip, code }` and `deleteMany` with `createdAt: { lt: now - WINDOW_MS }`.
- [ ] **Step 2: Run `npx vitest run src/lib/accessCodes/rateLimit.test.ts`.** Expected: FAIL.
- [ ] **Step 3: Implement.** For `retryAfterMinutes`, take the oldest in-window row of whichever limit tripped (`findFirst` ordered by `createdAt asc`), `Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 60000))`.
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: per-code and per-IP rate limit for code attempts`.

### Task 3: Check and claim service

**Files:**
- Create: `src/lib/accessCodes/claim.ts`
- Test: `src/lib/accessCodes/claim.test.ts`

**Interfaces:**
- Consumes: `normalizeCode`, `checkRateLimit`, `recordFailure`, `hashPassword`, `verifyPassword`
- Produces:
  - `type CheckResult = { status: 'ok'; codeId: string } | { status: 'mismatch' } | { status: 'claimed' } | { status: 'limited'; retryAfterMinutes: number }`
  - `checkCode(args: { code: string; password: string; ip: string }): Promise<CheckResult>` — normalizes; rate-limit first; unknown code or wrong password → `recordFailure` + `mismatch`; right password but `claimedByUserId` set → `claimed` (no failure recorded).
  - `type ProfileInput = { email: string; name?: string; mobile?: string; institution?: string; password?: string }`
  - `type ClaimResult = { status: 'created'; userId: string } | { status: 'emailTaken' } | Exclude<CheckResult, { status: 'ok' }>`
  - `claimCodeAndCreateUser(args: { code: string; codePassword: string; ip: string; profile: ProfileInput }): Promise<ClaimResult>`

- [ ] **Step 1: Write failing tests** (mock prisma `accessCode.findUnique`, `user.findUnique`, `$transaction` running its callback with a `tx` mock of `user.create` + `accessCode.updateMany`; mock rateLimit and password modules):
  - `checkCode` with `' abc123 '` looks up `code: 'ABC123'`.
  - limited → returns `limited`, does not call `findUnique` or `verifyPassword`.
  - unknown code → `mismatch`, `recordFailure` called with normalized code.
  - wrong password → `mismatch`, `recordFailure` called.
  - right password, claimed → `claimed`, `recordFailure` not called.
  - right password, unclaimed → `{ status: 'ok', codeId }`.
  - claim: existing email → `emailTaken`, no transaction.
  - claim without `profile.password` → `user.create` gets `passwordHash` = hash of `codePassword`; with `password` → hash of it.
  - claim: `updateMany` called with `where: { id: codeId, claimedByUserId: null }` and `data: { claimedByUserId, claimedAt }`; count `1` → `created`.
  - claim race: `updateMany` count `0` → `claimed`, and the transaction callback threw (so `$transaction` rejected and nothing was committed).
  - claim race at the DB: `user.create` rejects with Prisma `P2002` on `email` → `emailTaken`.
- [ ] **Step 2: Run `npx vitest run src/lib/accessCodes/claim.test.ts`.** Expected: FAIL.
- [ ] **Step 3: Implement.** `claimCodeAndCreateUser` calls `checkCode` first, returns its non-`ok` result as-is, then the email check, then `prisma.$transaction(async (tx) => …)` creating the user and claiming with `updateMany`; throw a private `CodeAlreadyClaimed` error when count ≠ 1 and map it to `claimed` outside the transaction.
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: check and claim access codes`.

### Task 4: Sign-up API routes

**Files:**
- Create: `src/app/api/signup/code/check/route.ts`, `src/app/api/signup/code/route.ts`
- Create: `src/lib/accessCodes/messages.ts` (the copy strings from Global Constraints, plus `limitedMessage(minutes: number): string`)
- Test: `src/app/api/signup/code/check/route.test.ts`, `src/app/api/signup/code/route.test.ts`

**Interfaces:**
- Consumes: `checkCode`, `claimCodeAndCreateUser`, `clientIp`
- Produces:
  - `POST /api/signup/code/check` body `{ code, password }` → `200 {ok:true}` | `400 {error: mismatch}` | `409 {error: claimed}` | `429 {error: limited}`
  - `POST /api/signup/code` body `{ code, codePassword, email, name?, mobile?, institution?, password? }` → `201 {id}` | `400 {error}` (validation: first Zod issue message, or emailTaken copy) | `409` | `429`
  - `profileSchema` (Zod, exported from `src/lib/accessCodes/profile.ts`, with the Global Constraints rules; empty strings for optional fields become `undefined`)

- [ ] **Step 1: Write failing tests** (mock `@/lib/accessCodes/claim`): each status mapping above; IP passed from `x-forwarded-for`; invalid JSON → 400; `profileSchema` rejects mobile `'12345'` (5 digits) and `'98765abc43'`, accepts `'+91 98765-43210'`, rejects name of 61 chars, turns `institution: ''` into `undefined`.
- [ ] **Step 2: Run `npx vitest run src/app/api/signup/code src/lib/accessCodes`.** Expected: new tests FAIL.
- [ ] **Step 3: Implement `profile.ts`, `messages.ts` and both routes.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: code sign-up API`.

### Task 5: Email-or-code login

**Files:**
- Modify: `src/lib/credentials.ts`, `src/lib/credentials.test.ts`
- Modify: `src/lib/auth.ts`
- Modify: `src/features/auth/LoginForm.tsx`

**Interfaces:**
- Consumes: `looksLikeEmail`, `normalizeCode`, `checkRateLimit`, `recordFailure`, `clientIp`
- Produces:
  - `verifyCredentials(identifier: string, password: string, ip: string): Promise<{ id: string; email: string; role: 'USER' | 'ADMIN' } | null>`; throws `new Error(\`RATE_LIMITED:${minutes}\`)` when a code login is limited.
  - `authorize(credentials, req)` reads `credentials.identifier` and `clientIp(req.headers?.['x-forwarded-for'])`. The Credentials field is renamed `email` → `identifier`.

- [ ] **Step 1: Update/extend `credentials.test.ts`** (existing email tests pass `ip`; add mocks for `prisma.accessCode.findUnique` and rateLimit):
  - `' user@example.com '` (trimmed) → email path as before; email path never calls `checkRateLimit`.
  - `' abc123 '` → looks up `code: 'ABC123'` with `include: { claimedBy: true }`; verifies against `claimedBy.passwordHash`; returns that user.
  - code unclaimed (`claimedBy: null`, i.e. released or never claimed) → `null` and `recordFailure` called.
  - code wrong password → `null` and `recordFailure` called.
  - code limited → rejects with `RATE_LIMITED:7` (for `retryAfterMinutes: 7`), no password check.
- [ ] **Step 2: Run `npx vitest run src/lib/credentials.test.ts`.** Expected: FAIL.
- [ ] **Step 3: Implement** in `credentials.ts`; wire `auth.ts`.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Update `LoginForm`:** field label `Email or code`, `id="login-identifier"`, `type="text"`, `autoComplete="username"`, `autoCapitalize="none"`; `signIn('credentials', { identifier, password, redirect: false })`; `result.error` starting `RATE_LIMITED:` → `limitedMessage(n)`, else the login-failure copy.
- [ ] **Step 6: Verify in the browser** (dev server): an existing email user still logs in; a wrong password shows the new copy. `npx tsc --noEmit` and `npx eslint .` clean.
- [ ] **Step 7: Commit** `feat: log in with email or access code`.

### Task 6: Code sign-up page

**Files:**
- Create: `src/app/signup/code/page.tsx`, `src/features/auth/CodeSignupForm.tsx`
- Modify: `src/features/auth/SignupForm.tsx` (footer link)

**Interfaces:**
- Consumes: the two Task 4 endpoints, `readErrorBody`, `withCallbackUrl`, `safeCallbackUrl`
- Produces: `CodeSignupForm({ callbackUrl }: { callbackUrl: string })`

- [ ] **Step 1: Build `page.tsx`** like `src/app/signup/page.tsx` (sanitized `callbackUrl`).
- [ ] **Step 2: Build `CodeSignupForm`** per the spec sketch: step 1 Code + Password → `check`; on 200 show step 2 with "Code ABC123 accepted" (normalized), Email*, Username, Mobile (`type="tel"`), Institution, a `RadioGroup` "Login password": `Keep the code's password` (default) / `Set my own` revealing a password input (`minLength={8}`, `autoComplete="new-password"`); "Use another code" returns to step 1 and clears both steps. Submit → `POST /api/signup/code` with `codePassword` and `password` only when "Set my own". Errors in a destructive `Alert`; 201 → `/login?created=1` exactly as `SignupForm` does. Card titles: `Sign up with a code` / `Create your account`. Footer link `No code? Sign up without one` → `/signup`.
- [ ] **Step 3: Add to `SignupForm` footer:** `Have an access code? Sign up with your code` → `withCallbackUrl('/signup/code', callbackUrl)`.
- [ ] **Step 4: Verify in the browser** with a code inserted via Task 8's page or `npx prisma studio`: wrong pair → mismatch copy; right pair → step 2; keep-password path → log in by code and by email with the code's password; set-own path → both logins work with the own password, not the code's; same code again → claimed copy; 11 wrong tries on one code → limited copy. Light/dark and 360px via `python3 scripts/visual-snapshots.py`.
- [ ] **Step 5: Commit** `feat: code sign-up page`.

### Task 7: Admin code operations

**Files:**
- Create: `src/lib/accessCodes/admin.ts`, `src/lib/accessCodes/csv.ts`
- Test: `src/lib/accessCodes/admin.test.ts`, `src/lib/accessCodes/csv.test.ts`

**Interfaces:**
- Consumes: `normalizeCode`, `isValidCode`, `hashPassword`
- Produces:
  - `parseCodesCsv(text: string): { rows: { code: string; password: string; line: number }[]; invalid: { line: number; reason: string }[] }` — max 2,000 data rows (more → single invalid entry `{ line: 0, reason: 'More than 2000 rows' }` and no rows)
  - `type CodeRow = { id: string; code: string; createdAt: Date; claimedAt: Date | null; claimedBy: { email: string; name: string | null } | null }`
  - `listCodes(): Promise<CodeRow[]>` (newest first)
  - `addCode(code: string, password: string): Promise<{ ok: true } | { ok: false; error: string }>` (invalid code / empty password / already exists)
  - `importCodes(text: string): Promise<{ added: number; skipped: string[]; invalid: { line: number; reason: string }[] }>` — skips codes already in DB and duplicates within the file (counted once); `createMany`
  - `revokeCode(id: string): Promise<{ ok: true } | { ok: false; status: 404 | 409; error: string }>` — 409 if claimed
  - `releaseCode(id: string): Promise<{ ok: true } | { ok: false; status: 404 | 409; error: string }>` — 409 if unclaimed; clears `claimedByUserId`, `claimedAt`

- [ ] **Step 1: Write failing `csv.test.ts`:** BOM + `Code,Password\r\nabc,pw1\r\n\r\n` → one row `{ code: 'ABC', password: 'pw1', line: 2 }`; missing header → invalid line 1 `Header must be code,password`; row `x@y,pw` → invalid `Code can't contain @`; row `abc,` → invalid `Missing password`; 2,001 rows → the over-limit result; a password containing a comma is not supported (row with 3 fields → invalid `Expected 2 columns`).
- [ ] **Step 2: Write failing `admin.test.ts`** (prisma mocked): import of `ABC, abc, NEW` with `ABC` already in DB → `added: 1`, `skipped: ['ABC']`; passwords passed to `createMany` are hashes; `revokeCode` on a claimed code → 409 and no delete; `releaseCode` on an unclaimed code → 409; `releaseCode` on a claimed code → `update` with `{ claimedByUserId: null, claimedAt: null }`.
- [ ] **Step 3: Run `npx vitest run src/lib/accessCodes`.** Expected: new tests FAIL.
- [ ] **Step 4: Implement `csv.ts` and `admin.ts`.**
- [ ] **Step 5: Run the tests.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: admin operations for access codes`.

### Task 8: Admin codes API and page

**Files:**
- Create: `src/app/api/admin/codes/route.ts` (GET list, POST add), `src/app/api/admin/codes/import/route.ts` (POST, body `{ csv: string }`), `src/app/api/admin/codes/[id]/route.ts` (DELETE), `src/app/api/admin/codes/[id]/release/route.ts` (POST)
- Test: `route.test.ts` beside each
- Create: `src/app/admin/codes/page.tsx`, `src/features/admin/AccessCodesView.tsx`, `src/features/admin/AddCodeForm.tsx`, `src/features/admin/ImportCodesForm.tsx`, `src/features/admin/CodeActions.tsx`
- Modify: `src/features/site/SiteHeader.tsx` (ADMIN: `Codes` → `/admin/codes` after `Admin`)

**Interfaces:**
- Consumes: Task 7 functions, `generateCode`, `getCurrentUser`
- Produces: the API above; responses `{ codes: CodeRow[] }`, `{ ok: true }`, import summary as returned by `importCodes`.

- [ ] **Step 1: Write failing route tests:** each route → 401 with no user, 403 for `USER`; happy path status/body; `revokeCode`/`releaseCode` `{ ok:false, status }` passed through.
- [ ] **Step 2: Run `npx vitest run src/app/api/admin/codes`.** Expected: FAIL.
- [ ] **Step 3: Implement the routes.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Build the page.** Server page: `getCurrentUser()`, redirect non-admins like `src/app/admin/quizzes/page.tsx`, load `listCodes()`, render `AccessCodesView`. View: heading `Access codes`; counts (`N unused · M used`); `AddCodeForm` (Code + Password inputs, a `Generate` button that fills the code with `generateCode()` called client-side); `ImportCodesForm` (file input reading the file as text → POST, then show the summary sentence from the spec); filter `Unused / Used / All` and search box (client-side over the loaded rows); `Table` with code, status `Badge` (`Unused` / `Used by <name or email> on <date>`), action `CodeActions` (`Revoke` for unused, `Release` for used, both `AlertDialog`, release copy from Global Constraints); after any mutation `router.refresh()`.
- [ ] **Step 6: Verify in the browser** as admin: add, generate, import a sample CSV (include a BOM/CRLF file and a duplicate), revoke, release (then the released user can't log in by code but can by email). Snapshots light/dark/360px. `npx tsc --noEmit`, `npx eslint .`, `npm test` clean.
- [ ] **Step 7: Commit** `feat: admin page for access codes`.

### Task 9: Docs and final gate

**Files:**
- Modify: `SPEC.md` (new "Access-code sign-up" section summarizing the spec decisions), `docs/NAVIGATION.md` (pages `/signup/code`, `/admin/codes`; API routes; header Codes link; login identifier), `docs/LEARNING_LOG.md` (one "why" entry: check-then-claim + `updateMany` guard, two rate-limit keys, DB-backed limiter on serverless, accepted release risk), `CONTEXT.md` (where we are / next steps)

- [ ] **Step 1: Write the doc updates.**
- [ ] **Step 2: Read back `SPEC.md`'s diff** (`git diff SPEC.md`) and confirm the section landed.
- [ ] **Step 3: Full gate:** `npm test`, `npx tsc --noEmit`, `npx eslint .`. Expected: all clean.
- [ ] **Step 4: Commit** `docs: access-code sign-up`.
