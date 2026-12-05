import { describe, expect, test, vi } from 'vitest'
import { consoleDestination } from './console'

describe('consoleDestination', () => {
  test('prints one line per event', async () => {
    const log = vi.fn()
    await consoleDestination({ log }).send([
      {
        id: 'e1',
        app: 'quiz-app',
        name: 'quiz_submitted',
        userId: 'u1',
        anonymousId: null,
        sessionId: null,
        occurredAt: new Date('2026-12-05T10:12:04Z'),
        path: null,
        device: null,
        props: { score: 7 },
      },
    ])
    expect(log).toHaveBeenCalledWith('[analytics] 2026-12-05T10:12:04.000Z quiz-app quiz_submitted user=u1 {"score":7}')
  })
})
