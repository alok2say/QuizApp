'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'

// The PDF viewer is most of this page's JavaScript (about 1.7 MB of the
// page's 2.2 MB). Loaded on its own after the page has shown, so the header
// and the page work before the viewer has downloaded. Browser only: it
// renders nothing useful on the server anyway.
export const LazyPdfReader = dynamic(() => import('./TrackedPdfReader').then((m) => m.TrackedPdfReader), {
  ssr: false,
  loading: ReaderPlaceholder,
})

// Fills the reader's box, like the viewer will
function ReaderPlaceholder() {
  return (
    <div role="status" className="absolute inset-0">
      <span className="sr-only">Loading the document…</span>
      <Skeleton aria-hidden="true" className="absolute inset-4" />
    </div>
  )
}
