import { PageSkeleton } from '@/ui'

// Library list: a card per document, two columns. The (list) route group
// keeps this off library/[slug], which would otherwise show list shapes
// while a document opens.
export default function Loading() {
  return <PageSkeleton layout="cards" />
}
