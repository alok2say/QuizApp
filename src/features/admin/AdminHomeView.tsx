import { Suspense, use } from 'react'
import Link from 'next/link'
import { ChartColumn, KeyRound, ListChecks, type LucideIcon } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AdminOverview } from '@/lib/admin/loadOverview'
import { STATS_TTL_MS, type HealthStatus } from '@/lib/admin/overview'
import { formatDate, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { IconBadge, Page, PageHeader, PageSkeleton, type Tone } from '@/ui'
import { AdminRefreshBody, AdminRefreshProvider, RefreshStatsButton } from './RefreshStatsButton'

const STATUS: Record<HealthStatus, { word: string; dot: string }> = {
  ok: { word: 'OK', dot: 'bg-success' },
  warn: { word: 'Needs attention', dot: 'bg-warning' },
  down: { word: 'Down', dot: 'bg-destructive' },
}

// Admin home: the way into every admin tool, plus how the platform is doing
export function AdminHomeView({ overview }: { overview: AdminOverview }) {
  const { cards, health, platform, summary, statsAsOf } = overview
  const unavailable = 'count unavailable'
  const tools: { href: string; title: string; text: string; count: string; icon: LucideIcon; tone: Tone }[] = [
    {
      href: '/admin/quizzes',
      title: 'Manage Quizzes',
      text: 'Create, edit and delete quizzes.',
      count: cards ? `${cards.quizzes} ${cards.quizzes === 1 ? 'quiz' : 'quizzes'}` : unavailable,
      icon: ListChecks,
      tone: 'indigo',
    },
    {
      href: '/admin/codes',
      title: 'Manage Codes',
      text: 'Add, import, revoke and release access codes.',
      count: cards ? `${cards.codesUsed} of ${cards.codesTotal} used` : unavailable,
      icon: KeyRound,
      tone: 'teal',
    },
    {
      href: '/admin/users',
      title: 'User Analytics',
      text: 'Find a user and see everything they did.',
      count: cards ? `${cards.users} registered ${cards.users === 1 ? 'user' : 'users'}` : unavailable,
      icon: ChartColumn,
      tone: 'sky',
    },
  ]

  return (
    <AdminRefreshProvider>
      <Page width="wide">
      <PageHeader
        title="Admin"
        description={
          <>
            {"Manage the platform and see how it's doing." +
              // the counts, usage and summary come from memory; say how old they are
              (statsAsOf ? ` Numbers from ${formatTime(statsAsOf)}, refreshed every ${STATS_TTL_MS / 60_000} minutes.` : '')}{' '}
            <RefreshStatsButton />
          </>
        }
      />

      <AdminRefreshBody>
        <ul className="mb-10 grid gap-4 md:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool.href}>
              <Link
                href={tool.href}
                className="block h-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <Card className="h-full transition-colors hover:bg-muted">
                  <CardHeader className="gap-4">
                    <IconBadge icon={tool.icon} tone={tool.tone} />
                    <CardTitle>
                      <h2 className="text-xl">{tool.title}</h2>
                    </CardTitle>
                    <CardDescription>{tool.text}</CardDescription>
                    <p className="text-sm font-medium tabular-nums">{tool.count}</p>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          ))}
        </ul>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Platform health</h2>
              </CardTitle>
              <CardDescription>Checked when this page loaded.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3 sm:grid-cols-3">
                {health.map((check) => (
                  <li key={check.name} className="flex items-start gap-3 rounded-lg border p-3">
                    <span aria-hidden="true" className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', STATUS[check.status].dot)} />
                    <div className="min-w-0">
                      <p className="font-medium">
                        {check.name}: <span className="font-normal">{STATUS[check.status].word}</span>
                      </p>
                      <p className="text-sm text-muted-foreground break-words">{check.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Usage</h2>
              </CardTitle>
              <CardDescription>Active means logged in and did something. Days are counted in IST.</CardDescription>
            </CardHeader>
            <CardContent>
              {platform || cards ? (
                <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                  {platform && (
                    <>
                      <Tile label="DAU" value={String(platform.dau)} note="active today" />
                      <Tile label="MAU" value={String(platform.mau)} note="active in 30 days" />
                      <Tile label="DAU/MAU" value={platform.mau ? `${Math.round((platform.dau / platform.mau) * 100)}%` : '—'} note="how often they return" />
                    </>
                  )}
                  {cards && <Tile label="Registered users" value={String(cards.users)} note={`+${cards.usersNew7d} this week`} />}
                  {platform && (
                    <Tile
                      label="Visitors"
                      value={String(platform.visitorsTotal)}
                      note={`${platform.visitors30d} in 30 days · browsers, since ${platform.firstEventAt ? formatDate(platform.firstEventAt) : 'tracking began'}`}
                    />
                  )}
                </dl>
              ) : null}
              {!platform && <p className="mt-4 text-sm text-muted-foreground">Usage numbers are unavailable: analytics can&apos;t be read right now.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Executive summary</h2>
              </CardTitle>
              <CardDescription>The last 7 days compared with the 7 days before.</CardDescription>
            </CardHeader>
            <CardContent>
              {summary ? (
                <ul className="grid list-disc gap-2 pl-5">
                  {summary.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">The summary is unavailable: analytics can&apos;t be read right now.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </AdminRefreshBody>
    </Page>
    </AdminRefreshProvider>
  )
}

// Used when the numbers aren't in memory: the skeleton goes out at once and
// the page streams in when they arrive. When they are in memory the page
// renders AdminHomeView directly, so there's no skeleton and no wait.
export function AdminHomeStreamed({ overview }: { overview: Promise<AdminOverview> }) {
  return (
    <Suspense fallback={<PageSkeleton width="wide" layout="grid" />}>
      <AdminHomeWhenRead overview={overview} />
    </Suspense>
  )
}

function AdminHomeWhenRead({ overview }: { overview: Promise<AdminOverview> }) {
  return <AdminHomeView overview={use(overview)} />
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg border p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>
    </div>
  )
}
