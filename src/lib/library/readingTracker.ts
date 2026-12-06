import { startReadingSession } from './readingSession'

type Track = (name: string, props: Record<string, unknown>) => void
type FailureKind = 'wasm' | 'document' | 'timeout'

// Wires the viewer's callbacks and the tab's visibility to reading sessions.
// Plain logic so it can be tested; TrackedPdfReader connects it to the page.
//   loaded → pdf_opened, session starts at the current page
//   pageChanged → pdf_progress milestones
//   hidden / left → pdf_closed (then flushed at once: the tab may be going away)
//   visible → a new session from the current page
export function createReadingTracker({
  slug,
  track,
  flush,
  now = () => Date.now(),
}: {
  slug: string
  track: Track
  flush: () => void
  now?: () => number
}) {
  let pageCount = 0
  let currentPage = 1
  let left = false
  let session: ReturnType<typeof startReadingSession> | null = null

  const begin = () => {
    if (pageCount > 0 && !left && !session) session = startReadingSession({ slug, pageCount, startPage: currentPage, now: now() })
  }
  const end = () => {
    const summary = session?.close(now())
    session = null
    if (summary) {
      track(summary.name, summary.props)
      flush()
    }
  }

  return {
    loaded(count: number) {
      if (left || pageCount > 0) return
      pageCount = count
      track('pdf_opened', { slug, pageCount })
      begin()
    },
    pageChanged(page: number) {
      currentPage = page
      for (const event of session?.pageChanged(page) ?? []) track(event.name, event.props)
    },
    failed(kind: FailureKind) {
      track('pdf_load_failed', { slug, kind: ['wasm', 'document', 'timeout'].includes(kind) ? kind : 'document' })
    },
    hidden: end,
    visible: begin,
    left() {
      end()
      left = true
    },
  }
}
