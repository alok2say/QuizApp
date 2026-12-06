import { PageSkeleton } from '@/ui'

// PDF reader: fills the window, like DocumentView
export default function Loading() {
  return <PageSkeleton layout="reader" />
}
