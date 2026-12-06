import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { UserSummary } from '@alok2say/analytics'
import { EVENT_GROUPS, RANGES, type Range } from '@/lib/admin/activityFilters'
import { formatDate, formatDateTime, formatDuration } from '@/lib/format'
import type { QuizHistoryItem } from '@/lib/profile/history'
import type { ReadingRow } from '@/lib/library/readingProgress'
import { BackLink, EmptyState, Page, PageHeader } from '@/ui'

export type ActivityItem = {
  id: string
  at: string
  iso: string
  label: string
  beforeSignup: boolean
  device: string | null
}

type Props = {
  user: { id: string; email: string; name: string | null; createdAt: Date; institution: string | null }
  signupMethod: 'code' | 'open' | null
  summary: UserSummary
  history: QuizHistoryItem[]
  filters: { type: string; range: Range }
  items: ActivityItem[]
  olderHref: string | null
  reading: ReadingRow[]
}

const TYPE_LABEL: Record<string, string> = {
  all: 'All events',
  signup: 'Sign-up',
  login: 'Login',
  quiz: 'Quizzes',
  library: 'Library',
  profile: 'Profile',
  pages: 'Page views',
}
const RANGE_LABEL: Record<Range, string> = { '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', all: 'All time' }
const READING = {
  completed: { label: 'Completed', variant: 'default' },
  in_progress: { label: 'In progress', variant: 'secondary' },
  opened: { label: 'Opened', variant: 'outline' },
  failed: { label: "Couldn't load", variant: 'destructive' },
} as const
const SELECT = 'h-9 rounded-md border bg-background px-3 text-sm'

// Admin-only: everything recorded for one user. Times are IST.
export function UserActivityView({ user, signupMethod, summary, history, filters, items, olderHref, reading }: Props) {
  const counts = summary.countsByName ?? {}
  const started = (counts.quiz_started ?? 0) + (counts.quiz_resumed ?? 0)
  const submitted = counts.quiz_submitted ?? 0

  return (
    <Page width="wide">
      <BackLink href="/admin/users">User analytics</BackLink>
      <PageHeader
        title={user.name ?? user.email}
        description={[
          user.name ? user.email : null,
          `joined ${formatDate(user.createdAt)}`,
          signupMethod === 'code' ? 'code sign-up' : signupMethod === 'open' ? 'email sign-up' : null,
          user.institution,
        ]
          .filter(Boolean)
          .join(' · ')}
      />

      <dl className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile label="Last seen" value={summary.lastSeen ? formatDateTime(summary.lastSeen) : '—'} />
        <Tile label="Active days" value={String(summary.activeDays ?? 0)} />
        <Tile label="Quizzes started / submitted" value={`${started} / ${submitted}`} />
        <Tile label="Events recorded" value={String(summary.totalEvents ?? 0)} />
      </dl>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Quiz progress</h2>
            </CardTitle>
            <CardDescription>From the quiz attempts, the same as the user sees on their profile.</CardDescription>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <EmptyState>No quiz attempts yet.</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quiz</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Attempts</TableHead>
                    <TableHead className="text-right">Best score</TableHead>
                    <TableHead>Last attempted</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((h) => (
                    <TableRow key={h.quizId}>
                      <TableCell className="font-medium whitespace-normal">{h.title}</TableCell>
                      <TableCell>
                        <Badge variant={h.status === 'completed' ? 'default' : 'secondary'}>
                          {h.status === 'completed' ? 'Completed' : 'In progress'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{h.attempts}</TableCell>
                      <TableCell className="text-right tabular-nums">{h.bestScore ?? '—'}</TableCell>
                      <TableCell>{formatDate(h.lastAttemptedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Library progress</h2>
            </CardTitle>
            <CardDescription>PDF reading, all sessions. Completed means they reached the last page.</CardDescription>
          </CardHeader>
          <CardContent>
            {reading.length === 0 ? (
              <EmptyState>No PDFs read yet.</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Furthest page</TableHead>
                    <TableHead className="text-right">Reading time</TableHead>
                    <TableHead className="text-right">Sessions</TableHead>
                    <TableHead>Last read</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reading.map((r) => (
                    <TableRow key={r.slug}>
                      <TableCell className="font-medium whitespace-normal">{r.title}</TableCell>
                      <TableCell>
                        <Badge variant={READING[r.status].variant}>{READING[r.status].label}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.furthestPage > 0 ? `${r.furthestPage} / ${r.pageCount} (${r.percent}%)` : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatDuration(r.seconds)}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.sessions}</TableCell>
                      <TableCell>{formatDate(r.lastReadAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Activity</h2>
            </CardTitle>
            <CardDescription>Newest first. Times are India time (IST).</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <form action={`/admin/users/${user.id}/activity`} className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-sm">
                Event type
                <select name="type" defaultValue={filters.type} className={SELECT}>
                  {['all', ...Object.keys(EVENT_GROUPS)].map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABEL[t] ?? t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                Period
                <select name="range" defaultValue={filters.range} className={SELECT}>
                  {(Object.keys(RANGES) as Range[]).map((r) => (
                    <option key={r} value={r}>
                      {RANGE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" variant="outline">
                Apply
              </Button>
            </form>

            {items.length === 0 ? (
              <EmptyState>Nothing recorded for these filters.</EmptyState>
            ) : (
              <ol className="divide-y">
                {items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
                    <time dateTime={item.iso} className="w-44 shrink-0 text-sm text-muted-foreground tabular-nums">
                      {item.at}
                    </time>
                    <span className="min-w-0 flex-1 break-words">{item.label}</span>
                    <span className="flex gap-2">
                      {item.beforeSignup && <Badge variant="outline">before sign-up (same browser)</Badge>}
                      {item.device && <Badge variant="secondary">{item.device}</Badge>}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {olderHref && (
              <div>
                <Link href={olderHref} className={buttonVariants({ variant: 'outline' })}>
                  Load older
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Page>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
