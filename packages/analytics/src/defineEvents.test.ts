import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import { defineEvents } from './defineEvents'

describe('defineEvents', () => {
  test('returns the definitions it was given', () => {
    const events = { quiz_started: z.object({ quizId: z.string() }) }
    expect(defineEvents(events)).toBe(events)
  })

  test.each(['QuizStarted', 'quizStarted', 'quiz', 'quiz-started', 'quiz_started_', '_quiz_started', 'quiz__started', 'quiz_2'])(
    'rejects a name that is not snake_case thing_action: %s',
    (name) => {
      expect(() => defineEvents({ [name]: z.object({}) })).toThrow(/snake_case/)
    },
  )

  test('accepts multi-word names and versions', () => {
    expect(() =>
      defineEvents({ library_doc_opened: z.object({}), quiz_submitted_v2: z.object({}) }),
    ).not.toThrow()
  })
})
