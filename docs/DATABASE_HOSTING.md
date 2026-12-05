# Database hosting: how Supabase is used, and what replacing it takes

_Written 2026-12-05._

## How the app uses Supabase

The app uses Supabase **only as a hosted Postgres database**. No Supabase code
is installed: `@supabase/supabase-js` is not in `package.json`, and nothing
in `src/` mentions Supabase.

```
Next.js API routes / server pages
        │
        ▼
src/lib/prisma.ts ── PrismaClient + @prisma/adapter-pg (the "pg" driver)
        │   connection string = DATABASE_URL from .env
        ▼
Supabase connection pooler (aws-0-<region>.pooler.supabase.com)
        ▼
Postgres tables: User, AccessCode, CodeAttempt, Quiz, Question, Option, Attempt, AttemptAnswer
```

- **Connection:** `DATABASE_URL` in `.env` holds the Supabase connection
  string. It is read by `prisma.config.ts` (for migrations) and
  `src/lib/prisma.ts` (for the app).
- **Schema changes:** `npx prisma migrate dev` writes the tables from
  `prisma/schema.prisma` to the Supabase database. Migrations need the
  **Session pooler** (port 5432). The Transaction pooler (port 6543) makes
  `migrate` hang, and the direct `db.<ref>.supabase.co` host needs IPv6,
  which many networks block. See `docs/LEARNING_LOG.md`, Step 3.

### What Supabase is not used for

| Supabase feature | What the app uses instead |
|---|---|
| Auth | NextAuth (email or code + password, JWT sessions), with bcrypt hashes in our own `User` table |
| Storage | The PDF library files sit in `public/pdfs`, shipped with the app |
| Row-level security / auto-generated API | Our own API routes in `src/app/api`, with checks in `src/lib/authorization.ts` and the middleware |
| Realtime, Edge Functions | Not used |

## What replacing it would take

Because the app only needs a standard Postgres connection string, it is not
tied to Supabase.

### What was checked

- No Supabase SDK, auth, storage or realtime is used.
- There are no hand-written SQL queries (`$queryRaw` or `$executeRaw`).
  Every database call goes through Prisma.
- The two transactions (claiming an access code in
  `src/lib/accessCodes/claim.ts`, saving a quiz in
  `src/lib/quiz/adminQuizzes.ts`) are plain Prisma transactions that work on
  any Postgres.
- The schema uses Postgres enums (`Role`, `RetakePolicy`, `FeedbackMode`,
  `QuestionType`), which every Postgres host supports.

### Option 1: another hosted Postgres — about 1–2 hours, no app code changes

Examples: Neon, Railway, Render, AWS RDS, Azure or Google Cloud Postgres, or a
local Docker Postgres.

| Step | What you do |
|---|---|
| 1. Create the database | Sign up and copy its connection string |
| 2. Point the app at it | Change `DATABASE_URL` in `.env` (and on the hosting provider, if deployed) |
| 3. Create the tables | `npx prisma migrate deploy` replays the existing migrations |
| 4. Move the data, if you want it | `pg_dump` from Supabase, then `pg_restore` into the new database. Skip this if a fresh start is fine: re-import access codes and re-create quizzes from their JSON |
| 5. Check | `npm test`, then log in, take a quiz and check `/admin/codes` |

The things most likely to cost extra time are the same connection snags hit
on Supabase:

- **Pooled versus direct connection:** most hosts offer both, and migrations
  need the direct or session-mode one. On Neon, for example, the app can use
  the pooled URL, but `migrate` needs the direct one.
- **SSL:** some hosts require `?sslmode=require` on the end of the
  connection string.
- **Connection limits:** on Vercel, use the host's pooler, or the many
  short-lived server functions can run out of connections.
- **Postgres version:** use a `pg_dump` at least as new as the source
  database's version, or the dump fails.

### Option 2: a different kind of database — several days

Examples: MySQL, SQLite, MongoDB. Only worth it with a specific reason.

- Change the Prisma provider and driver adapter, rewrite the enums for MySQL
  or SQLite, and regenerate the migrations from scratch.
- Re-check the case-sensitive unique fields (`email`, `code`), which can
  behave differently.
- Convert the data instead of a straight dump and restore.
- MongoDB would also mean reworking the relations and the code-claim
  transaction.

## Recommendation

To leave Supabase, **Neon** is the closest like-for-like swap: serverless
Postgres with a free tier that works well with Vercel. The switch is a
one-line `DATABASE_URL` change plus `npx prisma migrate deploy`.
