import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { getUserForAdmin, quizTitles } from '@/lib/admin/users'
import { activityHref, parseActivityFilters } from '@/lib/admin/activityFilters'
import { analyticsReader } from '@/lib/analytics/reader'
import { describeEvent } from '@/lib/analytics/describe'
import { getQuizHistory } from '@/lib/profile/history'
import { PDF_EVENTS, summarizeReading } from '@/lib/library/readingProgress'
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
  const filters = parseActivityFilters(await searchParams)

  // every read starts at once; the 404 and bad-cursor checks come after
  const rest = Promise.all([
    analyticsReader.getUserSummary(id),
    analyticsReader.getUserEvents(id, { names: ['signup_completed'], limit: 1 }),
    getQuizHistory(id),
    allPdfEvents(id),
  ])
  // until it is awaited below: a failure there must not crash the process
  rest.catch(() => {})
  const [user, page] = await Promise.all([getUserForAdmin(id), firstPage(id, filters)])
  if (!user) notFound()
  // a tampered or stale cursor: back to the first page with the same filters
  if (!page) redirect(activityHref(id, { ...filters, cursor: null }))

  const [[summary, signup, history, pdfEvents], titles] = await Promise.all([
    rest,
    quizTitles(page.events.flatMap((e) => (typeof e.props.quizId === 'string' ? [e.props.quizId] : []))),
  ])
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
      reading={summarizeReading(pdfEvents)}
    />
  )
}

// One page of the activity list; null when the cursor in the address is bad
async function firstPage(userId: string, filters: ReturnType<typeof parseActivityFilters>) {
  try {
    return await analyticsReader.getUserEvents(userId, { names: filters.names, from: filters.from, cursor: filters.cursor, limit: 50 })
  } catch (error) {
    if (error instanceof Error && /cursor/i.test(error.message)) return null
    throw error
  }
}

// Every PDF event for this user, 200 at a time (at most 1,000: plenty at this
// traffic; the summary needs all of them, not one page)
async function allPdfEvents(userId: string) {
  const all: Awaited<ReturnType<typeof analyticsReader.getUserEvents>>['events'] = []
  let cursor: string | null = null
  for (let i = 0; i < 5; i++) {
    const page = await analyticsReader.getUserEvents(userId, { names: [...PDF_EVENTS], limit: 200, cursor })
    all.push(...page.events)
    cursor = page.nextCursor
    if (!cursor) break
  }
  return all
}
