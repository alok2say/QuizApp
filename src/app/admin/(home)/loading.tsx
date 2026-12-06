import { PageSkeleton } from '@/ui'

// Admin home only (the (home) group keeps this off the other /admin pages).
// A skeleton holds the real content back ~300 ms once shown, so only pages
// slower than that get one; see docs/LEARNING_LOG.md "Pruning loading screens".
export default function Loading() {
  return <PageSkeleton width="wide" layout="grid" />
}
