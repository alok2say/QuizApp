import { PageSkeleton } from '@/ui'

// Quiz list: a card per quiz. The (list) route group keeps this off
// take / result / leaderboard, which would otherwise show list shapes.
export default function Loading() {
  return <PageSkeleton layout="list" />
}
