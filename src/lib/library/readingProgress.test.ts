import { describe, expect, test } from 'vitest'
import { summarizeReading } from './readingProgress'

const at = (h: number) => new Date(Date.UTC(2026, 11, 6, h))
const ev = (name: string, props: Record<string, unknown>, h: number) => ({ name, props, occurredAt: at(h) })

describe('summarizeReading', () => {
  test('one row per document: furthest page, total time, sessions, last read; newest first', () => {
    const rows = summarizeReading([
      ev('pdf_opened', { slug: 'cardiology-chap-2', pageCount: 8 }, 1),
      ev('pdf_progress', { slug: 'cardiology-chap-2', percent: 50, page: 4, pageCount: 8 }, 1),
      ev('pdf_closed', { slug: 'cardiology-chap-2', pageCount: 8, furthestPage: 4, pagesViewed: 4, percent: 50, seconds: 120, status: 'in_progress' }, 1),
      ev('pdf_opened', { slug: 'cardiology-chap-2', pageCount: 8 }, 3),
      ev('pdf_closed', { slug: 'cardiology-chap-2', pageCount: 8, furthestPage: 6, pagesViewed: 3, percent: 75, seconds: 60, status: 'in_progress' }, 3),
      ev('pdf_opened', { slug: 'cardio-algo', pageCount: 22 }, 2),
    ])
    expect(rows).toEqual([
      { slug: 'cardiology-chap-2', title: 'Cardiology, chapter 2', status: 'in_progress', furthestPage: 6, pageCount: 8, percent: 75, seconds: 180, sessions: 2, lastReadAt: at(3) },
      { slug: 'cardio-algo', title: 'Cardiology algorithms', status: 'opened', furthestPage: 1, pageCount: 22, percent: 5, seconds: 0, sessions: 1, lastReadAt: at(2) },
    ])
  })

  test('reaching the last page in any session makes it completed', () => {
    const [row] = summarizeReading([
      ev('pdf_opened', { slug: 'cardiology-chap-2', pageCount: 8 }, 1),
      ev('pdf_progress', { slug: 'cardiology-chap-2', percent: 100, page: 8, pageCount: 8 }, 1),
    ])
    expect(row).toMatchObject({ status: 'completed', furthestPage: 8, percent: 100 })
  })

  test('a milestone without a summary (tab killed) still counts', () => {
    const [row] = summarizeReading([
      ev('pdf_opened', { slug: 'cardio-algo', pageCount: 22 }, 1),
      ev('pdf_progress', { slug: 'cardio-algo', percent: 50, page: 11, pageCount: 22 }, 1),
    ])
    expect(row).toMatchObject({ status: 'in_progress', furthestPage: 11 })
  })

  test('only failures: failed; a failure after a good read keeps the reading status', () => {
    const failedOnly = summarizeReading([ev('pdf_load_failed', { slug: 'cardio-algo', kind: 'timeout' }, 1)])
    expect(failedOnly[0]).toMatchObject({ status: 'failed', furthestPage: 0, percent: 0, sessions: 0 })
    const mixed = summarizeReading([
      ev('pdf_opened', { slug: 'cardio-algo', pageCount: 22 }, 1),
      ev('pdf_load_failed', { slug: 'cardio-algo', kind: 'timeout' }, 2),
    ])
    expect(mixed[0]).toMatchObject({ status: 'opened', lastReadAt: at(2) })
  })

  test('a document no longer in the library keeps its slug as the title', () => {
    expect(summarizeReading([ev('pdf_opened', { slug: 'old-doc', pageCount: 3 }, 1)])[0]).toMatchObject({ title: 'old-doc', pageCount: 3 })
  })

  test('other events are ignored', () => {
    expect(summarizeReading([ev('quiz_started', { quizId: 'q1' }, 1)])).toEqual([])
  })
})
