import { browserEvent, defineEvents, z } from '@alok2say/analytics'
import { getDocument } from '@/lib/library/catalog'

// Every event the quiz app records. Rules: thing_action names, ids and short
// labels only, never personal data (no email, name, phone or typed text).
// Only browserEvent(...) entries may come from the browser.
// Changing one in use: add details as .optional(); new meaning → new name.
const method = z.enum(['open', 'code'])
const loginMethod = z.enum(['email', 'code'])
// a library document's slug; anything else (a forged request) is refused
const slug = z.string().max(100).refine((value) => getDocument(value) !== null, 'Not a library document')
const pageCount = z.number().int().min(1).max(10_000)
const page = z.number().int().min(1).max(10_000)

export const events = defineEvents({
  signup_completed: z.object({ method, ownPassword: z.boolean().optional() }),
  signup_failed: z.object({
    method,
    reason: z.enum(['code_mismatch', 'code_used', 'rate_limited', 'email_exists', 'invalid']),
  }),
  login_succeeded: z.object({ method: loginMethod }),
  login_failed: z.object({ method: loginMethod, reason: z.enum(['mismatch', 'rate_limited']) }),

  quiz_started: z.object({ quizId: z.string(), attemptId: z.string() }),
  quiz_resumed: z.object({ quizId: z.string(), attemptId: z.string() }),
  quiz_submitted: z.object({
    quizId: z.string(),
    attemptId: z.string(),
    score: z.number(),
    maxScore: z.number(),
    seconds: z.number().int(),
    trigger: z.enum(['manual', 'timer']),
  }),
  leaderboard_viewed: z.object({ quizId: z.string() }),

  library_doc_opened: z.object({ slug: z.string() }),

  profile_updated: z.object({ fields: z.array(z.enum(['name', 'mobile', 'institution'])).min(1) }),
  password_changed: z.object({}),
  password_change_failed: z.object({ reason: z.enum(['wrong_current']) }),

  // PDF reading, from the viewer in the browser. A session runs from load until
  // the reader leaves the document or hides the tab. Completed = reached the last page.
  pdf_opened: browserEvent(z.object({ slug, pageCount })),
  pdf_progress: browserEvent(
    z.object({ slug, percent: z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]), page, pageCount }),
  ),
  pdf_closed: browserEvent(
    z.object({
      slug,
      pageCount,
      furthestPage: page,
      pagesViewed: z.number().int().min(1).max(10_000),
      percent: z.number().int().min(0).max(100),
      seconds: z.number().int().min(0).max(7200),
      status: z.enum(['opened', 'in_progress', 'completed']),
    }),
  ),
  pdf_load_failed: browserEvent(z.object({ slug, kind: z.enum(['wasm', 'document', 'timeout']) })),

  // the path only: query strings and fragments can carry personal values
  page_viewed: browserEvent(z.object({ path: z.string().max(512).transform((p) => p.split(/[?#]/)[0]) })),
})

export type QuizEvents = typeof events
