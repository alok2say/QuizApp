# Access-code sign-up and login: design

Status: draft for approval, 2026-11-29.

## Intent

The site gets two ways to register, both live at the same time:

- **Open sign-up** (today's flow): anyone signs up with email and
  password, no checks.
- **Code sign-up:** a person issued a unique **code + password** pair
  (by the organisers, outside the site) proves they hold it, then
  creates their account.

The code only decides **who may register through that path**. Once
logged in, code users and open users see the same site: same quizzes,
library, leaderboard and roles. Admins never need a code.

## Goals

1. A code sign-up path: check code + password, then a profile form.
   Only a valid pair whose code is unused (not claimed by any account)
   opens the form.
2. Login with **email or code** plus password, in one form.
3. An admin page, `/admin/codes`, to load and manage codes.
4. Guessing protection: failed code checks are rate-limited per IP.

## Non-goals

- Gating any content by how the account was created. Access rules
  (`src/middleware.ts`, `authorization.ts`) are unchanged.
- Attaching a code to an account that already exists (open user later
  gets a code). One code = one new account.
- Email verification, password reset, SMS checks on the mobile number.
- An import script. Bulk loading is the admin page's CSV upload.
- Changing how admins are created (still promoted in the database).

## Anti-goals (would make it a failure even if it works)

- A code claimed twice, by a race or a replayed request.
- Code passwords stored or shown in plain text anywhere after import.
- The code check becoming a free oracle for guessing codes.
- Breaking open sign-up or email login for existing users.

## Decisions (from the conversation)

| Topic | Decision |
|---|---|
| Both doors open at once | Yes. Open sign-up unchanged; code sign-up added. |
| After login | Same site for everyone (option "a"). |
| Code sign-up form | Email (required); username, mobile number, institution (optional). |
| Login password for code users | At sign-up they choose: **keep the code's password** or **set their own**. |
| Login identifier | Email **or** code, plus their login password. |
| Admins | No code required, ever. |
| Managing codes | Admin page `/admin/codes`: CSV upload, add one, list with status, revoke unused, release used. |
| Release | Unlinks the code from the account: **stops code login only**; the person keeps email login. The code becomes claimable again, with its password unchanged. |
| Re-issuing codes | A code is **never re-issued to a different person** (organisers' rule, outside the site). Release exists so the same person can re-claim their code (e.g. after a mistake). See "Accepted risk". |
| Two-step mechanism | Approach A, "check, then claim" (below). |
| Rate limit | Yes: per code (10 / 15 min) and per IP (50 / 15 min). |

## Approaches considered (two-step sign-up)

- **A. Check, then claim (chosen).** Step 1 asks the server "is this
  pair valid and unused?" (yes/no, nothing claimed). Step 2 submits the
  code + code password again with the profile; the server re-verifies
  and, in one transaction, creates the user and claims the code. A
  unique constraint on the claim makes a second claim fail even under a
  race. Trade-off: the code password sits in browser memory between the
  two steps (no worse than any password field).
- **B. Signed ticket.** Step 1 returns a short-lived signed token;
  step 2 sends it. Avoids re-sending the password but needs a secret,
  expiry and an "expired ticket" error path. Too much machinery for a
  few minutes between screens.
- **C. One long form.** Code and profile fields together. Simplest, but
  contradicts the request that the form appears only after a valid code.

Chosen: A. The final re-check plus the database constraint enforce
"unused" regardless of what the browser does.

## How it works

### Data

New model:

```prisma
model AccessCode {
  id              String    @id @default(cuid())
  code            String    @unique   // normalized: trimmed, upper-case
  passwordHash    String              // bcrypt, same as User passwords
  createdAt       DateTime  @default(now())
  claimedByUserId String?   @unique   // one account per code, one code per account
  claimedBy       User?     @relation(fields: [claimedByUserId], references: [id])
  claimedAt       DateTime?
}
```

`User` gains `mobile String?`, `institution String?` and the back
relation `accessCode AccessCode?`. **Username** is stored in the
existing optional `name` field (display only, not unique, not a login).

Rate-limit bookkeeping: a `CodeAttempt` table (`id`, `ip`, `code`,
`createdAt`; see "Rate limit") recording **failed** attempts. Postgres,
not memory, because the app is deployed serverless (Vercel), where
in-memory counters aren't shared between instances. Rows older than the
window can be deleted opportunistically on insert.

Normalization: codes are compared after `trim()` and upper-casing, so
`abc123 ` and `ABC123` are the same code. Applied on import, check,
claim and login.

### Code sign-up flow (`/signup/code`)

```
 Step 1                         Step 2 (only after a valid, unused pair)
 ┌──────────────────────────┐   ┌──────────────────────────────────────┐
 │ Sign up with a code      │   │ Code ABC123 accepted                 │
 │ Code      [__________]   │   │ Email*        [__________________]   │
 │ Password  [__________]   │   │ Username      [__________________]   │
 │ [Continue]               │   │ Mobile        [__________________]   │
 │ No code? Sign up openly  │   │ Institution   [__________________]   │
 └──────────────────────────┘   │ Login password                       │
                                │ (•) Keep the code's password         │
                                │ ( ) Set my own  [______] (8+ chars)  │
                                │ [Create account]   Use another code  │
                                └──────────────────────────────────────┘
```

- `POST /api/signup/code/check` `{ code, password }` →
  `200 { ok: true }` when the pair matches an **unclaimed** code.
  Otherwise:
  - pair doesn't match any code (unknown code or wrong password):
    `400` "That code and password don't match." (same message for
    both, so the endpoint doesn't reveal which codes exist); counts as
    a failed attempt.
  - pair matches but the code is claimed: `409` "This code has already
    been used. If it's yours, log in with it." (safe to say: the caller
    has proven they hold the password); not a failed attempt.
  - rate-limited: `429` "Too many attempts. Try again in N minutes."
- `POST /api/signup/code` `{ code, codePassword, email, name?, mobile?,
  institution?, password? }`. `password` absent = keep the code's
  password (the user's `passwordHash` is set by hashing `codePassword`).
  Server re-verifies the pair (same errors/limit as above), validates
  the profile with Zod, then in **one transaction** creates the user and
  sets `claimedByUserId`/`claimedAt`. A unique-constraint failure on the
  claim → `409` "already been used". An existing email → `400` "An
  account with this email already exists. Log in instead."
- Success → `/login?created=1` (with `callbackUrl` carried as the open
  sign-up does today).

Validation (Zod): email required and valid; `password` if present min
8 chars; name ≤ 60 chars; institution ≤ 120 chars; mobile optional,
allowed characters digits, spaces, `+`, `-`, `(`, `)`, with 7–15
digits.

### Open sign-up

Unchanged, plus a link on `/signup`: "Have an access code? Sign up with
your code" → `/signup/code`, and the reverse link on `/signup/code`.

### Login

One identifier field, label "Email or code".

- Contains `@` → email login, exactly as today.
- Otherwise → code login: find the `AccessCode` by normalized code
  **with a claimed user**, then verify the password against **that
  user's** `passwordHash` (their login password: the code's, if they
  kept it, or their own). Unclaimed or released codes never log in.
- A failed **code** login counts toward the same per-IP rate limit;
  when limited, login shows "Too many attempts. Try again in N
  minutes." Email login is not rate-limited (unchanged behaviour).
- Error copy: "Those details don't match. Try again or create an
  account."

`verifyCredentials` in `src/lib/credentials.ts` becomes the single
place deciding email vs code; `authorize` in `auth.ts` passes the
identifier and the request IP.

### Admin page `/admin/codes` (ADMIN only)

Already covered by the `/admin/:path*` middleware; the page and its API
routes also re-check the role, like the quiz admin.

- **Upload CSV**: header `code,password`, one row per code. Server
  normalizes, hashes each password, inserts new codes. Result summary:
  "Added 48. Skipped 2 already on the list: ABC1, XYZ9. 1 row invalid:
  line 7 (missing password)." Duplicates inside the file count once.
  Limit 2,000 rows per upload.
- **Add one**: code + password fields, with a "Generate" button that
  fills a random 10-character code (uppercase letters and digits,
  ambiguous ones like `O`/`0`/`I`/`1` left out).
- **Table**: code, status (**Unused**, or **Used by** name/email **on**
  date), action. Filter Unused / Used / All; search by code or email.
- **Revoke** (unused codes): deletes the code, after a confirm dialog.
- **Release** (used codes): confirm dialog ("<email> will no longer be
  able to log in with this code. Their email login keeps working. The
  code can then be claimed again."), then clears `claimedByUserId` and
  `claimedAt`.
- Header gets an "Codes" link next to "Admin" for admins (or Admin
  becomes a small group; builder's call).

API (all ADMIN-checked): `GET /api/admin/codes`, `POST
/api/admin/codes` (one), `POST /api/admin/codes/import` (CSV text),
`DELETE /api/admin/codes/[id]` (revoke, unused only, else `409`),
`POST /api/admin/codes/[id]/release`.

### Accepted risk: release keeps the code's password

A person who kept the code's password has the same password on their
account. If a released code were handed to someone else, that person
could log into the previous owner's account by email. This is
accepted because codes are never re-issued to another person. If that
rule ever changes, release must set a new code password first.

Re-claiming a released code always creates a **new** account (codes are
never attached to an existing one, and the old email is already taken),
so release is for undoing a mistake. The release dialog says exactly
that (amended after the final review; the earlier copy promised "the
same person can claim it again", which can't work):

> `<email>` will no longer be able to log in with this code. Their email
> login keeps working. The code becomes unused, and claiming it again
> creates a new account with a different email. Release a code only to
> undo a mistake, never to give it to someone else.

### Rate limit

Two limits, so a group signing up together on one network (a class, a
hospital department) isn't locked out by each other's typos:

- **Per code: 10 failures per 15 minutes.** Stops guessing one code's
  password; locks only that code.
- **Per IP: 50 failures per 15 minutes.** Stops sweeping many codes
  from one place. IP is the first `x-forwarded-for` entry, falling
  back to a fixed key in dev.
- Both count the failed attempts of: code check, code sign-up re-check
  and code login. A failure counts against the IP always and against
  the normalized code too (whether or not that code exists, so the
  limit doesn't reveal which codes are real).
- When either limit is hit, the attempt gets `429` (or the login
  error) **without checking the pair**: "Too many attempts. Try again
  in N minutes."
- Successful attempts are not kept and don't reset the counters.
- Each attempt is written **before** its password check and counted
  including itself; a correct password then deletes it, and a refused
  (limited) attempt deletes it too. So parallel guesses see each other
  and can't all slip under the limit (amended after the final review).
- A miss (unknown, unclaimed or released code) is compared against a
  fixed dummy bcrypt hash, so it takes as long as a wrong password and
  response time doesn't reveal which codes exist.
- `CodeAttempt` therefore stores `ip` and `code` (normalized), with
  indexes on `[ip, createdAt]` and `[code, createdAt]`.
- One small module (`src/lib/rateLimit.ts`), unit-tested with an
  injected clock.

## Constraints

- Existing layering: routes in `src/app` only load data and check auth;
  views in `src/features/auth` and `src/features/admin`; logic in
  `src/lib` (TDD, tests next to code, `as never` for mocks).
- shadcn components only (`Card`, `Field`, `Input`, `RadioGroup`,
  `Table`, `AlertDialog`, `Alert`, `Badge`); design guards apply.
- NextAuth 4 Credentials + JWT stays; no new auth provider.
- bcrypt (`src/lib/password.ts`) for code passwords too.
- A Prisma migration adds the model and columns; no backfill needed.

## Left to the builder

- Exact file split inside `src/lib/` (e.g. `accessCodes.ts` for
  normalize/check/claim/import, `rateLimit.ts`).
- How the rate-limit reason reaches the login form through NextAuth
  (e.g. throwing an error whose message the form maps to copy).
- Table pagination (not needed below a few thousand codes).
- Visual details of the two-step form and admin page within the
  existing design system.
- Docs updates: `SPEC.md`, `docs/NAVIGATION.md`, `CONTEXT.md`,
  `docs/LEARNING_LOG.md`.
