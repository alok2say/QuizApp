import { PageSkeleton } from '@/ui'

// User activity: slow (several analytics reads), so it gets a skeleton.
// Fast pages don't; see docs/LEARNING_LOG.md "Pruning loading screens".
export default function Loading() {
  return <PageSkeleton width="wide" layout="table" />
}
