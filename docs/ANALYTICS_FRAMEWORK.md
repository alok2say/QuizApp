# Analytics framework: approach and storage

_Proposal, written 2026-12-05. Not built yet._

## Goal

A small analytics module of our own that records events (sign-ups, logins,
quizzes started and finished, pages viewed) and follows each user's
progress. It has to be a separate module that any of our apps can add when
needed. Traffic is low, so it should be simple and cheap rather than built
for scale.

## What shapes the design

- **Progress is already recorded.** The `Attempt` table holds every start,
  submit, score and duration. Analytics records *behaviour* (what people
  did, where they dropped off) and joins to `Attempt` for progress, rather
  than keeping a second copy that can drift.
- **The app is a single Next.js project**, with no shared-packages setup.
  "A separate module" means a small package of its own, published to npm or
  GitHub Packages, or kept in a folder that apps install from.
- **The users are medical postgraduates**, so this is personal data under
  India's data-protection law (DPDP Act). Keep emails and names out of
  event data, avoid storing raw IP addresses, and decide how long to keep
  events.

## Approaches

| | How it works | Good | Costs |
|---|---|---|---|
| **A. Own package with plug-in destinations** (recommended) | Apps call `track('quiz_submitted', { quizId, score })`. The package checks the event and sends it to one or more destinations: a Postgres table (default), the console, or later PostHog. | We own the data; $0 on the database we already have; a few hundred lines; any app plugs it in | We build the reports ourselves: SQL views or a small admin page |
| B. Thin wrapper over a hosted service (PostHog, Mixpanel) | The package just forwards events | Funnels, retention and dashboards for free; PostHog's free tier is generous | Data sits with a third party; ad-blockers drop browser events; consent becomes a bigger topic |
| C. Self-hosted PostHog or Umami | Run the analytics server ourselves | Full features, data stays ours | Too heavy to run and maintain at our traffic |

**Recommendation: A**, built so that PostHog (B) can be added later as just
another destination.

## What option A looks like

- **Core:** `defineEvents()` gives each app a typed list of its events,
  checked with zod. `track()` works on both server and browser, and never
  throws or slows the app down.
- **Destinations:**
  - **Postgres:** writes to its own `analytics.events` table using `pg`
    directly, not the host app's Prisma, so it works in any app.
  - **Console,** for local development.
  - **PostHog,** later if needed.
- **Next.js helpers:**
  - A ready-made API route that takes browser events from the app's own
    domain, which ad-blockers don't block.
  - A small hook that records page views.
- **Where to track:** important events (sign-up, login, quiz submitted) are
  recorded on the server, so they're reliable. Page views and clicks come
  from the browser.
- **First events for this app:**
  - sign-up completed (open or code)
  - login succeeded or failed
  - quiz started, resumed and submitted
  - library document opened
  - profile updated, password changed
  - page viewed
- **Rough effort:** about 2–3 days for the package, the Postgres
  destination, the Next.js helpers and wiring in these events, plus 1–2
  days for an admin analytics page.

## Where the data is stored

Events live in Postgres, in a table the analytics package owns. By default
it sits in each app's own database. For this app that is the existing
Supabase database: no new service and no extra cost.

```
Browser (page views, clicks)                     Server code (sign-up, login, quiz submitted)
   │  POST /api/analytics (same domain)              │  track('quiz_submitted', {...})
   ▼                                                 ▼
             analytics package: check event against the app's event list
                                     │
                                     ▼  INSERT using its own "pg" connection
            Postgres  ── schema "analytics" ── table analytics.events
            (same Supabase DB as the app, kept apart from the app's own tables)
```

### Why a separate schema (`analytics`)

- **It keeps out of Prisma's way.** Prisma manages only the `public`
  schema. A table there that Prisma doesn't know about would trigger drift
  warnings on every `prisma migrate dev`, and could even be offered for
  deletion.
- **It's clearly separate:** it can be dropped or moved in one step, and
  given its own permissions later.
- **The package creates it itself.** It ships its own setup SQL
  (`npx analytics migrate`), so it works in any app, whatever that app uses
  to talk to its database.

### The table

```sql
create schema if not exists analytics;

create table analytics.events (
  id            uuid primary key default gen_random_uuid(),
  app           text        not null,           -- 'quiz-app', 'other-app'
  name          text        not null,           -- 'quiz_submitted'
  user_id       text,                           -- the app's internal id, never the email
  anonymous_id  text,                           -- visitors who aren't logged in (a cookie id)
  session_id    text,
  occurred_at   timestamptz not null default now(),
  path          text,                           -- '/quizzes/abc/take/xyz'
  device        text,                           -- 'mobile' | 'desktop' | 'tablet'
  props         jsonb       not null default '{}'  -- {"quizId":"abc","score":7,"seconds":412}
);
create index on analytics.events (app, name, occurred_at);
create index on analytics.events (user_id, occurred_at);
```

### Example rows

| app | name | user_id | occurred_at | props |
|---|---|---|---|---|
| quiz-app | signup_completed | ck9…a1 | 2026-12-05 10:02 | `{"method":"code"}` |
| quiz-app | quiz_started | ck9…a1 | 10:05 | `{"quizId":"q1"}` |
| quiz-app | quiz_submitted | ck9…a1 | 10:12 | `{"quizId":"q1","score":7,"seconds":412}` |

### How much space it takes

- One event is about 0.5 KB with its indexes. At 1,000 events a day that's
  roughly 180 MB a year.
- Supabase's free tier allows 500 MB for the whole database, app included.
  So the package includes a **retention setting** (default 12 months) that
  deletes older events, optionally after rolling them up into daily totals.

### When more than one app uses it

| Setup | How | When to choose it |
|---|---|---|
| **Each app stores its own** (default) | Events go to the app's own database | Apps are separate products; nothing extra to run |
| **One shared analytics database** | Set `ANALYTICS_DATABASE_URL` in each app to the same database. The `app` column tells the apps apart | Reports across all apps in one place |

Switching from the first setup to the second is a configuration change, not
a code change.

### Privacy built into how it's stored

- No email, name or phone number in events. `user_id` is the internal id,
  so analytics data can't be read on its own as personal details.
- No raw IP addresses; only the device type is kept.
- Deleting someone's analytics data is a single query:
  `delete from analytics.events where user_id = $1`.

## Open question

Who will read this data, and what will they decide from it? That decides
whether the package needs a built-in admin dashboard or whether SQL views
(or a free tool like Metabase) are enough to start with.
