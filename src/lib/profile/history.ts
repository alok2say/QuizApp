import { prisma } from '@/lib/prisma'

export type HistoryRow = {
  quizId: string
  quiz: { title: string }
  startedAt: Date
  submittedAt: Date | null
  score: number
}

export type QuizHistoryItem = {
  quizId: string
  title: string
  // the latest attempt's state: a retake not yet submitted is in progress
  status: 'completed' | 'inProgress'
  attempts: number
  // best over submitted attempts; null if none was submitted
  bestScore: number | null
  lastAttemptedAt: Date
}

// One row per quiz the user has attempted, most recently attempted first
export function summarizeHistory(rows: HistoryRow[]): QuizHistoryItem[] {
  const byQuiz = new Map<string, QuizHistoryItem>()
  const sorted = [...rows].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())

  for (const row of sorted) {
    const submittedScore = row.submittedAt ? row.score : null
    const item = byQuiz.get(row.quizId)
    if (!item) {
      byQuiz.set(row.quizId, {
        quizId: row.quizId,
        title: row.quiz.title,
        status: row.submittedAt ? 'completed' : 'inProgress',
        attempts: 1,
        bestScore: submittedScore,
        lastAttemptedAt: row.startedAt,
      })
      continue
    }
    item.attempts += 1
    if (submittedScore !== null && (item.bestScore === null || submittedScore > item.bestScore)) {
      item.bestScore = submittedScore
    }
  }
  return [...byQuiz.values()]
}

export async function getQuizHistory(userId: string): Promise<QuizHistoryItem[]> {
  const rows = await prisma.attempt.findMany({
    where: { userId },
    select: { quizId: true, quiz: { select: { title: true } }, startedAt: true, submittedAt: true, score: true },
  })
  return summarizeHistory(rows)
}
