# Pages & Navigation

Snapshot as of 2026-10-31 (after commit `6601527`, PDF library). Describes what's in
the code today, not the target design — see `SPEC.md` "Pages & Routes"
for that.

## Access control

`src/proxy.ts` (Next 16 proxy, formerly middleware) runs on `/quizzes/:path*`, `/admin/:path*` and `/profile/:path*` and
checks the JWT role via `isAuthorizedForPath` (`src/lib/authorization.ts`):

- **Public:** `/`, `/login`, `/signup`, `/contact`, `/library`, `/library/[slug]` (not in the proxy matcher)
- **`SIGNUP_MODE`** (`.env`, server-only, restart to change): `open` = both sign-up pages; `code` or unset = code sign-up only — `/signup` redirects to `/signup/code`, `POST /api/signup` returns 403, header/login "Sign up" links point at `/signup/code` (`src/lib/signupMode.ts`)
- **Logged in (`USER` or `ADMIN`):** everything under `/quizzes`, and `/profile`
- **`ADMIN` only:** everything under `/admin`

Unauthorized requests are redirected to `/login?callbackUrl=<original
path + query>`. Each protected page
also calls `getCurrentUser()` and redirects to `/login` itself as a
second check.

## Pages

| Page | URL | Access | Purpose |
|---|---|---|---|
| Home | `/` | Public | Endocrinology PG landing page: hero with role-aware action, section cards, Connect panels, offerings, quote block |
| Library | `/library` | Public | PDFs shipped with the app: title, description, page count, Read |
| Document | `/library/[slug]` | Public | In-app PDF viewer (search, zoom, thumbnails); unknown slug → 404 |
| Login | `/login` | Public | Email **or access code** + password sign-in |
| Signup | `/signup` | Public | Create account (open, no checks). `SIGNUP_MODE=open` only; otherwise redirects to `/signup/code` |
| Code signup | `/signup/code` | Public | Step 1 code + password, step 2 email/username/mobile/institution + login password choice; then logs the user in automatically |
| Contact us | `/contact` | Public | Placeholder email, phone, office, hours + short FAQ |
| Profile | `/profile` | Logged in | Details (email read-only; username, phone, institution editable), password change (needs the current one), quiz history (status, attempts, best score, last attempted), **Log out** |
| Quiz list | `/quizzes` | Logged in | All quizzes with your status (○ not started / ◐ in progress / ● submitted) and Start / Resume / Retake |
| Take quiz | `/quizzes/[quizId]/take/[attemptId]` | Logged in | One question per page with Previous / Next and a jump-to-question strip, countdown timer; answers and current question cached in `localStorage` |
| Result | `/quizzes/[quizId]/result/[attemptId]` | Logged in | Score + per-question correct/selected answers |
| Leaderboard | `/quizzes/[quizId]/leaderboard` | Logged in | Top N for one quiz + your own rank |
| Admin home | `/admin` | Admin | Three big links (Manage Quizzes, Manage Codes, User Analytics) with live counts; platform health checked on load (database, analytics, schema); DAU / MAU / registered users / visitors; executive summary of the last 7 days vs the 7 before |
| Admin quiz list | `/admin/quizzes` | Admin | All quizzes with Edit / Delete |
| New quiz | `/admin/quizzes/new` | Admin | JSON editor (download / upload) |
| Edit quiz | `/admin/quizzes/[quizId]/edit` | Admin | Same editor, pre-filled with the quiz's JSON |
| Users | `/admin/users` | Admin | Search users by email (20 newest with no search) → Activity |
| User activity | `/admin/users/[id]/activity` | Admin | One user's analytics: summary tiles, quiz progress (from attempts), activity list with event-type and period filters in the URL, Load older. Times in IST |
| Access codes | `/admin/codes` | Admin | Add / generate a code, CSV upload, list with status, Revoke (unused) / Release (used) |
| Design system | `/design` | Public, not linked | Every `@/ui` component and color token, for checking a design change (see `docs/DESIGN_SYSTEM.md`) |

### API routes (called by pages, not navigated to)

| Route | Used by |
|---|---|
| `POST /api/signup` | Signup page (403 unless `SIGNUP_MODE=open`) |
| `POST /api/signup/code/check` | Code signup step 1 (rate-limited) |
| `POST /api/signup/code` | Code signup step 2 (re-checks, then creates + claims) |
| `GET` / `POST /api/admin/codes` | Access codes list / add one |
| `POST /api/admin/codes/import` | CSV upload |
| `DELETE /api/admin/codes/[id]` / `POST /api/admin/codes/[id]/release` | Revoke / Release |
| `POST /api/analytics` | Browser analytics tracker (page views); accepts only `browserEvent`s, user id from the session |
| `PATCH /api/profile` | Profile details form |
| `POST /api/profile/password` | Profile password form (checks the current password) |
| `/api/auth/[...nextauth]` | Login (`signIn`) / Log out (`signOut`, profile page) |
| `POST /api/quizzes/[quizId]/start` | `StartQuizButton` |
| `POST /api/attempts/[attemptId]/submit` | `QuizTakeForm` |
| `POST /api/admin/quizzes` | New quiz editor |
| `PUT` / `DELETE /api/admin/quizzes/[quizId]` | Edit quiz editor / `DeleteQuizButton` |

## Navigation map

```
 Shared header on every page (layout.tsx → SiteHeader):
   DemoQuizApp → /        always:     Home · PG Book Club (/library) · Quiz (/quizzes) · Contact (/contact)
                          logged out: + Sign up · Log in (button)
                          logged in:  + Admin (ADMIN only) ──► /admin · "Logged in as <email>" ──► /profile

 /signup ◄──"Sign up without one" (open mode only) / "Sign up with your code"──► /signup/code
 /signup/code ──success──► signIn(code + password) ──► callbackUrl or / (logged in)
                                     └─ sign-in fails ──► /login?created=1
   (Quiz while logged out goes through the proxy to /login?callbackUrl=/quizzes)

 /library ──"Read"──► /library/[slug] ──"Library"──► /library

 Home /  ── hero: "Browse quizzes" (logged in) or "Log in now" (logged out)
         ── cards: PG Book Club ──► /library, Quiz ──► /quizzes, Contact Us ──► /contact

 /signup ──success──► /login?created=1 ──success──► callbackUrl if present and safe, else /
                                            (header refreshes)

 /quizzes ──Start/Resume/Retake──► /take/[attemptId] ──submit or timer expiry──► /result/[attemptId]
    │  ▲                                                                            │
    │  └── "Take it now" (leaderboard, if not yet attempted)                        │
    ├──"Leaderboard"──► /quizzes/[id]/leaderboard ◄───────"View Leaderboard"────────┘
    └──"View result" (SINGLE_ATTEMPT quizzes)──► /result/[attemptId]

 /admin ──► /admin/quizzes · /admin/codes · /admin/users   (each has "← Admin")

 /admin/quizzes ──"New Quiz"──► /admin/quizzes/new ──save──► /admin/quizzes
       └────────"Edit"────────► /admin/quizzes/[id]/edit ──save──► /admin/quizzes

 /profile ──"Resume" (in progress)──► /quizzes   ──"Leaderboard"──► /quizzes/[id]/leaderboard
 Log out (profile page only) → /
```

### Automatic redirects

- **Start quiz** (`StartQuizButton`): creates an attempt → take page. On
  `409` (single-attempt quiz already started/submitted) → resumes the
  existing attempt or goes to its result.
- **Take page, attempt already submitted** → result page (can't re-take
  a submitted attempt by URL).
- **Result page, attempt not yet submitted** (`409`) → take page.
- **Any protected page while logged out / wrong role** →
  `/login?callbackUrl=…`; after login you return there
  (`safeCallbackUrl()` rejects anything but same-site paths).

## Known navigation gaps

Closed by the shared header (`7f03983`): no way back to Home from most
pages, login/signup not linked, admin pages with no way out, result/
leaderboard with no route to `/quizzes` (now via header "Quizzes").

Closed by `be5d37a`: post-login now returns to the requested page.

Closed by `a162757`: login ↔ signup cross-links keep `callbackUrl`;
signup → `/login?created=1` (+ `callbackUrl`) → original page.

Closed later on 2026-10-31: the header highlights the current section
(`aria-current="page"`; Quizzes covers all `/quizzes/*`, Admin all
`/admin/quizzes/*`).

No known navigation gaps remain.
