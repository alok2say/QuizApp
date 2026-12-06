'use client'

import { useEffect, useRef } from 'react'
import { PdfReader } from '@alok2say/pdf-reader/react'
import { getBrowserTracker } from '@alok2say/analytics/browser'
import { createReadingTracker } from '@/lib/library/readingTracker'

type Reading = ReturnType<typeof createReadingTracker>

// The PDF viewer plus reading analytics (pdf_opened / pdf_progress /
// pdf_closed / pdf_load_failed). Only the slug and page numbers are sent.
export function TrackedPdfReader({ slug, src, style }: { slug: string; src: string; style?: React.CSSProperties }) {
  // created on mount (browser only); the viewer's callbacks fire after that
  const reading = useRef<Reading | null>(null)

  useEffect(() => {
    const tracker = getBrowserTracker()
    const r = createReadingTracker({ slug, track: tracker.track, flush: tracker.flushOnLeave })
    reading.current = r
    const onVisibility = () => (document.visibilityState === 'hidden' ? r.hidden() : r.visible())
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', r.left)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', r.left)
      // moving to another page inside the app
      r.left()
      reading.current = null
    }
  }, [slug])

  return (
    <PdfReader
      src={src}
      style={style}
      onLoad={({ pageCount }) => reading.current?.loaded(pageCount)}
      onPageChange={({ page }) => reading.current?.pageChanged(page)}
      onError={({ kind }) => reading.current?.failed(kind)}
    />
  )
}
