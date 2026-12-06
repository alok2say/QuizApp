import { browserEvent, defineEvents, z } from '@alok2say/analytics'

// Every event the quiz app records. Rules: thing_action names, ids and short
// labels only, never personal data (no email, name, phone or typed text).
// Only browserEvent(...) entries may come from the browser.
// Changing one in use: add details as .optional(); new meaning → new name.
const method = z.enum(['open', 'code'])
const loginMethod = z.enum(['email', 'code'])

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

  // the path only: query strings and fragments can carry personal values
  page_viewed: browserEvent(z.object({ path: z.string().max(512).transform((p) => p.split(/[?#]/)[0]) })),
})

export type QuizEvents = typeof events
