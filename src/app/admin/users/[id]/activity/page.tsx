import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { getUserForAdmin, quizTitles } from '@/lib/admin/users'
import { activityHref, parseActivityFilters } from '@/lib/admin/activityFilters'
import { analyticsReader } from '@/lib/analytics/reader'
import { describeEvent } from '@/lib/analytics/describe'
import { getQuizHistory } from '@/lib/profile/history'
import { formatDateTime } from '@/lib/format'
import { UserActivityView } from '@/features/admin/UserActivityView'

export default async function UserActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const viewer = await getCurrentUser()
  if (!viewer) redirect('/login')
  // belt-and-suspenders: middleware already blocks non-admins on /admin/*
  if (viewer.role !== 'ADMIN') notFound()

  const { id } = await params
  const user = await getUserForAdmin(id)
  if (!user) notFound()

  const filters = parseActivityFilters(await searchParams)
  let page: Awaited<ReturnType<typeof analyticsReader.getUserEvents>> | null = null
  try {
    page = await analyticsReader.getUserEvents(id, { names: filters.names, from: filters.from, cursor: filters.cursor, limit: 50 })
  } catch (error) {
    if (!(error instanceof Error && /cursor/i.test(error.message))) throw error
  }
  // a tampered or stale cursor: back to the first page with the same filters
  if (!page) redirect(activityHref(id, { ...filters, cursor: null }))

  const [summary, signup, history] = await Promise.all([
    analyticsReader.getUserSummary(id),
    analyticsReader.getUserEvents(id, { names: ['signup_completed'], limit: 1 }),
    getQuizHistory(id),
  ])
  const titles = await quizTitles(page.events.flatMap((e) => (typeof e.props.quizId === 'string' ? [e.props.quizId] : [])))
  const method = signup.events[0]?.props.method

  return (
    <UserActivityView
      user={user}
      signupMethod={method === 'code' || method === 'open' ? method : null}
      summary={summary}
      history={history}
      filters={{ type: filters.type, range: filters.range }}
      items={page.events.map((e) => ({
        id: e.id,
        at: formatDateTime(e.occurredAt),
        iso: e.occurredAt.toISOString(),
        label: describeEvent(e, titles),
        beforeSignup: e.beforeSignup,
        device: e.device,
      }))}
      olderHref={page.nextCursor ? activityHref(id, { ...filters, cursor: page.nextCursor }) : null}
    />
  )
}
