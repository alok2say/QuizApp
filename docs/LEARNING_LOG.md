# Learning Log — Project Foundation

Purpose: a step-by-step record of **what we did and why**, for the
learning goal of this project (see `SPEC.md` intro / project memory).
This complements `CONTEXT.md` (session continuity / where we are) — this
file is the durable "why" behind each concrete step, in execution order.
Plan being executed: `docs/superpowers/plans/2026-08-16-project-foundation.md`.

---

## Task 1: Project scaffold + tooling

### Step 1 — Scaffold the Next.js project
```bash
npx create-next-app@latest . --typescript --app --eslint --src-dir --import-alias "@/*" --no-tailwind
```
**Why:** This is the standard, officially-supported way to bootstrap a
Next.js project — it wires up the build config, TypeScript config, ESLint
config, and the App Router folder convention correctly in one shot, so we
don't hand-assemble a `next.config`/`tsconfig` from scratch and risk
subtle misconfiguration. Flags chosen deliberately:
- `--typescript` — project convention is TS throughout, no `.js` sources.
- `--app` — the App Router (not the older Pages Router), Next.js's
  current recommended architecture.
- `--src-dir` — keeps app code under `src/`, separate from root-level
  config files, for a cleaner top-level listing as the project grows.
- `--import-alias "@/*"` — lets code import as `@/lib/prisma` instead of
  relative paths like `../../lib/prisma`, which stays readable as the
  folder tree deepens.
- `--no-tailwind` — not using Tailwind for this project (no styling
  framework decision made yet; kept out so it's not the default).

Hit a snag: `create-next-app` refuses to run in a directory it doesn't
consider "empty" — `CONTEXT.md`/`SPEC.md` (our own planning docs) tripped
that check. Worked around it by moving them out temporarily and back
after scaffolding; not a real conflict, just an overly strict emptiness
check in the tool.

### Step 2 — Install additional dependencies
```bash
npm install next-auth@^4 bcrypt zod @prisma/client
npm install -D prisma vitest @vitejs/plugin-react vite-tsconfig-paths @types/bcrypt
```
**Why:** `create-next-app` only installs the Next.js core (next/react/
react-dom). Everything else this plan needs is added explicitly:
- `next-auth@^4` — handles login sessions/cookies; pinned to v4
  deliberately (v5/Auth.js beta has a different, less battle-tested API
  for Credentials-only setups, which is what this project uses).
- `bcrypt` — industry-standard password hashing; never store/compare
  plaintext passwords.
- `zod` — runtime input validation (e.g. signup form data) with
  TypeScript-inferred types, so validation logic and types can't drift.
- `@prisma/client` — the generated, type-safe DB query client Prisma
  produces from `schema.prisma` (added in Task 2).
- `-D prisma` — the Prisma CLI (migrations, schema generation); dev-only,
  not needed at runtime.
- `-D vitest`, `@vitejs/plugin-react`, `vite-tsconfig-paths` — the test
  runner and its supporting plugins (see Step 3 below for why Vitest).
- `-D @types/bcrypt` — TypeScript type definitions for `bcrypt`, which
  ships without its own types.

### Step 3 — Configure Vitest
**Why:** Next.js doesn't include a test runner out of the box. We chose
Vitest over Jest because it reuses Vite's fast esbuild-based transform
pipeline (near-instant TS/ESM support, no separate Babel/ts-jest config
needed) — less setup friction for a learning project where we want to
focus on app code, not test-tooling config. `vite-tsconfig-paths` is
required specifically because `tsconfig.json` defines the `@/*` import
alias (from Step 1) — without teaching Vitest to resolve that alias, any
test file importing app code via `@/...` would fail to resolve the
module. The `"test": "vitest run"` script in `package.json` gives the
project one conventional command (`npm test`) instead of relying on
everyone remembering the raw `npx vitest run` invocation.

### Step 4 — Write a smoke test
**Why:** This test doesn't assert anything about our app's logic — it
only proves the test *runner itself* works end-to-end (Vitest can find
the file, execute it, report a result) before we start writing tests with
real logic in Task 3 onward. If a later real test fails, we want to
already know the harness isn't the problem.

### Step 5 — Run the smoke test
Ran `npm test` — 1/1 passed, confirming Vitest + the tsconfig-paths
resolution work end-to-end. Two informational Vite warnings appeared
(config file could be `.mjs`/ESM, `vite-tsconfig-paths` could be replaced
by a native Vite option) — left as-is; they're forward-compatibility
notices, not errors, and not worth spending time on for a learning-stage
setup.

### Step 6 — Confirm the dev server boots
Ran `npm run dev`, visited `localhost:3000`, confirmed the default Next.js
starter page rendered. Confirms the scaffold is actually runnable, not
just correct-looking files on disk.

### Step 7 — Commit
Committed the scaffold. Along the way, `.serena/` (Serena MCP tool config,
unrelated to the app) got staged and committed by accident before we
gitignored it — fixed with a follow-up commit (`git rm -r --cached
.serena`) that removes it from tracking without deleting it from disk.
Lesson: check `git status` right before committing, not just when first
staging — state can shift between the two if commands run out of order.

**Task 1 complete.** Next: Task 2 (Prisma schema + client singleton).

---

## Task 2: Prisma schema + client singleton

### Step 1 — Write the full Prisma schema
Wrote `prisma/schema.prisma` with all models from `SPEC.md` (`User`,
`Quiz`, `Question`, `Option`, `Attempt`, `AttemptAnswer`) even though only
`User` is needed for this task's auth goal. **Why:** Prisma migrations are
additive and simplest to reason about when the full shape is defined up
front — adding models later means a second migration touching foreign
keys that already exist. Notable choices: `cuid()` IDs (collision-
resistant, no DB round-trip, don't leak row count/order like auto-
increment integers); `onDelete: Cascade` on `Question→Quiz` and
`Option→Question` but deliberately *not* on `Attempt` relations (deleting
a quiz shouldn't silently wipe historical attempt records); the
`isLeaderboardEligible` flag + composite index — the denormalized
leaderboard-eligibility flag from `SPEC.md`, letting leaderboard queries
filter on an indexed boolean instead of recomputing "is this the user's
best attempt" on every read; `@@unique([attemptId, questionId])` enforces
"one answer per question per attempt" at the DB level rather than trusting
application code.

### Step 2 — Document environment variables
Created `.env.example` (committed) documenting `DATABASE_URL`,
`NEXTAUTH_SECRET`, `NEXTAUTH_URL` without real values — versus the real
`.env` (gitignored, Step 3) which holds actual secrets.

### Step 3 — Provision Postgres + real `.env` (with detours)
Provisioned a free-tier Supabase Postgres project and filled in `.env`.
Hit several real-world snags worth remembering:
- **Direct connection blocked**: `db.<ref>.supabase.co:5432` requires
  IPv6; many networks block it. Fix: use Supabase's **connection
  pooler** host (`aws-0-<region>.pooler.supabase.com`) instead, which
  works over IPv4.
- **`@` in password breaks the URL**: a password containing a literal
  `@` character collides with the `@` that separates credentials from
  host in a connection-string URL, silently corrupting the parsed
  username/host. Fix: regenerate a password without special characters
  needing percent-encoding (simplest for a learning project), or
  percent-encode it (`%40` for `@`) if keeping it.
- **Transaction-mode pooler (port `6543`) doesn't work for migrations**:
  it doesn't support the session-level features (advisory locks) Prisma
  Migrate needs, so `prisma migrate dev` just hangs indefinitely rather
  than erroring clearly. Fix: use the **Session pooler** (same host,
  port `5432`) for migrations. Transaction mode is fine for the app's
  normal query traffic later, just not for `migrate`.
- **A real secret leaked into this chat twice** — once via the
  environment-notification hook echoing `.env`'s contents, once via an
  unmasked `grep` while debugging. Lesson for the future: always mask
  credential values before printing them (e.g.
  `sed -E 's#(:)[^:@]+(@)#\1***\2#'`), and rotate any secret that ends up
  in a chat transcript, since transcripts should be treated as exposed.
  Password was rotated after this.

### Step 4 — Run the initial migration (real breaking-change detour)
`npx prisma migrate dev --name init` failed outright at first with
`P1012`: **Prisma 7 removed `datasource.url` from `schema.prisma`** —
connection config now lives in a separate `prisma.config.ts` file, loaded
via `dotenv` and passed through `defineConfig()`. This is exactly the
kind of breaking change `AGENTS.md` warns about — the installed CLI
(`prisma@7.9.1`) is newer than the plan (written against Prisma 5/6's
API). Fixed by: installing `dotenv` as a dev dependency, removing the
`url` line from the `datasource` block, and adding `prisma.config.ts`
that reads `DATABASE_URL` from `process.env` (mirroring what `prisma
init` itself now generates for npm-based projects). Also installed `pg`
directly, which Prisma 7's client will need later (Step 6) since driver-
based database access replaced the old built-in connector for some
providers. After the connection-string detours above, migration applied
successfully — `prisma/migrations/20260816140212_init/` created.

### Step 5 — Verify tables were created
Ran `npx prisma studio`, confirmed all six tables (`User`, `Quiz`,
`Question`, `Option`, `Attempt`, `AttemptAnswer`) appear in the sidebar,
backed by the real Supabase DB — visual proof the migration didn't just
report success but actually created the schema.

### Step 6 — Prisma client singleton (another Prisma 7 detour)
Installed `@prisma/adapter-pg` and wrote `src/lib/prisma.ts` using the
driver-adapter pattern (see chat for why). Hit one more snag: TypeScript
reported `Module '"@prisma/client"' has no exported member 'PrismaClient'`
— turned out the client had never actually been generated into
`node_modules/@prisma/client` (it re-exports from `.prisma/client`, which
didn't exist yet). Normally `prisma migrate dev` auto-runs `prisma
generate` after migrating, but that apparently didn't happen here (likely
due to the earlier connection-string retries interrupting the flow). Fixed
with an explicit `npx prisma generate`. Lesson: after any Prisma schema
or migration change, if types look stale/missing, `prisma generate` is
the first thing to try before assuming the code itself is wrong.

---

## Task 3: Password hashing utility

Followed TDD: wrote `src/lib/password.test.ts` first, confirmed it failed
for the right reason (`Cannot find module './password'` — one detour: the
file was initially saved empty, re-pasting fixed it), then implemented
`src/lib/password.ts` using `bcrypt.hash`/`bcrypt.compare`. All 3 tests
passed on the first real run. **Why bcrypt's two-function API, not a
simple hash-and-compare**: `bcrypt.hash` generates a random salt per call
and embeds it in the output, so identical passwords produce different
hashes — `bcrypt.compare` extracts that embedded salt to redo the
computation correctly, which a naive `hash(input) === storedHash` check
couldn't do. `SALT_ROUNDS = 10` is bcrypt's standard default cost factor:
expensive enough to resist brute-forcing, cheap enough not to slow down
real logins noticeably.

---

## Task 4: Signup logic + API route

TDD again: `src/app/api/signup/route.test.ts` mocks `@/lib/prisma`
entirely (via `vi.mock`), so tests run instantly against fake DB
responses instead of the real Supabase DB, and can force scenarios like
"duplicate email" without needing matching real rows. Implemented
`src/app/api/signup/route.ts` as a Next.js App Router route handler — a
plain `export async function POST(request: Request)` returning a
`Response`, no Express-style `req`/`res`. Used zod's `safeParse` (returns
a result object) instead of `parse` (throws) so invalid input becomes a
normal `400` rather than an uncaught exception. Deliberately checks for
a duplicate email *before* hashing the password, since hashing is the
expensive step and shouldn't be paid for a request about to be rejected
anyway. All 3 tests passed on the first real run — no detours this time.

---

## Task 5: Credential verification + NextAuth configuration

Confirmed installed `next-auth@4.24.15` matches the plan's pinned `^4`
before writing v4-specific code, given how many other libraries in this
stack turned out to have breaking changes vs. the plan's assumptions —
no surprises this time. TDD flow for `verifyCredentials` (mocks both
`prisma` *and* `password.ts`, since this function is meant to be thin
orchestration, not re-testing bcrypt/DB logic already covered elsewhere).
**Deliberate security choice**: `verifyCredentials` returns `null` for
both "no such user" and "wrong password" — never distinguishing which,
so an attacker can't enumerate valid emails by comparing error responses.
Added `src/types/next-auth.d.ts` (TypeScript "module augmentation" —
merges our `id`/`role` fields into NextAuth's built-in `Session`/`User`/
`JWT` interfaces instead of replacing them, so `session.user.role` is
type-checked everywhere in the app). `authOptions` in `src/lib/auth.ts`:
`authorize()` is where NextAuth calls into our `verifyCredentials`; the
`jwt` callback copies `id`/`role` onto the token at login (the token is
what's actually encrypted into the session cookie), and the separate
`session` callback copies those same fields onto `session.user` on every
session read — two callbacks because NextAuth keeps the JWT and the
session object as separate data structures, and `session` never sees the
original user object directly. The `[...nextauth]` catch-all route folder
handles every NextAuth sub-path (`/signin`, `/callback/credentials`,
`/session`, etc.) through one exported handler. Full suite: 10/10 passing
across all 4 test files — no detours this task.

---

## Task 6: Login and signup pages

UI-only task, verified manually rather than via unit tests (no pure logic
here beyond what Tasks 3–5 already cover). Signup page (`'use client'`,
required for `useState`/form interactivity) calls our own `/api/signup`
route via `fetch` — client code never touches Prisma or password hashing
directly, that stays server-side. Login page calls `signIn('credentials',
{ redirect: false })` so we can show the error inline ourselves instead
of NextAuth doing a full-page redirect to a generic error page. Wrapped
the app in `<SessionProvider>` (via a small `providers.tsx` client
component) inside `layout.tsx`, since `useSession`/`signIn`/`signOut`
rely on React Context that must wrap the whole app near the root. Minor
version-drift note (not a break, just different from the plan's
assumption): the scaffolded `layout.tsx` used Next.js 16's typed-routes
`LayoutProps<"/">` instead of a plain `{ children: React.ReactNode }`
prop type — didn't need to change it, just wrapped `{children}` as-is.
Manually verified the full signup → login → wrong-password flow in the
browser against the real Supabase DB — all 5 checks passed on the first
try, no detours.

---

## Task 7: Role-based route protection middleware

TDD for `isAuthorizedForPath` — deliberately a *pure* function
(`(path, role) → boolean`, no request/cookies/NextAuth involved), same
separation-of-concerns pattern as `verifyCredentials` being separate from
`authOptions`: decide the rule in something trivially unit-testable, then
have a thin framework-specific wrapper (`src/middleware.ts`) plug it in.
5/5 tests passed first try. The rule itself is deliberately coarse
(public / admin-only / any-logged-in-user) per the spec's stated scope of
role-based, not fine-grained, authorization; `pathname.startsWith('/admin')`
covers every nested admin path without listing each one. Middleware uses
`getToken` to read+verify the JWT straight from request cookies (no full
NextAuth session round-trip needed) and runs `isAuthorizedForPath` before
Next.js does any page/404 resolution — confirmed manually: logged-out
`/quizzes` redirects to `/login` before any 404; a `USER` role is blocked
from `/admin/quizzes`; promoting that user to `ADMIN` in Prisma Studio had
no effect until logging out and back in (the JWT is only re-issued at
login, so a live role change doesn't retroactively apply to an existing
session) — after re-login, `/admin/quizzes` was no longer redirected.
Full suite: 15/15 passing across 5 files.

**Project Foundation plan is now fully complete.** Next up: write and
execute the MCQ Core plan.

---

## Home Placeholder (2026-10-18)

Bounded change (no plan doc): short in-chat design approved, decision
locked in `SPEC.md` "Home & Pages" first (`920e695`), then code
(`dfdecd6`). Visual direction via the frontend-design skill, kept
deliberately basic.

- **Site title** — `metadata` in the root `layout.tsx` is the default
  `<title>`/description for every page that doesn't set its own; App
  Router generates `<head>` from it, so you never hand-write `<title>`.
- **Server page + tiny client island** — `/` is an `async` server
  component calling `getCurrentUser()`, so the right links are in the
  first HTML (no "Log in" flash a client-side `useSession()` would cause).
  Logging out needs a browser click handler, so it lives in a separate
  `'use client'` `SignOutButton` calling `signOut({ callbackUrl: '/' })`
  — same split as `StartQuizButton`/`DeleteQuizButton`. This is the
  app's first logout entry point. Hiding "Manage quizzes" for non-admins
  is UX only; the middleware is still the real guard.
- **`next/font` per page** — `Bricolage_Grotesque` is imported in
  `page.tsx`, not `layout.tsx`, so only Home gets it; fonts are
  downloaded at build time and self-hosted (no runtime Google request).
- **CSS module + custom properties** — `page.module.css` class names are
  hashed per file, so Home styles can't leak into other pages. Color
  tokens are declared once on `.page` and redefined under
  `prefers-color-scheme: dark`, so dark mode is a value swap, not
  duplicated rules. `.link` resets `<button>` defaults (`font: inherit`,
  `border: 0`, `background: none`) so "Log out" matches the `<a>` links.
- **Lint caught `<a>` vs `<Link>`** — `@next/next/no-html-link-for-pages`
  rejected `<a href="/quizzes">`; switched to `next/link`. `<Link>` does
  client-side navigation; dynamic pages aren't kept in the client router
  cache by default, so session-dependent links still render fresh.
  Another case where `eslint` found what `vitest`/`tsc` didn't.
- **Verification** — `tsc`, `eslint` (changed files) and `vitest`
  (91/91) clean. Logged-out / `USER` / `ADMIN` views checked by `curl`
  with real NextAuth sessions (CSRF token → credentials callback →
  cookie jar); logout click verified in the browser. Discovered
  `quiztest.manual@example.com` is actually `ADMIN`; created throwaway
  `USER` `home.user.1792312378@example.com` / `TestPass123!` for the
  user view.

## Quizzes page visuals + shared tokens (2026-10-19 → 2026-10-31)

Design locked in `SPEC.md` (`b9f16a0`), code in `2ded98f`.

- **Tokens moved up to `:root`** — Home originally declared its colors
  on `.page`. A second page needing the same palette is the signal to
  hoist them into `globals.css` (and the font into `layout.tsx` as
  `--font-sans`), so every CSS module just reads `var(--ink)` etc.
  instead of each page redefining them.
- **Status as an answer bubble** — ○ / ◐ / ● reuses the MCQ metaphor;
  the bubble has `role="img"` + `aria-label` so the status isn't
  colour-only for screen readers.
- **`className` prop on `StartQuizButton`** — lets the server page
  choose primary vs secondary styling without the client component
  knowing about page styles. Added `type="button"` too (a bare
  `<button>` defaults to `type="submit"`).

## Shared site header (2026-10-31)

Bounded change: in-chat design, locked in `SPEC.md` (`5044510`), code
in `7f03983`.

- **Header lives in `layout.tsx`** — the root layout wraps every page,
  so one `<SiteHeader />` there closes most navigation gaps at once
  (see `docs/NAVIGATION.md`). It's an `async` server component calling
  `getCurrentUser()`, same reason as Home: correct links in the first
  HTML, no logged-out flash. `SignOutButton` is reused as the client
  island inside it.
- **Layouts persist across client navigation** — App Router doesn't
  re-render a layout when you `router.push()` between pages under it;
  only the page segment changes. So after `signIn(..., { redirect:
  false })` the header would still say "Log in". `router.refresh()`
  re-requests the server components for the current route (layout
  included) without a full reload or losing client state. Logout
  didn't need this: `signOut({ callbackUrl })` does a full page load.
- **Removing duplicates** — once the header has Log out / Admin /
  Sign up, the same links on Home and the wordmark on `/quizzes` were
  redundant; Home keeps only its single primary call to action.
- **Verification** — `tsc`, `eslint`, `vitest` (91/91) clean. Header
  per role checked via `curl` with real sessions (logged out, `USER`,
  `ADMIN`; `USER` still gets `307` on `/admin/quizzes`). Then headless
  Chromium (Python Playwright) filled the real login form and confirmed
  the header switched to "Quizzes Admin Log out" *without* a reload —
  i.e. `router.refresh()` works — and back to "Log in Sign up" after
  clicking Log out, in light and dark mode; no horizontal overflow at
  360px width.

## Post-login return to the requested page (2026-10-31)

Design in `SPEC.md` (`4536cbc`), code in `be5d37a`.

- **Carry the destination in the URL** — the middleware already knows
  the blocked path, so it appends `?callbackUrl=<path+query>` to the
  `/login` redirect. URL state survives the round trip without cookies
  or storage.
- **Read it in the event handler** — per Next 16's docs, reading
  `new URLSearchParams(window.location.search)` inside a callback avoids
  `useSearchParams()`, which would need a `<Suspense>` boundary for a
  prerendered client page. The value is only needed at submit time.
- **Open-redirect guard (TDD)** — anyone can craft
  `/login?callbackUrl=https://evil.example`, so the value is untrusted
  input. `safeCallbackUrl()` allows only paths starting with `/`, and
  rejects `//host` and `/\host` (browsers treat both as another host).
  Tests written first (failed on missing module), then the function;
  94/94 passing.
- **Verification** — `curl` showed the `307` to
  `/login?callbackUrl=%2Fquizzes%2F…%3Fx%3D1`. Headless Chromium logged
  in from a blocked leaderboard URL and landed back on it; `https://`
  and `//` callbacks and a bare `/login` all landed on `/`.

## QuizTakeForm: timer bug + `set-state-in-effect` lint (2026-10-31)

Design in `SPEC.md` (`4bc53b5`), code in `1e51cf2`.

- **The hidden timer bug** — `submit` was a `useMemo` depending on
  `answers`, and the countdown effect depended on `submit`. Each answer
  click → new `submit` → effect cleanup cleared the pending 1s timeout
  → a fresh 1s wait. Fast clickers got a slower clock. Lint only
  pointed at the symptom (`submit()` setting state inside the effect).
- **Deadline, not ticks** — store `deadline = Date.now() + remaining`
  once (lazy `useState`), and let an interval *derive* `secondsLeft`
  from the clock. Counting ticks drifts and can be paused; a deadline
  can't. Setting state inside an interval *callback* is fine — the lint
  rule targets synchronous setState in the effect body.
- **`useEffectEvent` (React 19.2)** — lets the interval call the
  *latest* `submit` without listing it as a dependency, so the interval
  is created once and never restarted.
- **Effect-free `localStorage` cache** — the old pair of effects ran in
  the same commit: "load" only *scheduled* `setAnswers(cached)`, then
  "save" immediately wrote `{}` over the cache. Now answers are read in
  a lazy `useState` initializer and written in the click handler — the
  event that caused the change.
- **Hydration gate** — a lazy initializer reading `localStorage` would
  give the server (no storage) different HTML than the client.
  `useSyncExternalStore(subscribe, () => true, () => false)` returns
  `false` during SSR/hydration and `true` after, with no effect, so a
  "Loading…" shell renders first and the real form mounts client-only.
- **Verification** — `eslint` 0 errors on the file (was 2), `tsc`,
  `vitest` 94/94. Headless Chromium with Playwright's fake clock
  (`page.clock`): 20 clicks across 10 simulated seconds → exactly
  300s → 290s; reload kept all 11 checked answers; fast-forwarding past
  5 minutes auto-submitted and landed on the result page; no console
  errors or hydration warnings.

## Test mocks: `as any` → `as never` (2026-10-31)

- Mocks like `mockResolvedValue({ id: 'quiz-1' } as any)` return a
  partial Prisma row. `Partial<Quiz>` doesn't fit — the mock expects the
  full return type (often with joined relations). `as never` is the
  narrow escape hatch: `never` is assignable to every type, so it
  compiles, but unlike `any` it can't leak loose typing into the rest
  of the test (you can't call methods on it or pass it around untyped).
- Where a real type was easy, used it instead: the `$transaction` mock
  is typed via `typeof prismaMock`, and quiz-JSON "missing field" inputs
  are `Record<string, unknown>` (matches `validateQuizJson(input:
  unknown)`), so `delete` is allowed without a cast.
- Result: `eslint .` clean repo-wide; `tsc` and `vitest` 94/94.

## GitHub remote: `origin` → alok2say/QuizApp (2026-10-31)

- **Remote = a named URL.** `git remote add origin <url>` only saves
  the URL under the name `origin`; nothing is sent. Running `push`
  before `remote add` fails with "'origin' does not appear to be a git
  repository", because the name doesn't exist yet.
- **Create the GitHub repo empty.** With no README, license or
  .gitignore on GitHub, the first push needs no merge.
- **`git push -u origin main`** uploads `main` and sets it to track
  `origin/main` (`-u`), so later a plain `git push` or `git pull` works.
- **403 "denied to alranjan_expedia"** means GitHub was reached but git
  signed in as the wrong account. `gh auth login` (as alok2say) plus
  `gh auth setup-git` make git use gh's login, and gh sends the
  *active* account for every github.com repo. Use `gh auth switch` to go
  between personal and Expedia work.
- **Pre-push check:** `git check-ignore .env .env.local` confirmed no
  secrets were pushed.
- Verified: `git status -sb` shows `## main...origin/main`.

## Per-repo GitHub identity: no more `gh auth switch` (2026-10-31)

- **Commit email ≠ login.** `user.email` only labels commits, and
  GitHub links a commit to whichever account owns that email.
  `git config --local user.email 2642816+alok2say@users.noreply.github.com`
  overrides the global Expedia email for this repo only. The noreply
  format `<id>+<login>@users.noreply.github.com` always links to the
  account and hides your real email. Commits already pushed keep the old
  email.
- **Credential helpers stack:** git reads system, then global, then
  local config, and an empty value (`""`) clears the list so far. So in
  `.git/config`:
  1. `credential.https://github.com.helper ""` drops the global
     `gh auth git-credential`, which sends the *active* account.
  2. `--add` a helper that answers only `get` with
     `username=alok2say` and `gh auth token --user alok2say`. Without
     `--add`, git would replace the empty value instead of adding after it.
- **Check without pushing:** `git credential fill` showed
  `username=alok2say`, and `git push --dry-run` with `alranjan_expedia`
  active gave no 403.
- Caveat: this relies on alok2say staying logged in to `gh`.

## Take, result, leaderboard visuals (2026-10-31)

Design in `SPEC.md` (`076ce04`), queries `964bb09` + `16c7aa0`, pages
`c8675a7`. Visual direction via the frontend-design skill: one paper
exam — filled in, marked, posted on the board.

- **Restyle real inputs, don't replace them** — each option is still a
  native radio/checkbox inside a `<label>`, made invisible (not
  `display: none`, which would drop it from keyboard focus) and
  followed by a `.mark` span. `input:checked + .mark` and
  `input:focus-visible + .mark` style the mark from the input's state,
  so keyboard, screen readers, and form semantics keep working with no
  extra JS.
- **Never colour alone** — right/wrong is also a shape (✓, ✗, ring),
  with screen-reader text ("your answer, correct answer") in an
  `srOnly` span, since the glyphs are `aria-hidden`.
- **Shared CSS modules** — `answerSheet.module.css` (marks, question
  rows) and `controls.module.css` (buttons) are imported by several
  pages; `/quizzes` dropped its own copy of the button styles. CSS
  modules compose by importing the same module in each component.
- **Data before pixels** — designing the result page exposed three
  data gaps, each fixed test-first in the query rather than worked
  around in the UI: `retakePolicy`/`quizId` (to offer Retake),
  question `type` (round vs square marks), and sorting by `order`
  (otherwise "question 2" on the result page might be question 1 on
  the take page — same mocked-`orderBy` lesson as Admin Authoring).
- **`overflow-x: hidden` breaks sticky** — the timer bar's
  `position: sticky` did nothing. Cause: `html, body { overflow-x:
  hidden }` from the scaffold turns them into scroll containers, and a
  sticky element sticks to its nearest scroll container. `overflow-x:
  clip` hides overflow without creating one. Only found by scrolling a
  screenshot — no test or lint would catch it.
- **Verification** — `vitest` 96/96, `tsc`, `eslint .` clean.
  Playwright screenshots: take (answered + focus ring, sub-60s red
  timer via fake clock, scrolled sticky bar), result (light/dark,
  mobile), leaderboard (own row, other user's "not taken yet" view,
  mobile); no horizontal overflow at 360px; no console errors.

## Login, signup, admin visuals (2026-10-31)

Design in `SPEC.md` (`136f76c`), code in `6307535` + `a162757`.

- **Server page + client form** — `/login` and `/signup` were whole
  `'use client'` pages. To render links and a notice from the URL
  (`callbackUrl`, `created=1`) without `useSearchParams` + `<Suspense>`,
  each `page.tsx` is now a server component that awaits `searchParams`,
  sanitizes `callbackUrl`, and passes plain props to `LoginForm` /
  `SignupForm`. Same split as the rest of the app.
- **`readErrorBody` (TDD)** — `res.json()` throws on an empty or HTML
  body, which is exactly what an unhandled server error returns. One
  helper returns the parsed body or `null`, and each caller supplies a
  status-based fallback message. Tested with real `Response` objects.
- **Errors that tell you what to do** — validation errors are things
  the admin can fix, so they get "Fix these before saving:"; a server
  failure isn't, so it's a separate message that says the edits are
  safe.
- **Write-in fields** — inputs have only a bottom border (like an exam
  sheet's name line); `border-radius: 0` and `background: none` stop
  browser defaults from rounding/filling them, and focus switches the
  line to `--answer` instead of an outline.
- **Test-tool artifact, not a bug** — a hydration warning showed up
  only in runs that took screenshots: Playwright injects
  `caret-color: transparent` into inputs to hide the cursor, and here
  it landed before React hydrated. The same pages loaded without
  screenshots had no warning.
- **Commit slip** — a staged `git mv` (controls module) rode along in
  the helper commit while its import updates landed in the next one,
  so `6307535` alone doesn't build. Lesson: `git status` before every
  commit, or commit with explicit paths only after checking nothing
  else is staged.
- **Verification** — `vitest` 101/101, `tsc`, `eslint .` clean; full
  signup → login → original page flow in Chromium (created
  `design.check.1793436504@example.com` / `TestPass123!` in the dev DB).

## Active link in the header (2026-10-31)

- **Why a client component** — the header is a server component, but
  the layout doesn't re-render on client navigation, so it can't know
  the current URL after a `<Link>` click. `usePathname()` in a tiny
  `'use client'` `NavLink` re-renders on every navigation; the server
  header just renders `NavLink`s.
- **`aria-current="page"`** — the accessible way to mark the current
  link; screen readers announce it, and the CSS styles off the same
  attribute (`.link[aria-current='page']`) so visuals and semantics
  can't drift apart.
- **Prefix matching (TDD)** — `isActivePath` matches the exact path or
  `href + '/'…`, so `/quizzes/x/take/y` lights "Quizzes" but a sibling
  like `/quizzes-archive` wouldn't.
- **Verification** — `vitest` 103/103, `tsc`, `eslint .`; Chromium
  checked the active link on `/`, login, signup, `/quizzes` (via
  client-side click), leaderboard, admin list (client click) and new.

## PDF library (2026-10-31)

Brainstormed → `SPEC.md` "PDF Library" (`6ff238b`) → plan
`docs/superpowers/plans/2026-10-31-pdf-library.md` (`0bc1782`) → 3 tasks
on branch `feature/pdf-library`.

- **Catalog as a seam (TDD)** — pages only call `getDocuments()` /
  `getDocument(slug)`. Today they read a typed array; when PDFs come
  from a server, only those two functions change. Tests also check that
  every catalog file exists on disk, so a typo fails `vitest` instead
  of showing a blank viewer.
- **`ssr: false` lives in a client file** — the viewer uses WebAssembly
  and browser APIs, so it must never render on the server. Next 16 only
  allows `dynamic(..., { ssr: false })` inside a `'use client'` module,
  so `PdfViewerLoader.tsx` exists just to hold it; the page stays a
  server component.
- **Self-hosted wasm via `postinstall`** — the library fetches
  `pdfium.wasm` (7.7 MB) from jsdelivr by default. A tiny script copies
  it from `node_modules` into `public/pdfium/` on every `npm install`
  (git-ignored, so it always matches the installed version).
- **Root-relative URLs don't work in `blob:` workers** — with
  `wasmUrl: '/pdfium/pdfium.wasm'` the viewer hung on "Loading
  document…" and no wasm request ever appeared. The engine's workers are
  created from `blob:` URLs, which have no path to resolve `/...`
  against. Building an absolute URL from `location.origin` fixed it.
  Found by tracing worker and request events in Playwright, not by
  guessing.
- **Percentage height needs a definite parent** — `height: 100%` on the
  viewer collapsed to ~20px because its frame only had `flex: 1` +
  `min-height`, which isn't a definite height. `position: relative` on
  the frame + `position: absolute; inset: 0` on the viewer gives it one.
- **`key={doc.slug}`** — re-mounts the viewer when moving between
  documents, so it never keeps showing the previous PDF.
- **Registry detour** — `npm install` hit `E401` from the Artifactory
  registry in `~/.npmrc` (expired credentials); the user chose to
  install these two packages from the public npm registry. npm wrote
  `^2.1.0`, pinned back to exact `2.1.0`.
- **Verification** — `vitest` 108/108, `tsc`, `eslint .`; Chromium:
  render, search, zoom, paging, client-nav switching, 404s, no CDN
  requests, dark, 360px.
- **Final review caught two things the browser checks didn't** — (1) if
  `postinstall` is skipped the wasm 404s and the worker compiles the
  404 page, so the viewer just spins forever; `predev`/`prebuild` now
  copy it too and a test guards it. (2) Every document opened leaked
  its PDFium worker: the wrapper's cleanup only clears `innerHTML`.
  Measured by counting live workers in Playwright, and **on a
  production build** — dev's StrictMode double-mounts effects and
  doubled the numbers. Destroying the registry + engine on unmount
  frees the big worker; 2 small encoder workers per open remain because
  the library doesn't expose them (logged as a known limitation).

## Switching to the `@alok2say/pdf-reader` package (2026-10-31)

- **First real consumer finds the real bug** — the package's own tests
  passed, but under Next the reader hit its 30 s timeout. Tracing showed
  Turbopack had correctly emitted the wasm
  (`/_next/static/media/pdfium.<hash>.wasm`) but rewrote
  `new URL('./pdfium.wasm', import.meta.url).href` into a *root-relative*
  string — and EmbedPDF's `blob:` workers can't resolve those (the same
  lesson as the original viewer). Fixed in the package (always resolve
  against `document.baseURI`), test-first, repacked.
- **The timeout earned its keep** — instead of an endless spinner the
  page showed "This PDF is taking too long to open.", which pointed
  straight at engine startup.
- **Vendored tarball** — `file:vendor/…tgz` works on any fresh clone;
  re-copy and reinstall after each library change (npm records the
  tarball's integrity hash in the lockfile).
- **Less code here** — the wasm copy script, its hooks and test, and the
  direct EmbedPDF dependencies all went away: the bundler handles the
  asset because the package uses the literal `new URL(...)` pattern.
- **Checked dev *and* production** — both PDFs, search (16 results),
  zoom, 404s, dark, 360px, no CDN wasm request, on `next dev` and
  `next start`.

## Installing `@alok2say/pdf-reader` from GitHub Packages (2026-10-31)

- **Scoped registry in `.npmrc`** — only `@alok2say/*` goes to
  `npm.pkg.github.com`; everything else still uses the normal registry.
  The auth line is `//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}`,
  so the file is safe to commit: the token lives in an environment
  variable.
- **Testing auth honestly** — the first "install without a token"
  succeeded, but only because npm served the tarball from its local
  cache (same integrity hash as the vendored copy). Re-tested with an
  empty cache: no token → `E401`, token → 3.8 MB tarball. Day-to-day
  commands (`npm run dev`) don't need the token.
- **Versions are immutable** — GitHub Packages won't accept 0.1.0 again;
  every library change now means a version bump and `npm publish`.
- **`vendor/` removed** — the lockfile now records the GitHub Packages
  URL and integrity instead of a `file:` path.

## Design system structure (2026-11-01)

- **What:** split the app into routes (`src/app`, data and auth only),
  Views (`src/features/<area>`), shared components (`src/ui`) and
  tokens (`src/styles/tokens.css`).
- **Why:** before this, 12 CSS modules each had their own copy of the
  same title, page, link and input styles, so a redesign meant editing
  about 25 files. Now colors, spacing and type are changed in
  `tokens.css`, the look of buttons and fields in one `ui/` file each,
  and pages don't carry styling of their own.
- **Semantic color names** (`--color-accent`, not `--answer`): a token
  is named for its job, not today's use, so a new design can reuse it
  without the name lying.
- **`--space-unit`:** every spacing step is `calc(unit * N)`, so one
  value retunes the whole app's density.
- **Guardrails, not good intentions:**
  - a test fails on any raw color or size outside `tokens.css`;
  - an exception list ("ratchet") shrank as each page moved, and a
    second test failed if a file on that list was already clean, so the
    list couldn't go stale;
  - ESLint blocks CSS imports in routes.
- **Screenshot proof:** `scripts/visual-snapshots.py` captured 60
  screenshots before the work and compared after every task.
  - Pixel-identical except two planned sub-pixel-ish shifts: the Home
    section headings' line-height, and the quiz bubble's 0.05rem.
  - A dry run with only two token edits (teal accent,
    `--space-unit: 0.3rem`) changed all 60 screenshots, which proves the
    tokens reach everything.
- **Gotchas met:**
  - `usePathname()` is `null` outside the App Router (in tests), so
    `isActivePath` now accepts null.
  - The leaderboard's old `.board td` padding silently beat
    `.score, .time` padding-left. Specificity has to be copied
    faithfully, or a "pure refactor" shifts pixels.
  - While a take page's time has run out, opening it auto-submits.
    The snapshot script aborts non-GET API calls so capturing never
    writes to the database.

## Token budget: deny rules + CLAUDE.md as a map (2026-11-01)

- **Goal:** the LLM should pull only the code a task needs, not hold
  the whole codebase in context. Source (`src/`, `prisma/`) is only
  about 210 KB, roughly 50k tokens. The real waste was elsewhere:
  `.snapshots/` (33 MB), `public/pdfs/` (5.3 MB), `package-lock.json`
  (358 KB).
- **`.claude/settings.json` deny rules:** `Read(./path/**)` entries block
  Claude's Read and search tools from those paths. Covered: secrets
  (`.env`, `.env.local`), PDFs, snapshots, the lockfile, build output.
  Claude Code has no `.claudeignore`, so deny rules are how you block
  files.
  - Caveat: deny rules don't stop a shell `cat`. They prevent
    accidental reads; they aren't a security boundary.
  - Verified right away: a Read of `package-lock.json` came back "denied
    by your permission settings".
- **`CLAUDE.md` = map, not content:** it loads into *every* session, so
  it stays short (43 lines, about 600 tokens): stack, commands, the
  layered code map, conventions that can't be worked out from the code.
  - The big docs (`SPEC.md`, `CONTEXT.md`, this log, about 106 KB
    together) are listed as plain paths, not `@`-imports. `@` would load
    them every session; a plain path means Claude reads one only when a
    task needs it.
  - `@AGENTS.md` stays the first line, since `next dev` regenerates that
    file.
- Next: Serena onboarding for symbol-level reads (`.serena/` is already
  configured); the understand-anything knowledge graph stays optional.

## Serena onboarding: symbol-level reads + project memories (2026-11-01)

- **What Serena is:** an open-source (MIT, `oraios/serena`) MCP server
  that runs locally and drives the TypeScript language server. It gives
  the LLM IDE-style tools:
  - `get_symbols_overview` lists the symbols in a file;
  - `find_symbol` with `include_body` returns just one function;
  - `find_referencing_symbols` finds real callers, not grep noise;
  - `replace_symbol_body` edits a function by name.

  Reading one 20-line function instead of a 300-line file is the token
  saving.
- **Why it beat the alternatives:** for about 50k tokens of source,
  built-in Grep/Read plus Serena gives most of the win, with nothing
  extra to build.
  - A knowledge graph (understand-anything) has a big up-front token
    cost.
  - Vector search sends code to an external embedding service.
  - Repomix packs the whole repo into one file, which is the opposite
    of saving tokens.
- **Onboarding** wrote five dense notes to `.serena/memories/`:
  - `core`: the entry point, linking to the other four with `mem:`
    references;
  - `tech_stack`, `suggested_commands`, `conventions`, `task_completion`.

  Later sessions read these notes instead of rediscovering the project.
  The style rule is to save only stable, non-obvious facts, no task
  notes.
- **Gathered via Serena itself:** single symbols (`StartAttemptResult`,
  the start route's `POST`, `readErrorBody`) plus config files, with no
  whole source files read.
- **Stays local:** `.serena/` is gitignored, so the memories aren't
  pushed. `serena memories check` (validates references) isn't on PATH,
  so the `mem:` links were checked by hand.

## Take quiz: one question per page (2026-11-01)

- **What:** the take page shows one question at a time, with Previous
  and Next, a strip of numbered bubbles (answered / current, click to
  jump), "Question N of M" and the timer in a sticky bar, and a
  sticky footer holding the buttons.
- **Why the strip:** it does three jobs in one row: progress,
  "where am I", and jumping back to a skipped question. That's why
  no separate review screen was needed.
- **Accessibility details:**
  - Each bubble is a real `<button>` with an `aria-label` that says
    whether it's answered, so this never depends on color alone.
  - The current bubble gets `aria-current="step"`.
  - After Next or Previous, focus moves to the new question's
    `<legend>` (`tabIndex={-1}`), so a screen reader reads the new
    question instead of staying silent.
  - The legend has to stay the first child of its `<fieldset>`, or it
    no longer names the group. That's why the big question number
    sits outside the fieldset.
- **Reload safety:** the current question number is cached next to
  the answers. `parseCachedIndex` clamps it, so a stale or tampered
  value can't point past the end of the quiz.
- **The only design-system change** is one feature CSS file. The rest
  reuses tokens and `@/ui` `Button`, which is the point of last
  session's restructure.

## Moving the app onto shadcn (2026-11-01)

- **What:** every screen is now built from shadcn components on
  Tailwind CSS v4.
  - The theme is shadcn's CSS variables in `globals.css`.
  - The look is shadcn's standard one: neutral palette, Geist font.
  - The CSS modules, `tokens.css` and most of the old `src/ui` are gone.
- **Why:** you wanted a standard, consistent look built from shared
  components, rather than a hand-made one. shadcn copies each
  component's source into `src/components/ui`, so it's our code to
  restyle, not a locked library.
- **Tailwind first:** `shadcn init` refuses to run without Tailwind,
  which was the first `npx shadcn init` failure. Tailwind v4 needs only
  `@tailwindcss/postcss` in `postcss.config.mjs` and
  `@import "tailwindcss"`; there is no `tailwind.config` file.
- **Base UI, not Radix:** the current default preset (`base-nova`) is
  built on Base UI. Most online shadcn examples use Radix props
  (`asChild`, `onCheckedChange` with Radix types). Here it's `render`,
  `value` / `onValueChange` and `checked` / `onCheckedChange`, so read
  each generated file first.
- **Dark mode by device:** `init` sets dark mode up as a `.dark` class.
  Replacing it with `@custom-variant dark (@media (prefers-color-scheme: dark))`
  kept the app's no-toggle behaviour.
- **Same ratchet as last time:** a test listed the CSS modules not yet
  migrated, and each task deleted its own. The final guards allow
  exactly one stylesheet, `globals.css`, no color literals elsewhere,
  and no one-off Tailwind values like `p-[13px]`.
- **Behaviour checked in the browser, not just looks:**
  - Base UI RadioGroup and Checkbox kept saving picks (reload test).
  - Cancel in an AlertDialog sends nothing; confirm sends exactly one
    DELETE.
  - Upload asks before replacing the editor content.
  - Every error still has an alert role.

## Home page from the design mock (2026-11-28)

The Endocrinology PG design became the real Home page: hero, four
section cards, KOL / MICRO Connect panels, staggered offering pills and
a quote block. The header widened to match and the brand blue became
`--primary` for the whole site.

- **Artwork as components, not pasted images:** everything that's just
  shape or type is drawn in code in `src/ui/illustrations/`:
  `Hexagon`, `HexagonFrame`, `IconBadge` and `QuoteMark`. Any page can
  reuse them. They scale cleanly, take their colors from theme tokens,
  so they switch for dark mode, and need no files.
- **One registry for real artwork:** the three illustrations we don't
  have yet (anatomy figure, KOL and MICRO scenes) are named in
  `registry.ts`. `<Illustration name="anatomy" />` shows a labelled
  placeholder while `src` is `null`. Adding the art means dropping a
  file in `public/home/` and setting one `src` line; every page using
  that name updates. The placeholder keeps the layout final before the
  art exists.
- **The guards shaped the code:** the hexagon's `clip-path` would have
  been a one-off Tailwind value, so it's a named `@utility clip-hexagon`
  in `globals.css`. The brand colors are tokens (`--brand`, `--teal`,
  `--indigo`, `--sky`, two panel tints), never hex in a component.
- **A separate display font:** Prata is `--font-display`, not
  `--font-heading`, because shadcn's `CardTitle` uses `font-heading`.
  Changing that would have turned every card title in the app serif.
- **Copy fixed, not copied:** the mock's text came from other products
  ("CardioNXT", "cardiology", "nephrology"), and Contact Us repeated
  the Book Club text. The testimonials heading was over feature cards,
  so it became "What you'll find here".
- **Real artwork, follow-up:** the supplied Figma SVGs turned out to
  be 118px frames each wrapping a 2000px PNG, 0.7 to 1.6 MB apiece.
  Shipping those would mean downloading megabytes for an 80px icon,
  because `next/image` passes SVGs through untouched. Rendering them
  to PNG (3x for icons, 2x for the hero) and letting `next/image`
  generate WebP at the displayed size fixed that. Adding them only
  took `src` lines in `registry.ts`; `HomeView` changed only where a
  card switched from a code icon to a named illustration. The hero
  art already includes its hexagons, so it replaced `HexagonFrame`
  on this page. The component stays in `@/ui` for other pages.
- **Decorative images get empty alt:** a card icon next to the title
  "Quiz" would make a screen reader say "open book with a question
  mark, Quiz". `<Illustration decorative>` renders `alt=""` (a
  placeholder gets `aria-hidden`), so it's skipped.
- **The last two scenes proved the registry:** KOL / MICRO Connect
  were two `src` lines and no layout change, since the placeholders
  had held their space. Their exports had transparent margins (the
  MICRO art used only the middle 75% of its height), so each PNG is
  trimmed to its alpha bounding box. Otherwise the art would look
  small and off-centre in its slot. These scenes keep real alt text:
  unlike the card icons, the panel text doesn't describe them.

## Access-code sign-up (2026-11-29)

A second sign-up path for people issued a code + password, email-or-code
login, and `/admin/codes` to manage the list.

- **Check, then claim:** step 1 only asks "is this pair valid and
  unused?". Step 2 sends the code again, and the server re-checks it
  before creating anything. The browser's step 1 is a convenience, not
  a guarantee. The guarantee is the claim: `updateMany` with
  `where: { id, claimedByUserId: null }` matches only an unclaimed
  row. If it matches 0 rows, someone else won, and throwing inside
  `$transaction` rolls back the user we just created. The unique
  `claimedByUserId` column is the database's own second lock.
- **Two rate-limit keys:** per code (10) stops guessing one code's
  password. Per IP (50, looser) stops sweeping many codes, without
  locking out a classroom that shares one Wi-Fi. A failure counts
  against the code even if the code doesn't exist, so the limiter
  can't be used to discover real codes.
- **Limiter in Postgres:** on serverless hosting each request may land
  on a different instance, and an in-memory counter would reset every
  time.
- **Same error for unknown code and wrong password**, so the check
  endpoint isn't a free way to probe the list. "Already used" is only
  shown once the right password has proven the caller holds the code.
- **Login decides by `@`:** codes can't contain `@` (enforced on add
  and import), so one field can take both without a toggle.
- **A stale dev server:** after `prisma generate`, the running dev
  server still held the old client in `globalThis` (the usual Next.js
  hot-reload guard), so the new models were `undefined`. A restart
  fixed it. Production always builds a fresh client.
- **React events after `await`:** `e.currentTarget` is `null` once a
  handler has awaited, so resetting the upload form did nothing. The
  fix: keep `const form = e.currentTarget` before the first `await`.
- **Accepted risk, written down:** releasing a code keeps its password.
  That's safe only because codes are never re-issued to someone else.
  The design doc says what to do if that changes.

## Sign-up mode per deployment + auto-login (2026-12-04)

- **A setting, not a code change:** some deployments are code-only, others
  open. `SIGNUP_MODE` in `.env` decides, so the same build serves both.
- **Fails closed:** only the exact word `open` opens sign-up. A typo or a
  forgotten variable keeps the site code-only, which is the safer mistake.
- **Server-only:** no `NEXT_PUBLIC_` prefix. Public vars are baked into the
  browser bundle at build time; this one is read per request on the server
  and passed down as props, so routes stay in charge and views stay plain.
- **Hiding a link isn't closing a door:** the API itself returns 403 in
  code mode, because anyone can `POST /api/signup` without the page.
- **Auto-login reuses login:** the code form already holds the code and
  password, so it calls the same `signIn('credentials')` as the login page.
  Same checks, same rate limit, no second way to mint a session. If that
  call fails, the user still lands on the login page with their account
  already created.

## Profile page + Contact us (2026-12-05)

- **A password can't be shown, only replaced:** we store a bcrypt hash, a
  one-way scramble. So the profile shows `••••••••` and a Change button.
- **Changing it asks for the current one:** someone at an unlocked computer
  holds a live session, but not the password. Asking for it stops them taking
  the account over. The check runs on the server; the form only collects it.
- **One password, two logins:** a claimed access code logs in with the
  account's password, so changing it changes the code login too. The form
  says so rather than surprising the user.
- **Blank means clear:** the form sends every field; a blank one is stored
  as `null`. Treating blank as "unchanged" would make a field impossible to
  remove.
- **Email is not editable, on the server too:** the details schema doesn't
  include it, so a crafted request can't change it either.
- **History is computed, not stored:** one row per quiz is built from the
  attempts table (latest status, best submitted score, last start), so it
  can't drift out of step with the quizzes themselves.
- **Header shows who you are:** the email comes from the session (NextAuth
  puts it in the JWT at login), so the header costs no extra database read.

## Analytics framework, steps 1–5 (2026-12-05)

- **A package, not app code:** `packages/analytics` is an npm workspace with
  its own `package.json` and tests; a test and a lint rule stop it importing
  from the app, so it can be copied into any other app.
- **Typed events:** `defineEvents` is the list of everything an app may
  record. TypeScript catches a misspelt event; zod checks details at runtime
  and strips any extra field (so an email passed by mistake is never stored).
- **Never break the app:** every destination call has a retry and a 2 s
  limit, and failures go to `onError`. In development a malformed event
  throws so it gets noticed; in production it is dropped and reported.
- **Two recording models:** server events right after the response
  (`after()`), browser events store-and-forward (tabs close, phones go
  offline). Each event gets its id when it happens, so a resend is stored
  once (`on conflict (id) do nothing`).
- **Own schema:** `analytics.*` is outside Prisma's `public` schema, so
  Prisma never sees drift, and Supabase's auto API doesn't expose it.
- **Trust the server:** the browser endpoint only accepts events marked
  `browserEvent`, and the user id always comes from the session. A forged
  `quiz_submitted` from the browser is dropped (checked live).

## Analytics, steps 6–7: reading one user (2026-12-06)

- **Keyset paging:** "Load older" carries the time and id of the last row
  shown, not a page number, so new events arriving while an admin reads
  can't shift rows between pages. A tampered cursor is refused and the page
  goes back to the first page.
- **Shared computers:** a visitor cookie belongs to a browser, not a person.
  Visits from before sign-up count only if nobody was logged in and they
  came before the browser was linked to this user, and they are labelled
  "before sign-up (same browser)" so an admin reads them as likely, not certain.
- **Filters in the address:** plain GET forms, so a filtered view is a link
  an admin can bookmark or share, and the page needs no client script.
- **One time zone:** users and admins are in India, so dates are shown in
  IST everywhere and "active days" are counted in IST.

## PDF reading analytics (2026-12-06)

- **No viewer change needed:** `@alok2say/pdf-reader` already reports load,
  page change and error, so the app just listens (`TrackedPdfReader`).
- **Milestones plus a summary:** a phone can kill a tab before the summary
  is sent, so 25/50/75/100 % are sent as they are reached; the admin view
  takes the furthest page from either.
- **Sessions end when the tab is hidden:** on phones that is often the
  last moment the page can send anything. Coming back starts a new session
  and reading time is per session, so totals add up without double counting.
- **Logic out of React:** `readingSession` and `readingTracker` are plain
  modules tested in Node; the component only wires callbacks and listeners.
- **Refuse what can't be real:** slugs must be library documents, percent
  0–100, reading time at most 2 h, so a forged request can't fill the table
  with nonsense.

## LAN dev access and the randomUUID crash (2026-12-06)

- **`allowedDevOrigins`:** Next 16 blocks dev-only requests (hot reload,
  client chunks) from origins other than localhost, so the LAN IP is listed
  in `next.config.ts`.
- **Secure-context APIs:** `crypto.randomUUID()` exists only on https or
  localhost pages. A phone at `http://192.168.x.x` has none, and the
  analytics tracker crashed. `newUuid` now falls back to
  `crypto.getRandomValues()`, which works everywhere, and sets the v4
  version/variant bits so ids look the same either way.

## Performance benchmark script (2026-12-06)

- **Measure before optimizing:** `scripts/perf-benchmark.py` records a
  baseline so each performance change can be shown to help, not assumed.
- **Two kinds of speed:** a full page load (TTFB, FCP, LCP, JS size) and
  clicking an in-app link (time until the URL and UI change, time until the
  page stops changing). The click numbers are what `loading.tsx` and
  Suspense improve; full loads mostly don't show them.
- **Medians, warm-up discarded:** single runs vary a lot, so each
  measurement runs 7 times after one throwaway run and the p50 is compared.
  Under 10% difference is treated as noise.
- **Production build only:** `next dev` compiles pages on first visit, so
  the script warns when it detects the dev server.
- **Reuse, don't copy:** it loads `visual-snapshots.py` for the page list,
  logins and the guard that blocks writes to the API.

## Loading screens and parallel admin queries (2026-12-06)

- **Why clicks felt stuck:** the root layout reads the session, so every
  page is built per request. With no `loading.tsx`, a click left the old
  page frozen until the new one was completely rendered, and Next had
  nothing to prefetch for those pages.
- **`loading.tsx` per route:** Next wraps the page in a Suspense boundary
  and prefetches the boundary's skeleton while the link is on screen.
  A click now shows the skeleton in a few milliseconds (measured with the
  server held for 2 s); the content replaces it when it arrives.
- **One `PageSkeleton`, four shapes:** list, grid, table and reader, at
  the same widths as the real pages, so the swap doesn't jump. Screen
  readers hear "Loading…" once; the shapes are `aria-hidden`.
- **Admin home in parallel:** the counts no longer wait for the database
  ping (they're thrown away if it fails), the analytics side doesn't wait
  for the database side, and platform stats run alongside both weeks.
  The analytics queries still wait for the analytics health check, so an
  unreadable store isn't queried.
- **Activity page in parallel:** the user lookup and every analytics read
  start together; the 404 and bad-cursor checks still come first in the
  result. `rest.catch(() => {})` keeps a failure in the reads started
  early from becoming an unhandled rejection before they're awaited.
- **Tests hold a promise open:** to prove two things run at once, a test
  leaves one query unresolved and checks the other has already started.

## Pruning loading screens (2026-12-06)

- **Measured, not assumed:** with `loading.tsx` on every route, a click
  changed the screen in ~5 ms instead of 13–426 ms, but the real content
  then landed at ~307 ms on almost every page, even ones that used to
  finish in 13 ms. The same ~300 ms across very different pages points at
  React, not the server: once a Suspense fallback is shown, React holds the
  content back about 300 ms so a skeleton doesn't just flash.
- **Rule of thumb:** a skeleton only pays off on a page slower than about
  300 ms. Locally that is the admin home and user activity; everything else
  is back to no `loading.tsx`.
- **Route group to scope it:** `loading.tsx` covers its folder and
  everything under it, so `src/app/admin/loading.tsx` would have slowed
  every admin page. The admin home moved to `src/app/admin/(home)/`; a
  folder in parentheses doesn't appear in the URL, so it is still `/admin`.
- **Result vs baseline:** home→admin settles in 312 ms instead of 426
  (−27%) and responds in 5 ms; users→activity responds in 7 ms instead of
  340; the fast routes are unchanged.
- **Noise:** a second capture ran slower across the board, pages whose
  code hadn't changed included. Compare the min as well as the p50, and
  capture back to back when a difference matters.

## Caching the admin home numbers for 3 minutes (2026-12-06)

- **Why:** `/admin` ran 22 queries on every load and every click back to
  it. The counts, usage and weekly summary barely change minute to minute;
  only the health checks need to be live ("Checked when this page loaded").
- **A small in-memory cache, not Next's:** `'use cache'` in Next 16 needs
  the app-wide `cacheComponents` setting, which changes how every page
  renders. `unstable_cache` stores results as JSON, which would turn the
  `Date` in the platform stats into a string. `createTtlCache` in
  `src/lib/cache/` keeps the real objects, per server process.
- **Each part has its own cache:** counts, usage and summary each fail on
  their own, as before; a failure is shown as unavailable and isn't kept,
  so the next load retries it. Callers that arrive during a load share it.
- **Time is passed in:** the cache compares against the `now` the caller
  passes, so tests use fixed dates instead of fake timers.
- **Say how old it is:** the admin home reads "Numbers from 2:47 pm,
  refreshed every 3 minutes."
- **Result:** after the first load, a reload makes 3 queries (the health
  checks) instead of 22. Checked on the production build: reloads within
  3 minutes kept the 2:47 pm numbers; after 181 s they were read again.

## Admin home: skeleton only when the numbers aren't cached (2026-12-06)

- **`loading.tsx` can't do this:** Next shows it in the browser the moment
  the link is clicked, before the server has said anything, so it can't
  know whether the numbers are in the server's memory.
- **The page decides instead:** `adminStatsFresh()` (all three caches
  fresh) → render `AdminHomeView` at once. Otherwise `AdminHomeStreamed`:
  a `<Suspense>` with the skeleton as fallback, and the page streamed in
  when `loadAdminOverview()` finishes (`use(promise)` inside).
- **Result:** cache empty, the skeleton shows 25 ms after the click and
  the page at ~620 ms; cached, no skeleton and the page at ~100–200 ms
  (it was ~315 ms with `loading.tsx`, because of the ~300 ms hold).
- **The `(home)` route group went away:** it only existed to scope the
  admin home's `loading.tsx`, so the page is back at `src/app/admin/page.tsx`.
- **The cache lives in the server process's RAM** (`createTtlCache`
  closures, made once when `loadOverview.ts` is first loaded): emptied by
  a restart or rebuild, shared by every admin on that server.

## "Refresh now" on the admin home (2026-12-06)

- **A server action, `refreshAdminStats`:** it forgets the three cached
  parts (`forgetAdminStats`, built on the cache's new `clear()`) and
  redirects to `/admin`, which then reads everything again. Redirecting
  keeps the URL plain, so a browser reload doesn't force another refresh.
- **Actions are public endpoints:** anyone can POST to one, so it checks
  the admin role itself, like the pages do.
- **No `<form>` here:** the button sits in the header's `<p>`, and HTML
  doesn't allow a form inside a paragraph (the browser would split it and
  React would report a hydration error). The button calls the action in a
  `useTransition` and shows "Refreshing…" with a spinning icon.
- **The skeleton doesn't show during a refresh:** the action's response
  brings the finished page, so the spinner is the feedback. Checked on the
  production build: 3:01 pm became 3:02 pm, URL `/admin`, no console errors.

## Skeleton while "Refresh now" runs (2026-12-06)

- **Why the first version showed none:** the action redirected, and the
  redirect's response carries the finished page, so there was no moment
  for a skeleton.
- **Now driven from the browser:** the action only forgets the server's
  cached numbers; the button then calls `router.refresh()` inside a
  `useTransition`. `pending` stays true until the refreshed page has
  arrived, and `AdminRefreshBody` shows `PageSkeleton bodyOnly` under the
  header until then. The title and the "Numbers from" line stay visible.
- **Measured on the production build:** the skeleton appeared 7.5 ms after
  the tap and gave way to fresh numbers at ~670 ms (3:28 pm → 3:29 pm).
- **No browser cache:** Next's `staleTimes.dynamic` would apply to every
  per-request page (quizzes, leaderboard, profile), not just admin, so the
  user chose to keep only the 3-minute server cache.

## Skeletons back on Quizzes and Library (2026-12-06)

- **The user's call:** a tap on Quizzes or Library should change the
  screen at once, even though a skeleton holds the content back ~300 ms
  (see "Pruning loading screens"). Other fast pages stay without one.
- **Scoped with `(list)` route groups:** a `loading.tsx` covers every page
  below its folder, so `quizzes/loading.tsx` would also show list shapes
  while take / result / leaderboard load, and `library/loading.tsx` while
  a PDF opens. Moving the list pages into `quizzes/(list)/` and
  `library/(list)/` keeps the URLs the same (groups in brackets don't
  appear in the URL) and keeps the skeleton on the list only. Same trick
  the admin home used.
- **A `cards` shape for Library:** `PageSkeleton` gained `layout="cards"`,
  four cards in two columns from small screens, matching `LibraryListView`.
  Quizzes uses the existing single-column `list`.
- **Measured on the production build (5 runs, vs `lazy-pdf`):**
  home → quizzes: screen changes in 5 ms (was 89), content at ~307 ms;
  home → library: 6 ms (was 14), content at ~307 ms. Library → document
  is unchanged (~360 ms), so the group kept the skeleton off it.

<!-- Continue appending one entry per step as we go. -->
