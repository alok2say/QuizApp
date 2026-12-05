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

## Event catalog

### Events to record

Server events are recorded in the API route where the action actually
happens, so they can't be blocked or faked. Browser events are sent from the
page.

| Event | When | Recorded in | Details (`props`) |
|---|---|---|---|
| `signup_completed` | Account created | Server: `api/signup`, `api/signup/code` | `method: 'open' \| 'code'`, `ownPassword: boolean` (code sign-up only) |
| `signup_failed` | Sign-up refused | Server: same routes | `method`, `reason: 'code_mismatch' \| 'code_used' \| 'rate_limited' \| 'email_exists' \| 'invalid'` |
| `login_succeeded` | Logged in | Server: `lib/credentials.ts` | `method: 'email' \| 'code'` |
| `login_failed` | Login refused | Server: same | `method`, `reason: 'mismatch' \| 'rate_limited'` (never the email or code that was typed) |
| `quiz_started` | New attempt created | Server: `api/quizzes/[id]/start` | `quizId`, `attemptNumber` |
| `quiz_resumed` | Unfinished attempt reopened | Server: same | `quizId`, `attemptId` |
| `quiz_submitted` | Attempt submitted | Server: `api/attempts/[id]/submit` | `quizId`, `attemptId`, `score`, `maxScore`, `seconds`, `trigger: 'manual' \| 'timer'` |
| `library_doc_opened` | PDF opened | Server: `library/[slug]` page | `slug` |
| `profile_updated` | Details saved | Server: `api/profile` | `fields: ['name','mobile',…]`: *which* fields changed, never their values |
| `password_changed` | Password changed | Server: `api/profile/password` | none (a failed attempt adds `reason: 'wrong_current'`) |
| `page_viewed` | Any page shown | Browser: page-view hook | `path`, `referrer` (same site only) |
| `leaderboard_viewed` | Leaderboard opened | Browser | `quizId` |

**Deliberately not recorded:**

- **Each answer as it's chosen.** It's high volume and already saved in
  `AttemptAnswer`.
- **"Quiz abandoned".** That's worked out in a report: started, never
  submitted, older than the time limit.
- **Anything already in the database**, such as current scores and the
  leaderboard. Reports join to those tables.

`maxScore` and `trigger` assume the submit route can tell how the attempt
ended. Confirm that when building it.

### Format

**Naming:** `thing_action`, snake_case, with the action in the past tense
(`quiz_submitted`, not `submitQuiz` or `QuizSubmit`). Names never change once
they're in use, because old rows keep the old name.

**Every event has two parts:**

```jsonc
{
  // envelope: the package fills this in, the same for every event and every app
  "app": "quiz-app",
  "name": "quiz_submitted",
  "userId": "ck9…a1",          // internal id, or null
  "anonymousId": "a7f…",       // set for visitors who aren't logged in
  "sessionId": "s_91c…",
  "occurredAt": "2026-12-05T10:12:04Z",
  "path": "/quizzes/q1/take/t9",
  "device": "mobile",
  // props: only what is specific to this event, checked against its definition
  "props": { "quizId": "q1", "attemptId": "t9", "score": 7, "maxScore": 10, "seconds": 412, "trigger": "manual" }
}
```

**Rules for `props`:**

- They're flat and small: ids, numbers, short labels.
- No personal data: no emails, names, phone numbers or free text people type.
- Fixed choices are enums, such as `reason` and `method`, so reports can group
  by them.

**The event list is code.** Each app has one file that defines every event it
can send:

```ts
// src/analytics/events.ts (in the quiz app)
import { defineEvents, z } from '@yourorg/analytics'

export const events = defineEvents({
  quiz_started:   z.object({ quizId: z.string(), attemptNumber: z.number().int() }),
  quiz_submitted: z.object({
    quizId: z.string(), attemptId: z.string(),
    score: z.number(), maxScore: z.number(), seconds: z.number(),
    trigger: z.enum(['manual', 'timer']),
  }),
  login_failed:   z.object({ method: z.enum(['email', 'code']), reason: z.enum(['mismatch', 'rate_limited']) }),
  // …the rest of the list above
})

export const { track } = createAnalytics({ app: 'quiz-app', events, destinations: [postgres(), console()] })
```

That one file gives three protections:

- **Typos are caught before the app runs.** `track('quiz_submited', …)` and a
  missing `score` both show as TypeScript errors.
- **Bad data is dropped while it runs.** An event whose details don't match
  is logged as a warning and not stored, and the app carries on.
- **The file documents itself.** It is the full list of what the app records.

### Adding a new event later

Example: recording when someone downloads a PDF.

1. **Define it.** Add one line to `events.ts`:
   ```ts
   library_doc_downloaded: z.object({ slug: z.string() }),
   ```
2. **Send it.** Call it where the action happens:
   ```ts
   track('library_doc_downloaded', { slug }, { userId: user?.id })
   ```
3. **Ship it.** No database change is needed, because every event goes into
   the same table and the details are stored as JSON.
4. **Report on it.** Query by name:
   ```sql
   select props->>'slug' as doc, count(*)
   from analytics.events
   where name = 'library_doc_downloaded'
   group by 1 order by 2 desc;
   ```

**Changing an event that's already in use:**

| Change | What to do |
|---|---|
| Add a detail | Add it as **optional** (`.optional()`), so old rows without it still read correctly |
| Remove a detail | Stop sending it and leave it optional in the definition. Old rows keep it |
| Change what it means, or its type | Make a **new event name** (for example `quiz_submitted_v2`, or a clearer new name) and stop sending the old one, so old and new rows never get mixed in one report |
| Stop recording an event | Remove the `track` call and mark it in `events.ts` with a `/** @deprecated */` comment, so it's still documented for old data |

Each new app does the same thing: install the package, write its own
`events.ts`, and call `track`. The table, the envelope and the rules stay the
same.

## Open question

Who will read this data, and what will they decide from it? That decides
whether the package needs a built-in admin dashboard or whether SQL views
(or a free tool like Metabase) are enough to start with.
