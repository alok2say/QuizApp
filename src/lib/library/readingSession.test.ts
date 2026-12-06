import { describe, expect, test } from 'vitest'
import { startReadingSession } from './readingSession'

const T0 = 1_000_000
const session = (pageCount: number, startPage = 1) => startReadingSession({ slug: 'doc', pageCount, startPage, now: T0 })

describe('reading session milestones', () => {
  test('each of 25 / 50 / 75 / 100 % is sent once, the first time it is reached', () => {
    const s = session(8)
    expect(s.pageChanged(2)).toEqual([{ name: 'pdf_progress', props: { slug: 'doc', percent: 25, page: 2, pageCount: 8 } }])
    expect(s.pageChanged(3)).toEqual([])
    expect(s.pageChanged(2)).toEqual([])
    // jumping ahead sends every milestone passed on the way
    expect(s.pageChanged(8).map((e) => e.props.percent)).toEqual([50, 75, 100])
    expect(s.pageChanged(8)).toEqual([])
  })

  test('milestones already passed at the starting page are not re-sent', () => {
    const s = session(8, 6)
    expect(s.pageChanged(6)).toEqual([])
    expect(s.pageChanged(8).map((e) => e.props.percent)).toEqual([100])
  })

  test('out-of-range pages are ignored', () => {
    const s = session(8)
    expect(s.pageChanged(0)).toEqual([])
    expect(s.pageChanged(99)).toEqual([])
    expect(s.close(T0 + 1000)!.props).toMatchObject({ furthestPage: 1, pagesViewed: 1 })
  })
})

describe('reading session summary', () => {
  test('reached the last page: completed', () => {
    const s = session(8)
    s.pageChanged(4)
    s.pageChanged(8)
    expect(s.close(T0 + 252_400)).toEqual({
      name: 'pdf_closed',
      props: { slug: 'doc', pageCount: 8, furthestPage: 8, pagesViewed: 3, percent: 100, seconds: 252, status: 'completed' },
    })
  })

  test('moved past page 1 but not to the end: in_progress', () => {
    const s = session(22)
    s.pageChanged(2)
    s.pageChanged(3)
    expect(s.close(T0 + 60_000)!.props).toMatchObject({ furthestPage: 3, pagesViewed: 3, percent: 14, status: 'in_progress' })
  })

  test('never left page 1: opened', () => {
    expect(session(8).close(T0 + 5_000)!.props).toMatchObject({ furthestPage: 1, pagesViewed: 1, percent: 13, status: 'opened' })
  })

  test('a one-page document is completed as soon as it opens', () => {
    expect(session(1).close(T0 + 5_000)!.props).toMatchObject({ status: 'completed', percent: 100 })
  })

  test('closing twice sends one summary', () => {
    const s = session(8)
    expect(s.close(T0 + 1000)).not.toBeNull()
    expect(s.close(T0 + 2000)).toBeNull()
    expect(s.pageChanged(5)).toEqual([])
  })

  test('reading time is capped at 2 hours per session', () => {
    expect(session(8).close(T0 + 5 * 3600_000)?.props.seconds).toBe(7200)
  })
})
