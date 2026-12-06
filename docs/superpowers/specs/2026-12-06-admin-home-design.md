# Admin home (`/admin`) — design (approved 2026-12-06)

**Purpose:** one place where an admin sees how the platform is doing and
reaches every admin tool.

## Three big buttons (whole card tappable, live count, one column on phones)

| Card | Goes to | Count |
|---|---|---|
| Manage Quizzes | `/admin/quizzes` | number of quizzes |
| Manage Codes | `/admin/codes` | used of total codes |
| User Analytics | `/admin/users` | registered users |

## Platform health (checked when the page loads; decided: at-load only)

| Check | Green | Amber | Red |
|---|---|---|---|
| Database | answers in < 500 ms | slower | doesn't answer |
| Analytics | last event < 24 h ago | older, or none yet | tables can't be read |
| Analytics schema | all migrations applied | migrations waiting | — |

A failed check doesn't stop the rest of the page loading.

## Usage numbers (days in IST)

- **DAU:** logged-in users with any activity since midnight IST today.
- **MAU:** logged-in users with activity in the last 30 days; plus DAU/MAU.
- **Registered users:** total from `User`, and new in the last 7 days.
- **Visitors:** distinct browsers (`an_aid`), total and last 30 days,
  labelled "browsers, since <first event date>".

## Executive summary (last 7 days vs the 7 before, fixed rules, no AI)

Sign-ups (code vs email), quizzes started / submitted / completion rate /
average score, most-taken quiz, most-opened library document, refused
logins and how many were rate-limited. Empty lines say so plainly.

## Navigation

Header: Admin / Codes / Users → one **Admin** link to `/admin`, highlighted
on every `/admin/...` page. Each admin page gets "← Admin".

## Where the code goes

Generic numbers (active users, visitors, event counts per window, most
common values of a detail, sums of numeric details, analytics health) in
`@alok2say/analytics`; quiz-specific lines, the database check, card counts
and wording in the quiz app.

## Approaches

1. **Compute on page load** — chosen: a handful of indexed queries at this
   traffic, always current.
2. Pre-computed daily totals via a scheduled job — only worth it with far
   more data; needs a scheduler.

## Not included

Uptime history, error rates, charts.
