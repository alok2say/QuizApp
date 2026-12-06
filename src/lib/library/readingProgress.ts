import { getDocument } from './catalog'
import { readingStatus, type ReadingStatus } from './readingSession'

export const PDF_EVENTS = ['pdf_opened', 'pdf_progress', 'pdf_closed', 'pdf_load_failed'] as const

export type ReadingRow = {
  slug: string
  title: string
  status: ReadingStatus | 'failed'
  furthestPage: number // 0 if it never loaded
  pageCount: number
  percent: number
  seconds: number // total reading time over all sessions
  sessions: number // times it loaded
  lastReadAt: Date
}

type PdfEvent = { name: string; props: Record<string, unknown>; occurredAt: Date }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

// One row per document from a user's PDF events (any order), newest first.
// Milestones count too, so a session whose summary never arrived still shows.
export function summarizeReading(events: PdfEvent[]): ReadingRow[] {
  const rows = new Map<string, ReadingRow>()
  for (const e of events) {
    if (!(PDF_EVENTS as readonly string[]).includes(e.name) || typeof e.props.slug !== 'string') continue
    const slug = e.props.slug
    const doc = getDocument(slug)
    const row =
      rows.get(slug) ??
      ({ slug, title: doc?.title ?? slug, status: 'failed', furthestPage: 0, pageCount: doc?.pageCount ?? 0, percent: 0, seconds: 0, sessions: 0, lastReadAt: e.occurredAt } satisfies ReadingRow)
    rows.set(slug, row)

    if (e.occurredAt > row.lastReadAt) row.lastReadAt = e.occurredAt
    if (!doc && num(e.props.pageCount) > row.pageCount) row.pageCount = num(e.props.pageCount)
    if (e.name === 'pdf_opened') {
      row.sessions += 1
      row.furthestPage = Math.max(row.furthestPage, 1)
    }
    if (e.name === 'pdf_progress') row.furthestPage = Math.max(row.furthestPage, num(e.props.page))
    if (e.name === 'pdf_closed') {
      row.furthestPage = Math.max(row.furthestPage, num(e.props.furthestPage))
      row.seconds += num(e.props.seconds)
    }
  }

  for (const row of rows.values()) {
    const furthest = Math.min(row.furthestPage, row.pageCount || row.furthestPage)
    row.furthestPage = furthest
    row.percent = row.pageCount > 0 ? Math.round((furthest / row.pageCount) * 100) : 0
    row.status = furthest === 0 ? 'failed' : readingStatus(furthest, row.pageCount)
  }
  return [...rows.values()].sort((a, b) => b.lastReadAt.getTime() - a.lastReadAt.getTime())
}
