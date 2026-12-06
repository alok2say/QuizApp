# PDF reading analytics — design (approved 2026-12-06)

**Goal:** per user, record PDF reading: which PDF, how far, when, and a
status; admins see it on the user's activity page.

The installed viewer (`@alok2say/pdf-reader` 0.1.0) already gives the React
callbacks `onLoad({ pageCount })`, `onPageChange({ page, pageCount })` and
`onError({ kind, message })`, so the viewer itself doesn't change.

## Events (browser, `browserEvent`)

| Event | When | Details |
|---|---|---|
| `pdf_opened` | the PDF finished loading | `slug`, `pageCount` |
| `pdf_progress` | first time in a session the reader reaches 25 / 50 / 75 / 100 % of pages (≤ 4 per session) | `slug`, `percent`, `page`, `pageCount` |
| `pdf_closed` | the session ends: another page, tab closed, or tab hidden | `slug`, `pageCount`, `furthestPage`, `pagesViewed`, `percent`, `seconds`, `status` |
| `pdf_load_failed` | the PDF couldn't load | `slug`, `kind` (`wasm`, `document`, `timeout`) |

- **Completed (decided: option a):** the reader reached the last page.
- **Status:** `opened` (never left page 1), `in_progress`, `completed`;
  `failed` comes from `pdf_load_failed`.
- **Session:** from load until the reader leaves the document or hides the
  tab; coming back starts a new session. `seconds` counts only that
  session (capped at 2 h), so sums across sessions are correct.
  Milestones already passed at the session's starting page are not
  re-sent.
- Milestones are a safety net: if a phone kills the tab before the
  summary is sent, the furthest milestone is still recorded.

## Admin

The user's activity page gets **Library progress**: one row per document
(title, status, furthest page / total and %, total reading time, last
read), plus plain-words lines in the activity list.

## Privacy

Only the slug and page numbers; nothing typed, nothing from the PDF.
