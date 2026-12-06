// One reading session of a PDF: from load until the reader leaves the
// document or hides the tab. Pure (no browser, no React): the viewer
// component feeds it page changes and sends what it returns.

export type ReadingStatus = 'opened' | 'in_progress' | 'completed'

export type ProgressEvent = {
  name: 'pdf_progress'
  props: { slug: string; percent: 25 | 50 | 75 | 100; page: number; pageCount: number }
}

export type ClosedEvent = {
  name: 'pdf_closed'
  props: {
    slug: string
    pageCount: number
    furthestPage: number
    pagesViewed: number
    percent: number
    seconds: number
    status: ReadingStatus
  }
}

const MILESTONES = [25, 50, 75, 100] as const
const MAX_SECONDS = 2 * 60 * 60

// Completed means the reader reached the last page (decided 2026-12-06)
export function readingStatus(furthestPage: number, pageCount: number): ReadingStatus {
  if (furthestPage >= pageCount) return 'completed'
  return furthestPage > 1 ? 'in_progress' : 'opened'
}

export function startReadingSession({
  slug,
  pageCount,
  startPage = 1,
  now,
}: {
  slug: string
  pageCount: number
  startPage?: number
  now: number
}) {
  const viewed = new Set<number>()
  let furthest = 0
  let closed = false
  const reached = (page: number, m: number) => page * 100 >= m * pageCount
  const valid = (page: number) => Number.isInteger(page) && page >= 1 && page <= pageCount

  const first = valid(startPage) ? startPage : 1
  viewed.add(first)
  furthest = first
  // milestones passed at the start were sent in an earlier session (or skipped by a jump)
  const sent = new Set<number>(MILESTONES.filter((m) => reached(first, m)))

  return {
    pageChanged(page: number): ProgressEvent[] {
      if (closed || !valid(page)) return []
      viewed.add(page)
      furthest = Math.max(furthest, page)
      const newly = MILESTONES.filter((m) => !sent.has(m) && reached(furthest, m))
      newly.forEach((m) => sent.add(m))
      return newly.map((percent) => ({ name: 'pdf_progress', props: { slug, percent, page, pageCount } }))
    },

    // the summary, once; null if already closed
    close(at: number): ClosedEvent | null {
      if (closed) return null
      closed = true
      return {
        name: 'pdf_closed',
        props: {
          slug,
          pageCount,
          furthestPage: furthest,
          pagesViewed: viewed.size,
          percent: Math.round((furthest / pageCount) * 100),
          seconds: Math.min(Math.max(Math.floor((at - now) / 1000), 0), MAX_SECONDS),
          status: readingStatus(furthest, pageCount),
        },
      }
    },
  }
}
