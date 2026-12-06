# Session Continuity — Brainstorming Log

Purpose: pick up exactly where we left off in the next session. Update this
file at the end of every session; move approved decisions into `SPEC.md`.

For the step-by-step "what we did and why" during implementation, see
`docs/LEARNING_LOG.md` — kept up to date alongside this file as we execute
each plan (this project's purpose is learning, so the "why" behind each
step is deliberately recorded, not just the "what").

## Process being followed
Using the brainstorming skill, **architectural path** (new project). Flow:
clarifying questions (one at a time) → propose approaches → design sections
→ written spec (`SPEC.md`) → later, writing-plans skill for implementation.
We are still mid-design — no implementation plan yet, no code written.

### Spec Integrity Check (added 2026-08-22, after SPEC.md was found empty)
`SPEC.md` once went silently empty of real content for multiple sessions
— `CONTEXT.md` kept claiming decisions were "written into `SPEC.md`" but
the file only ever held continuity-log text (lost during a
`create-next-app` file-shuffle with no git checkpoint to catch it). To
prevent a repeat:
- After writing a decision into `SPEC.md`, read/diff the file back before
  declaring it saved — don't trust a prior summary.
- Commit `SPEC.md` right after each locked decision, not batched at
  session end, so `git log -- SPEC.md` is a reliable safety net.
- Before any operation that touches the working directory wholesale
  (scaffolding tools, moving files aside), commit first and diff after.
- End of session: confirm `SPEC.md` and `CONTEXT.md` have actually
  diverged in content — near-identical text is a red flag.

## Where we are
Deep-diving the **MCQ Quiz feature** first (the priority), before touching
auth or the books/events content pages. Tech stack for the whole app was
approved (Next.js App Router + Prisma + Postgres on Neon/Supabase +
NextAuth + Vercel — see `SPEC.md` for rationale).

All MCQ *behavior* decisions are locked and written into `SPEC.md`:
question types, scoring, points, timer, retake policy, leaderboard scope/
tiebreak, feedback timing, quiz discovery = flat list.

Also now locked and in `SPEC.md`:
- **Data model**: `User`/`Quiz`/`Question`/`Option`/`Attempt`/
  `AttemptAnswer`, with `isBest` denormalized for cheap leaderboard queries.
- **Submission & scoring flow**: client-side `localStorage` cache of
  answers, single batch submit at the end (manual or timer-triggered),
  server-side all-or-nothing scoring — scoped explicitly to `END_ONLY`
  feedback mode for now. `IMMEDIATE` mode's flow (per-question server
  check calls, to avoid exposing correct answers upfront) is deferred —
  design it when `IMMEDIATE` mode actually gets built.

## MCQ feature: fully speced

Data model, submission & scoring flow, admin authoring flow (JSON editor,
role-gated, full-replace-on-save), auth (NextAuth + Prisma Adapter,
Credentials-only for v1, role-based route protection), and leaderboard
(eligibility-flag-driven query, top-N + own-rank, N configurable toward
"show all" later) are all written into `SPEC.md`. Leaderboard/admin UI
visuals are intentionally rough — explicitly deferred to a later
finalization pass, not an oversight.

## Where we are (updated)
Full site route map is now speced (`SPEC.md` → "Pages & Routes"): Home
(`/`, books/events, **placeholder-only for now**), MCQ page (`/quizzes*`,
fully wired to the already-speced quiz engine), `/login`/`/signup`,
`/admin/quizzes*`. Real Home page content/design is explicitly deferred.

## Implementation has started (moved past pure brainstorming)

Design/spec phase is done for MCQ + route map. We moved into the
writing-plans skill and agreed the implementation should be split into
separate plans, one per subsystem, in this order:
1. **Project Foundation** — PLAN WRITTEN:
   `docs/superpowers/plans/2026-08-16-project-foundation.md`. Covers
   Next.js+TS scaffold, full Prisma schema (all models), NextAuth
   Credentials+JWT auth, signup/login pages, role-based middleware. Not
   yet executed — awaiting the user's choice of subagent-driven vs inline
   execution (per writing-plans skill handoff).
2. MCQ Core (quiz list/take/submit/score) — not yet planned.
3. Admin Authoring (JSON editor CRUD) — not yet planned.
4. Leaderboard (API + page) — not yet planned.
5. Home Placeholder — small, may fold into another plan's scope.

Also decided while planning: TypeScript (not JS) for the whole project;
corrected `SPEC.md`'s Auth section — NextAuth uses Credentials + JWT
session strategy, **not** the Prisma Adapter (adapter has known
limitations with Credentials-only setups).

## Execution mode: user runs it, assistant guides (not subagent/inline)

User chose neither of the writing-plans skill's two default execution
options. Instead: **the user personally runs every command/writes every
file**; the assistant's job is to walk through the plan step-by-step,
explaining the "why" and giving the exact command/code for the *current*
step only, then wait for the user to run it and report back before
continuing. Do not use Bash/Write/Edit to perform plan tasks on the
user's behalf. Full rationale saved in memory (`feedback-hands-on-execution`).

## Current execution position (Project Foundation plan)

Plan file: `docs/superpowers/plans/2026-08-16-project-foundation.md`

**Task 1 is fully COMPLETE** (all 7 steps: scaffold, deps installed,
Vitest configured, smoke test passing, dev server confirmed, committed
in two commits — `211edcd` scaffold, `dca3033` fixing `.serena/` being
accidentally tracked). Full step-by-step rationale for every step is now
recorded in `docs/LEARNING_LOG.md` (started this session per user
request — see [[feedback-learning-log]]).

Note: `create-next-app` refused to run in the directory at first because
`CONTEXT.md`/`SPEC.md` tripped its "must be empty" check — worked around
by moving them out temporarily and back. `CONTEXT.md` got lost in that
shuffle and was restored verbatim from conversation history (no content
lost). Next.js also auto-generated `AGENTS.md` and `CLAUDE.md` in the
project root; this repo's git history predates this session (`50ef82c
Initial commit from Create Next App`) and was preserved, not overwritten,
by `create-next-app`'s `git init` call.

**Task 2 is fully COMPLETE** (commit `b94e7b5`). Hit real Prisma 7
breaking changes along the way — full detail in `docs/LEARNING_LOG.md`:
`datasource.url` moved to a new `prisma.config.ts` file; `PrismaClient`
now requires an explicit driver `adapter` (`@prisma/adapter-pg` + `pg`)
instead of implicitly reading `DATABASE_URL`; and DB connectivity itself
needed Supabase's **Session pooler** (port `5432`), not the direct
connection (IPv6-blocked) or the Transaction pooler (port `6543`, doesn't
support the session-level locks `migrate` needs — hangs, doesn't error).
`.gitignore`'s `.env*` pattern also had to be amended with `!.env.example`
so the safe template file wasn't excluded from git along with the real
`.env`. A real DB password leaked into this chat transcript twice (once
via an env-change notification, once via an unmasked `grep`) and was
rotated afterward — mask credential values in any future debugging output.

**Task 3 is fully COMPLETE** (commit `a104434`) — `hashPassword`/
`verifyPassword` in `src/lib/password.ts`, TDD flow, 3/3 tests passing.

**Task 4 is fully COMPLETE** (commit `a3b7029`) — `POST /api/signup`
route, TDD flow, 3/3 tests passing, no detours.

**Task 5 is fully COMPLETE** (commit `eca296b`) — `verifyCredentials`,
`authOptions`, NextAuth type augmentation, and the `[...nextauth]` route
handler, all matching the plan as written (`next-auth@4.24.15` confirmed
to match the plan's assumptions, unlike Prisma). 10/10 tests passing
across all 4 test files.

**Task 6 is fully COMPLETE** (commit `f536f1a`) — signup/login pages,
`SessionProvider` wired into `layout.tsx`, full signup→login→wrong-
password flow manually verified in the browser against the real
Supabase DB, all 5 checks passed first try.

## PROJECT FOUNDATION PLAN: FULLY COMPLETE (commit `e1b018a`)

All 7 tasks done — scaffold, Prisma schema/DB, password hashing, signup
API, NextAuth Credentials+JWT, login/signup pages, role-based middleware.
15/15 tests passing. All checkboxes in
`docs/superpowers/plans/2026-08-16-project-foundation.md` marked `[x]`.
Full step-by-step "what + why" for every step (including several real
Prisma 7 / Supabase breaking-change detours) is in `docs/LEARNING_LOG.md`.

## MCQ Core plan: WRITTEN, not yet executed

Plan file: `docs/superpowers/plans/2026-08-22-mcq-core.md` (7 tasks:
session helper, scoring logic, start-attempt + API route, submit-attempt/
scoring + API route, quiz list page, take-quiz page with timer +
localStorage cache, result page).

**Important discovery this session:** `SPEC.md` never actually contained
the MCQ design content — it only had the same continuity-log text as
`CONTEXT.md` (confirmed via `git log -- SPEC.md`: untouched since the
very first scaffold commit `211edcd`). The design decisions summarized in
this file were re-confirmed with the user and are now the authoritative
source, captured in the plan's "Global Constraints" section:
- Retake (`SINGLE_ATTEMPT`): blocks a second start, resumes the existing
  unsubmitted attempt or redirects to its result if already submitted.
- Scoring: exact-match only, no partial credit, same rule for
  `SINGLE_SELECT`/`MULTI_SELECT`.
- `isLeaderboardEligible` recomputed on every submit across the user's
  attempts for that quiz (`UNLIMITED_BEST` picks highest score,
  earliest-submitted tiebreak; `UNLIMITED_LATEST` picks most recent).
- `Attempt` row created on start (`submittedAt: null`), updated on submit.
- Timer expiry auto-submits whatever's cached in `localStorage`.
- Quiz list cards show title/description/time limit + the user's past
  attempt status.

**TODO after this plan executes:** copy these decisions into `SPEC.md`
for real (see the plan's "Post-plan spec repair" section) so it's
load-bearing again for Admin Authoring and Leaderboard, which depend on
this data model.

Also caught mid-planning: this repo is Next.js **16** (`AGENTS.md`'s
warning about breaking changes is real) — dynamic route/page `params` are
now `Promise<T>` and must be `await`ed, not the old synchronous object.
Checked `node_modules/next/dist/docs/01-app/01-getting-started/
15-route-handlers.md` and `03-layouts-and-pages.md` to confirm before
finalizing the plan's route handlers and page components.

Continue the same execution mode: guide step-by-step, explain why, log to
`docs/LEARNING_LOG.md`, user runs test-writing edits themselves while
boilerplate/config file creation and command execution can be done
directly when explicitly asked (established pattern — see
[[feedback-hands-on-execution]]).

## MCQ Core plan: execution progress (updated 2026-08-22, later same day)

Tasks 1–3 of 7 are fully complete (code + tests passing + committed,
commit `532494c` — all in one commit this session since CONTEXT.md/plan
files and the code landed together; not a deviation from per-task
commits going forward, just how this session's history fell):

- **Task 1 (session helper)** — `src/lib/session.ts` /
  `getCurrentUser()`. 2/2 tests passing.
- **Task 2 (scoring logic)** — `src/lib/quiz/scoring.ts` /
  `scoreAnswer()`, pure exact-match function. 7/7 tests passing.
- **Task 3 (start-attempt logic + API route)** — `src/lib/quiz/attempts.ts`
  `startAttempt()` (retake-policy enforcement) +
  `src/app/api/quizzes/[quizId]/start/route.ts`. 5/5 + 3/3 tests passing.

## MCQ CORE PLAN: FULLY COMPLETE (2026-09-27)

Tasks 4–7 finished this session, each following the same TDD rhythm
(failing test → implement → passing test → commit query/logic, then
manual browser verification → commit UI):

- **Task 4 (submit-attempt logic + API route)** — `submitAttempt()` +
  `resolveLeaderboardEligibility()` in `src/lib/quiz/attempts.ts`,
  `POST /api/attempts/[attemptId]/submit`. Commits `3cb0d75` (code),
  `5d7f605` (docs).
- **Task 5 (quiz list page)** — `getQuizzesWithStatus()`
  (`ac1c8df`), then `page.tsx` + `StartQuizButton.tsx` (`361bd30` —
  committed a session later than the query, since Step 9 was initially
  missed; caught and fixed when starting Task 6).
- **Task 6 (take-quiz page)** — `getQuizForTaking()` (`f01bd5e`), then
  `page.tsx` + `QuizTakeForm.tsx` (`a80ebd7`). Manually verified: timer
  countdown, radio/checkbox rendering per question type, `localStorage`
  answer persistence across refresh, submit → redirect.
- **Task 7 (result page)** — `getAttemptResult()` (`5350ec2`), then
  `page.tsx` (`706beac`). Manually verified: score + per-question
  correct/selected labeling, `/quizzes` list reflecting the new
  attempt status.

Test quiz used for manual verification throughout: "Sample Quiz"
(id `cmuiplsqr0000zcsifjnz15md`), 5 questions (mixed `SINGLE_SELECT`/
`MULTI_SELECT`), `UNLIMITED_BEST` retake policy — left in the dev DB,
along with a couple of throwaway signup test accounts (one fixed at
`quiztest.manual@example.com` / `TestPass123!` for repeat manual
testing). Not cleaned up — harmless dev-only data, not part of any
migration/seed.

Dev login accounts (local dev DB only; never reuse these passwords):
- **ADMIN:** `quiztest.manual@example.com` / `TestPass123!` (promoted
  to ADMIN; sees the Admin link)
- **USER:** `quiztest.user@example.com` / `UserPass123!` (name "Test
  User", created 2026-11-01 via `/api/signup`; no Admin link)

Full plan file `docs/superpowers/plans/2026-08-22-mcq-core.md`: all 7
tasks' checkboxes marked `[x]`. Task 4–7 decisions (submission/scoring
flow, leaderboard eligibility recompute rule, take/result page
contracts) copied into `SPEC.md` per the plan's "Post-plan spec repair"
section — verified by reading the file back after the edit, per
[[feedback-spec-integrity-check]]. While doing that repair, also
removed a stale continuity-log block that had accumulated at the bottom
of `SPEC.md` (leftover text from before Project Foundation was even
executed) — same category of issue the Spec Integrity Check section
above was written to prevent; asked the user before deleting it.

## ADMIN AUTHORING PLAN: FULLY COMPLETE (2026-09-27, same session)

All 8 tasks of `docs/superpowers/plans/2026-09-27-admin-authoring.md`
done, following the same TDD rhythm as MCQ Core:

- **Task 1** (`validateQuizJson`, `src/lib/quiz/quizJsonSchema.ts`) —
  `96e0a02`.
- **Task 2** (`getAllQuizzesForAdmin`) — `508e66a`.
- **Task 3** (`createQuizFromJson` + `POST /api/admin/quizzes`) —
  `83dd34e`.
- **Task 4** (`replaceQuizFromJson` + `PUT /api/admin/quizzes/[quizId]`)
  — `a3848fd`.
- **Task 5** (`deleteQuizById` + `DELETE /api/admin/quizzes/[quizId]`)
  — `136edd0`.
- **Task 6** (admin quiz list page + `DeleteQuizButton`) — `4926b37`.
- **Task 7** (`QuizJsonEditor` + new-quiz page) — `f2558e1`, plus a
  user-requested addition mid-task: download-as-file and
  upload-from-file actions on the editor, designed as a bounded change
  and locked into `SPEC.md` (`e1b2569`) before implementing.
- **Task 8** (`getQuizAsJson` + edit-quiz page) — `01aa328` (query),
  `45a8da3` (page). Hit and fixed a real bug during Task 8: the query's
  "sort questions by order" test failed because the mocked Prisma
  `findUnique` doesn't actually apply `orderBy` — needed an explicit
  `.sort()` in application code, same pattern `getQuizForTaking`
  (MCQ Core) already used; missed it the first time, caught by the
  test itself.

Also cleaned up two lingering issues surfaced during Admin Authoring,
neither caught by the test suite — both via `eslint`/editor red
squiggle instead: a `String` (JS wrapper type) vs `string` (primitive)
typo in `QuizListItem` from MCQ Core Task 5 (`1f056ab`), and unused
stray imports in the create-quiz route (`9af51cc`). Worth an
`eslint`/`tsc --noEmit` sweep at the end of any plan, not just
`vitest`.

**Test quiz used for Task 8's edit-testing:** deliberately *not*
"Sample Quiz" (already has 4 submitted attempts) — used one of the
zero-attempt "New Quiz" rows created during Task 7's manual testing
instead, to avoid the documented FK-violation backlog limitation.

`SPEC.md`'s Admin Authoring section updated to reflect full
implementation, including the download/upload addition.

## LEADERBOARD PLAN: FULLY COMPLETE (2026-09-27, same session)

Brainstormed, spec'd, planned, and all 4 tasks of
`docs/superpowers/plans/2026-09-27-leaderboard.md` executed and
committed in one session, right after Admin Authoring:

- **Task 1** (`Quiz.leaderboardSize` migration
  `20260927082130_add_leaderboard_size`, threaded through
  `quizJsonSchema.ts`/`adminQuizzes.ts`/`getQuizAsJson`) — `76997d8`.
  Hit a real gotcha: `npx prisma migrate dev` applied the DB migration
  but left the generated Prisma Client stale (TS errors on the new
  field) until `npx prisma generate` was run explicitly — worth
  remembering for any future schema change.
- **Task 2** (`getLeaderboard`, tiebreak chain score→completionSeconds
  →submittedAt, `hasAttempted`/`ownRank` disambiguation) — `faee210`.
- **Task 3** (leaderboard page,
  `/quizzes/[quizId]/leaderboard/page.tsx`) — `ca2781c`. Manual
  verification hit the exact FK-violation backlog limitation for real:
  tried editing "Sample Quiz" (which has attempt history) to set
  `leaderboardSize`, got the documented Prisma FK error. Switched to a
  zero-attempt test quiz instead, per the plan's own guidance. Also
  surfaced a related client-side gap (now logged in `SPEC.md`):
  `QuizJsonEditor.tsx` assumes a JSON body on every error response,
  but a raw `500` has none, so `res.json()` itself throws.
  Test data for manual verification (3 scored users + 1 never-attempted)
  was seeded via real signup/start/submit HTTP calls (not faked in the
  DB directly), so `isLeaderboardEligible` was set by actual
  `submitAttempt` logic.
- **Task 4** (nav links on `/quizzes` and the result page) — `33b20d6`.

Also hit and fixed a stray dev-server issue mid-task: the `next dev`
process had been running since before the migration, so it held a
stale Prisma Client in memory even after `prisma generate` — needed an
explicit restart (kill port 3000, relaunch) before the new field
showed up anywhere at runtime.

`SPEC.md`'s Leaderboard section updated to reflect full implementation.

## HOME PLACEHOLDER: COMPLETE (2026-10-18) — original roadmap done

Handled as a bounded change (in-chat design, no plan doc). Spec locked
in `SPEC.md` "Home & Pages" (`920e695`, also restores the missing
route table), code in `dfdecd6`: session-aware `/` (logged out: Log in
/ Sign up; `USER`: Browse quizzes / Log out; `ADMIN`: + Manage
quizzes), dashed "Books and events" placeholder, new `SignOutButton`
(first logout in the app), site title **DemoQuizApp**. Details and
"why" in `docs/LEARNING_LOG.md`. Note: `quiztest.manual@example.com`
is `ADMIN`; throwaway `USER` is `home.user.1792312378@example.com` /
`TestPass123!`. Dev server from 2026-09-27 (PID 70345) still running
on :3000.

## QUIZZES VISUALS + SHARED SITE HEADER: COMPLETE (2026-10-31)

- `/quizzes` restyle (answer-bubble status, shared `:root` tokens and
  font in `globals.css`/`layout.tsx`) — design `b9f16a0`, code `2ded98f`.
- Shared `SiteHeader` in `layout.tsx` (wordmark → `/`; Quizzes / Admin
  for `ADMIN` / Log out, or Log in / Sign up) — design `5044510`, code
  `7f03983`. Login now calls `router.refresh()` so the persistent
  layout picks up the session. Verified via `curl` per role and
  headless Chromium (Python Playwright at
  `~/Library/Python/3.13/bin/playwright`, browsers already installed).
- `docs/NAVIGATION.md` is the page/route/navigation reference — keep it
  current when navigation changes.
- This session the user asked the assistant to execute the header
  steps directly (not hands-on) — one-off, not a change to
  [[feedback-hands-on-execution]].

## TAKE / RESULT / LEADERBOARD VISUALS: COMPLETE (2026-10-31)

Answer-sheet design across all three pages — design `076ce04`, code
`964bb09`, `16c7aa0`, `c8675a7`. `getAttemptResult` now also returns
`quizId`, `retakePolicy`, per-question `type`, and sorts by `order`.
New `formatDuration` (`src/lib/format.ts`). `overflow-x: clip` on
`html, body` (was `hidden`, broke sticky). Every user-facing page
except login/signup and admin now has the designed look.

## LOGIN / SIGNUP / ADMIN VISUALS: COMPLETE (2026-10-31)

Design `136f76c`, code `6307535` + `a162757`. Every page now has the
designed look. Login/signup are server pages + client forms
(`LoginForm`, `SignupForm`); cross-links keep `callbackUrl`; signup →
`/login?created=1`. `readErrorBody` (`src/lib/errorBody.ts`) closes the
client half of the error-body backlog item. Shared buttons now in
`src/app/controls.module.css`. Known: commit `6307535` alone doesn't
build (staged controls move rode along); fine at `a162757`.

## PDF LIBRARY: IMPLEMENTED ON BRANCH (2026-10-31)

Plan `docs/superpowers/plans/2026-10-31-pdf-library.md`, executed
natively on `feature/pdf-library` (not yet merged/pushed). `/library`
(list) + `/library/[slug]` (EmbedPDF 2.1.0 viewer, self-hosted
`pdfium.wasm` via `postinstall`), header "Library" link, Home "Books"
section. Catalog in `src/lib/library/catalog.ts` is the seam for
server-downloaded PDFs. Deferred by the user: opening a PDF from the
reader's own computer. Note: `@embedpdf/*` were installed from
registry.npmjs.org because Artifactory returned E401 — re-auth
Artifactory before the next install.
Known limitation: 2 library-owned encoder workers stay alive per
document opened (engine worker is freed); now documented in the
`@alok2say/pdf-reader` README.

## PDF VIEWER EXTRACTED INTO `@alok2say/pdf-reader` (2026-10-31)

New sibling repo `~/AlokPersonalRepo/pdf-reader-element` (local only, no
GitHub remote yet; target registry GitHub Packages): `<pdf-reader>` Web
Component + React adapter, wraps EmbedPDF 2.1.0, ships `pdfium.wasm`.
DemoQuizApp uses `@alok2say/pdf-reader/react` on `/library/[slug]`;
the wasm copy machinery is gone (Turbopack ships the package's wasm).
**Now installed from GitHub Packages** (`@alok2say/pdf-reader@0.1.0`,
private, linked to private repo `alok2say/pdf-reader-element`): set
`NODE_AUTH_TOKEN` (alok2say token with `read:packages`, e.g.
`NODE_AUTH_TOKEN=$(gh auth token --user alok2say)`) before `npm install`.
To update: bump the library version (0.1.0 can't be republished),
`npm publish`, then `npm install @alok2say/pdf-reader@<new>` here.

## DESIGN SYSTEM STRUCTURE: COMPLETE ON BRANCH `design-system-structure` (2026-11-01)

Routes → `src/features/<area>` Views → `src/ui` components →
`src/styles/tokens.css`. Redesign guide: `docs/DESIGN_SYSTEM.md`;
catalog page `/design` (unlinked). Guards: `src/styles/tokens.test.ts`
(undefined vars, dark-mode parity, no raw values) and ESLint (no CSS
modules in `src/app`). Snapshot tool `scripts/visual-snapshots.py`
(env vars in the guide; the dev test account
`quiztest.manual@example.com` is ADMIN, so it covers admin pages).
Visible change: none, except a 2px Home section-heading shift, a 0.05rem
quiz-bubble shift, and error text under Start/Delete buttons is now
danger-colored.

## SHADCN DESIGN SYSTEM: COMPLETE ON BRANCH `shadcn-design-system` (2026-11-01)

Every screen is built from shadcn (Tailwind v4, preset `base-nova`,
Base UI, neutral palette, Geist). Theme = shadcn variables in
`src/app/globals.css` (dark follows the device). `tokens.css`, all CSS
modules and the old `src/ui` components are gone; `src/ui` keeps Page,
PageHeader, EmptyState, NavLink. Guards: `src/design-guards.test.ts`.
Guide: `docs/DESIGN_SYSTEM.md`. Add components with
`npm_config_registry=https://registry.npmjs.org npx shadcn@latest add <name>`.
Supersedes the "Design System Structure" styling notes above.

## SESSION HANDOFF (saved 2026-12-06) — start here

Repo: `~/AlokPersonalRepo/brainstrom-webapp-idea`. Branch `main` = `origin/main` at `9008bf6`. The working tree is clean and there are no other branches.

### Goal
DemoQuizApp is a learning full-stack project: MCQ quizzes, admin authoring and a PDF library (Next.js 16, Prisma 7, Postgres on Supabase). The most recent work added the profile and contact pages, an analytics package that can be plugged into other apps, admin analytics pages, and PDF reading analytics.

### Done
- **Profile and contact pages:** `/profile` (logged-in only; header shows "Logged in as <email>"; Log out lives on the profile page only) and `/contact`. Code is in `src/lib/profile/*`, `src/features/profile/*` and `src/features/contact/*`.
- **Analytics package `@alok2say/analytics`:**
  - Lives in `packages/analytics` and is an npm workspace. It never imports from the app; `boundary.test.ts` and an ESLint rule check this.
  - Data goes to Postgres in a schema called `analytics` (`events`, `identities`, `schema_migrations`), separate from Prisma's tables. Set it up with `npx analytics migrate`.
  - App side: the event list is `src/lib/analytics/events.ts`; the setup and the `record` and `linkVisitor` helpers are in `src/lib/analytics/index.ts`; the browser endpoint is `src/app/api/analytics/route.ts`.
- **Admin pages:**
  - `/admin` has three big buttons, platform health, DAU and MAU, registered users, visitors and an executive summary.
  - `/admin/users` lists users, and `/admin/users/[id]/activity` shows one user's activity, including Library progress.
- **PDF reading:** `src/features/library/TrackedPdfReader.tsx`, with `src/lib/library/readingSession.ts` and `src/lib/library/readingTracker.ts`. It records opened, the 25/50/75/100% milestones, a summary on close, and load failures. "Completed" means the reader reached the last page.
- **Docs:**
  - `docs/ANALYTICS_FRAMEWORK.md`: the proposal and an "as built" section.
  - `docs/ANALYTICS_CLASS_DIAGRAM.html`: a Mermaid class diagram with zoom controls and a data-flow table.
  - `docs/DATABASE_HOSTING.md`: how Supabase is used, and what replacing it would take.
  - Specs are in `docs/superpowers/specs/2026-12-0*`.
- **Last full check:** 520 tests pass, and `tsc` and lint are clean.

### In flight
Nothing.

### Decisions (don't reopen)
- Analytics is its own package (Option A), not a hosted service and not code inside the app.
- How events are recorded:
  - Server events are recorded right after the response, using `after()`.
  - Browser events are queued and sent every 5 s or at 10 events, and with `sendBeacon` when the tab closes.
- Per-user analytics are shown to **admins only** for now. Per-user views for users themselves come later.
- Dates are shown in IST everywhere (`APP_TIME_ZONE = 'Asia/Kolkata'`).
- Only sign-up links a browser to a user. Visits made before sign-up belong to the nearest later link on that browser.
- The admin health check runs when the page loads. Nothing monitors it in the background.
- The user approves each step and then has the assistant build it. **Never commit, merge or push without being asked.** Add a "why" entry to `docs/LEARNING_LOG.md` for each step.

### Gotchas
- The company GitHub account can't open pull requests on this personal repo, so the user merges into `main` locally and pushes directly.
- Database migrations need Supabase's **session pooler** (port 5432); the transaction pooler hangs.
- After changing the workspace, rerun `npm install` so the `npx analytics` command is linked.
- The TypeScript target is ES2017, so regex `/s` doesn't work; use `[\s\S]`.
- A design-guard test rejects arbitrary Tailwind values (`max-w-[16rem]`); use `max-w-64`.
- Inside the package, imports use `.ts` extensions so Node can run the command-line tool without a build step.
- `npm run dev` may still be running from the old session. Stop it before starting a new one.

### Not started (one session each)
1. **Browser check:** log in as an admin, open a PDF, page through it, then check Admin → User Analytics → the user's activity → Library progress. Nobody has looked at this in a real browser yet.
2. **12-month clean-up of old events.** This is parked in `CONTEXT.md` under "Backlog (parked by the user)". It needs:
   - a command or scheduled job;
   - daily totals that are kept after the raw events are deleted;
   - a decision about what happens to old identity links;
   - an index on the time columns.
3. **Run the real-database integration test in CI** (`packages/analytics/src/postgres/integration.test.ts`). This was suggested but never asked for.
4. **Per-user analytics for users themselves.** This was explicitly deferred.

## SESSION HANDOFF (saved 2026-11-30)

**State:** both features merged into local `main` (fast-forward, at
`e16af90`); **not pushed** — `origin/main` is still `11d771e`. The user
decides when to push. Branches deleted. 210 tests, tsc, lint and
`npm run build` all green.
1. Home page (from `home-page-design`): Endocrinology PG home page from
   the mock, reusable artwork in `src/ui/illustrations/` (registry of
   images in `public/home/`), brand blue as `--primary`, wider header.
2. Access codes (from `code-signup`): `/signup/code`, email-or-code
   login, `/admin/codes`, rate limit. Design
   `docs/superpowers/specs/2026-11-29-code-signup-design.md`, plan
   `docs/superpowers/plans/2026-11-29-code-signup.md` (all 9 tasks done,
   final review fixes in `9a32f44`). Migration
   `20261128194731_access_codes` is applied to the dev DB (additive: 2
   tables, 2 nullable columns); production needs `prisma migrate deploy`.

Deferred minors from the final review (not scheduled): spoofable
`x-forwarded-for` off Vercel; case-sensitive emails on both sign-up
paths; CSV edge cases (`,` rows, trailing empty header column, silent
duplicate with a different password); P2002 target under the pg
adapter; slow 2,000-row imports; no Postgres-backed race test.

## SESSION HANDOFF (saved 2026-11-02)

**State:** `main` == `origin/main` at `6a676d7`, working tree clean, all
green (124 tests, lint, tsc, build). Dev server was running on :3000.

**Done in the 2026-11-01 session (all merged and pushed):**
1. Design System Structure (routes → features → ui → tokens): superseded
   by item 3 for styling, but the layering stays.
2. Take quiz, one question per page: Previous/Next, jump-to-question
   bubbles, Question N of M, sticky timer bar and footer, the current
   question cached so a reload returns to it.
3. shadcn design system (PR #1, merge `2967747`): Tailwind v4 + shadcn
   `base-nova`; every screen on shadcn components; `AlertDialog` confirms;
   guards in `src/design-guards.test.ts`; guide `docs/DESIGN_SYSTEM.md`;
   catalog at `/design`.
4. PDF viewer page: sub header removed (`6a676d7`); the title is now a
   screen-reader-only h1.
5. Dev accounts recorded below (ADMIN + USER).

**Open / next (pick one):**
- Small fixes:
  - StartQuizButton crashes on a body-less error response (use `readErrorBody`).
  - Delete stays "Deleting…" on a network failure (fetch reject not caught).
  - Focus drops to `<body>` after confirming Delete.
- shadcn minors:
  - The guards miss palette classes like `bg-red-500`.
  - The Collapsible help unmounts when closed (`keepMounted`).
  - The current-bubble ring overlaps the focus ring.
  - The `shadcn` CLI could be a devDependency.
  - No automated test of take-form answer saving.
- Not yet tested end to end: a real quiz submit and a real delete on
  the shadcn UI. All browser checks so far blocked writes.
- Backlog (parked by the user):
  - Editing or deleting a quiz that has attempts returns a 500 (options below).
  - `IMMEDIATE` feedback mode.
  - The Home "Events" section.
  - PDFs downloaded from a server.
  - Analytics 12-month retention clean-up (parked 2026-12-06). Delete
    `analytics.events` rows older than 12 months, optionally rolling
    them up into daily totals first, so the Supabase free tier (500 MB
    for the whole database) isn't filled. To settle when it's taken up:
    - how it runs: an `npx analytics prune` command, or a scheduled job
      such as a Vercel cron or a Supabase `pg_cron` task;
    - whether to keep daily totals, and what happens to
      `analytics.identities`;
    - an index on `received_at`/`occurred_at` for the delete and for
      the admin home's `max(received_at)`.
    Design context: `docs/ANALYTICS_FRAMEWORK.md` ("How much space it
    takes").
- Test data left in the dev DB:
  - An open Sample Quiz attempt for `quiztest.user`
    (`cmvxdust7004pqqsi3hi8of0h`).
  - Admin-account attempts started by live use on 2026-11-01.

**Working notes:**
- npm/npx need `npm_config_registry=https://registry.npmjs.org` (the
  Artifactory login has expired), and `NODE_AUTH_TOKEN=$(gh auth token
  --user alok2say)` for full installs.
- GitHub actions run as alok2say: the repo-local credential helper for
  git, and `GH_TOKEN=$(gh auth token --user alok2say)` for `gh`.
- Another Claude session sometimes commits in this repo (Serena
  onboarding, deny rules, `.gitignore`), so check `git log` and
  `git status` first.

## Next steps
1. Lint debt: cleared — `eslint .` is clean repo-wide. The 53
   `no-explicit-any` in test mocks were fixed in the commit after
   `1e51cf2` (`as never` for partial Prisma fixtures). The 2 `set-state-in-effect` errors in `QuizTakeForm.tsx` are fixed
   (`1e51cf2`), along with a real timer bug they hid (answer clicks
   restarted the countdown). Make `vitest` + `tsc` + `eslint` the
   end-of-plan gate.
2. Navigation gaps: all closed (active-link highlighting done
   2026-10-31 via `NavLink`/`isActivePath`; post-login return done: `be5d37a`; signup ↔ login keep `callbackUrl`: `a162757`;
   `safeCallbackUrl()` in `src/lib/safeRedirect.ts`.) `middleware.ts` → `proxy.ts`
   done 2026-12-06.
3. `IMMEDIATE` feedback mode remains explicitly out of scope until a
   future plan targets it.
4. Backlog (from Admin Authoring's design, not yet scheduled): protect
   quizzes with existing attempts from edit/delete (currently throws a
   raw 500), and/or move full-replace-on-save to an incremental
   (diff-based) update. The `QuizJsonEditor.tsx` client-side error-body
   assumption (surfaced during Leaderboard testing) is coupled to
   whichever of these gets built first.
   **Discussed 2026-10-31, parked by the user to pick up later — no
   decision made.** Options on the table:
   - Edit: (a) metadata-only — if questions/options are unchanged,
     update title/description/time limit/retake policy/
     `leaderboardSize` in place, else `409` with a clear message
     (assistant's recommendation; fixes the real "set
     `leaderboardSize` on Sample Quiz" case); (b) block all edits with
     `409`; (c) full incremental diff.
   - Delete: (a) block with `409` (recommended, no data loss); (b)
     delete quiz + attempts + answers in one transaction behind a UI
     confirm (irreversible).
   - Client error-body handling is done (`readErrorBody`, `a162757`);
     the server side (clean `409`) is what remains.
5. PDF document page speed (`/library/[slug]`), **parked by the user
   2026-12-06 to pick up later.** The page loads 2.2 MB of JS (about
   1.7 MB is the PDF viewer; other pages are ~550 KB) and the PDF appears
   at LCP ~472 ms (`.perf/pruned.json`).
   - **Lazy-loading the viewer is live** (`next/dynamic`, `ssr: false`,
     `src/features/library/LazyPdfReader.tsx`; commit `4318dd5`, merged
     to `main` at the user's request on 2026-12-06 despite the measured
     trade-off). JS needed before the page is ready dropped from 2.2 MB
     to 548 KB, but locally the PDF appeared later: LCP 472 → 760 ms,
     the library→doc click 51 → 356 ms. The PDF *is* the page's main
     content, so deferring the viewer lengthens the chain, and the
     placeholder hits the same ~300 ms reveal hold as `loading.tsx`.
     Revert by pointing `DocumentView` back at `TrackedPdfReader` if the
     steps below don't win the time back. The new baseline for them is
     `.perf/lazy-pdf.json`.
   - **Recommended next, in order:** (1) `<link rel="preload">` the PDF
     from the page's server render so it downloads alongside the
     viewer's JS; (2) make the PDFs lighter (compress / linearize so the
     first page draws before the whole file arrives; check sizes in
     `public/pdfs` first); (3) check whether `@alok2say/pdf-reader` can
     draw only the first page or two up front.
   - Measure each with `scripts/perf-benchmark.py` against
     `.perf/lazy-pdf.json` (`.perf/pruned.json` is the pre-lazy numbers;
     same machine, production build, logins from
     `.env.pref.local`); watch `load:library-doc` LCP and
     `nav:library->doc` settled.
6. **Handoff 2026-12-06: page switching still isn't instant — investigate
   next session.** The user still sees a delay when tapping header links /
   moving between pages (production build, `npm run build && npm start`).
   - **Where things stand on `main` (`10b757d`):** `loading.tsx` only on
     `admin/users/[id]/activity`; admin home shows a skeleton only when its
     3-minute server cache (`createTtlCache`, `src/lib/cache/`) is empty,
     plus "Refresh now" (skeleton under the header while it runs); PDF
     viewer lazy-loaded. No browser/router cache (`staleTimes`) — the user
     rejected it because it's app-wide.
   - **What's known:** every page is per-request (`ƒ`), because the root
     layout reads the session (`getCurrentUser` in `src/app/layout.tsx`).
     Without a `loading.tsx` a click shows nothing until the server has
     rendered the page: measured 13–180 ms on localhost prod (quizzes ~90,
     profile ~90, leaderboard ~145–185), more in dev, on a phone over
     Wi-Fi, and on a page's first compile. With a `loading.tsx` the screen
     changes in ~5 ms, but React holds the content ≥ ~300 ms, so fast
     pages got slower; that's why the skeletons were pruned.
   - **Ideas to investigate, in order:** (1) find out *where* the user feels
     it — which links, Mac or phone, dev or prod — and measure that case
     (`PERF_THROTTLE=1` for a phone); (2) instant tap feedback without
     Suspense: a thin top progress bar started on any in-app link click,
     or Next's `useLinkStatus` on `NavLink`, so content isn't held 300 ms;
     (3) take the session read out of the root layout (header login state
     via `useSession`/a small client part) so public pages can be static
     and prefetched; (4) check the per-page server time (add timing logs)
     for the slowest pages.
   - **Measuring:** `scripts/perf-benchmark.py` (see its docstring); logins
     in `.env.pref.local` (gitignored; the filename is `pref`, not `perf`);
     reference captures in `.perf/` (`baseline`, `pruned`, `lazy-pdf`;
     `dev-now` is the dev server). The commit/settled `nav:*` rows are the
     ones that show tap delay.

Side questions already answered this session (don't need to re-explain
unless asked again): Next.js's dev server is separate from Vite — Vite is
only Vitest's internal engine for running unit tests, not the app's dev
server; Next.js dev server has Fast Refresh (hot reload) on by default,
no config needed.

## Notes on working style (for continuity, not preference change)
- User answers one question at a time; sometimes rejects a question to ask
  for clarification/recommendation first — give a direct recommendation
  with reasoning when asked "what's best/most scalable/cost-efficient",
  don't just re-list options.
- User wants configurability pushed to the quiz/question level in several
  places (question type, retake policy, feedback timing) rather than fixed
  global behavior — lean toward per-quiz/per-question config over global
  settings when a similar choice comes up later.
