# Profile + Contact Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native).

**Goal:** `/profile` (details, password change, quiz history, log out) and `/contact`; header shows "Logged in as <email>".
**Architecture:** logic in `src/lib/profile/`, thin routes in `src/app`, views in `src/features/profile` and `src/features/contact`.
**Tech Stack:** Next.js 16, NextAuth 4, Prisma 7, Zod 4, Vitest 4 (node env).
**Spec:** `docs/superpowers/specs/2026-12-05-profile-contact-design.md`

## Global Constraints
- Field rules copied from `profileSchema` (username ≤ 60, institution ≤ 120, mobile 7–15 digits); test mocks `as never`.

## Review Focus
- Blank field on save → stored as null, not ignored.
- Wrong current password → 400, no update; same new as current → 400.
- `/profile` logged out → redirect to `/login?callbackUrl=/profile`.
- Quiz retaken and in progress → status In progress, best score still from the earlier submit.
- A long email in the header doesn't overflow on a phone.

### Task 1: Profile logic (`src/lib/profile/`)
- `details.ts`: `detailsSchema` (name, mobile, institution — from profileSchema), `getProfile(userId)` → `{email,name,mobile,institution} | null`, `updateDetails(userId, data)` writes `?? null`.
- `password.ts`: `passwordChangeSchema` {currentPassword, newPassword, confirmPassword}; `changePassword(userId, current, next)` → `'ok' | 'wrong-current'`.
- `history.ts`: `summarizeHistory(rows)` (pure) + `getQuizHistory(userId)`.
- Tests first for each. Commit.

### Task 2: API routes + session email + protection
- `PATCH /api/profile`, `POST /api/profile/password` (401 without session; 400 with first issue message). Route tests.
- `getCurrentUser` returns `email`; middleware matcher adds `/profile/:path*`; `/contact` public. Commit.

### Task 3: Views + pages + header
- `features/profile/ProfileView` (DetailsForm, PasswordForm, QuizHistory, SignOutButton), `features/contact/ContactView`; `app/profile/page.tsx`, `app/contact/page.tsx`; header shows Contact + "Logged in as". tsc + lint + tests; browser check. Commit.

### Task 4: Docs — NAVIGATION.md, LEARNING_LOG.md. Commit.
