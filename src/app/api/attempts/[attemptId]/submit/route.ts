import { z } from 'zod'
import { getCurrentUser } from '@/lib/session'
import { submitAttempt } from '@/lib/quiz/attempts'
import { record } from '@/lib/analytics'

const submitSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string(),
      selectedOptionIds: z.array(z.string()),
    }),
  ),
  // set by the quiz page when its countdown submits; analytics only
  trigger: z.enum(['manual', 'timer']).catch('manual').default('manual'),
})

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) {
    return Response.json({ error: 'Not authenticated.' }, { status: 401 })
  }

  const json = await request.json()
  const parsed = submitSchema.safeParse(json)
  if (!parsed.success) {
    return Response.json({ error: 'Invalid submission body.' }, { status: 400 })
  }

  const { attemptId } = await params
  const result = await submitAttempt(attemptId, user.id, parsed.data.answers)

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status })
  }

  const { quizId, score, maxScore, seconds } = result
  record('quiz_submitted', { quizId, attemptId, score, maxScore, seconds, trigger: parsed.data.trigger }, { userId: user.id })
  return Response.json({ score, maxScore }, { status: 200 })
}
