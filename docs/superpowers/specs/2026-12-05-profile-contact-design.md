# Profile page + Contact us page — design (approved 2026-12-05)

## Intent
Logged-in users can see and edit their own account and see which quizzes they have
attempted. Every visitor can find (placeholder) contact details.

## Decided with the user
- **Contact us** (`/contact`, public): dummy details, built from the shared shadcn
  components (`src/components/ui`) and `src/ui`. A "Contact" link in the header.
- **Header when logged in:** "Logged in as <email>" replaces Log out and links to `/profile`.
- **Log out lives on the profile page only.**
- **"Username" is the account's `name`.** No new field.
- **Profile, section 1 — details:** email (read-only), username, mobile, institution
  (editable), password (shown masked; stored only as a hash so it cannot be displayed).
  Changing the password requires the current password.
- **Profile, section 2 — quiz history:** each attempted quiz, its completion status and
  the last attempted date.

## Calls I made (correct me)
- No message form on Contact (a form that sends nothing misleads). Cards: email, phone,
  address, hours + short FAQ.
- Details edits reuse sign-up's rules (username ≤ 60, institution ≤ 120, mobile 7–15
  digits). Clearing a field removes it.
- New password: ≥ 8 characters, not only spaces, must differ from the current one,
  typed twice. The page notes that a code login uses this same password.
- Quiz history: one row per quiz — status of the latest attempt (Completed / In progress),
  number of attempts, best submitted score, last attempted (latest start), newest first.
  Links to the quiz's leaderboard.
- `/profile` protected by middleware (redirect to login with callbackUrl) and re-checked
  in the page. Header email comes from the session (NextAuth already puts it in the JWT).
- Password change is not rate-limited (email login isn't either); it needs a live session.

## Approaches
1. **Dedicated API routes** (`PATCH /api/profile`, `POST /api/profile/password`) with
   client forms — **chosen**: matches every other form in the app (fetch + readErrorBody).
2. Server Actions — not used anywhere in this codebase yet; would be a new pattern.

## Non-goals
Changing email, a unique username, avatar, sending contact messages.
