import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate } from '@/lib/format'
import type { Profile } from '@/lib/profile/details'
import type { QuizHistoryItem } from '@/lib/profile/history'
import { EmptyState, Page, PageHeader } from '@/ui'
import { DetailsForm } from './DetailsForm'
import { PasswordForm } from './PasswordForm'
import { SignOutButton } from './SignOutButton'

const STATUS = {
  completed: { label: 'Completed', variant: 'default' },
  inProgress: { label: 'In progress', variant: 'secondary' },
} as const

export function ProfileView({ profile, history }: { profile: Profile; history: QuizHistoryItem[] }) {
  return (
    <Page>
      <PageHeader title="Your profile" description={`Logged in as ${profile.email}`} action={<SignOutButton />} />

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Account details</h2>
            </CardTitle>
            <CardDescription>Everything except your email can be edited.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-8">
            <DetailsForm profile={profile} />
            <PasswordForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Quiz history</h2>
            </CardTitle>
            <CardDescription>Quizzes you’ve attempted, most recent first.</CardDescription>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <EmptyState>
                No attempts yet.{' '}
                <Link href="/quizzes" className="underline underline-offset-4">
                  Pick a quiz
                </Link>
              </EmptyState>
            ) : (
              <QuizHistoryTable history={history} />
            )}
          </CardContent>
        </Card>
      </div>
    </Page>
  )
}

function QuizHistoryTable({ history }: { history: QuizHistoryItem[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Quiz</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Attempts</TableHead>
          <TableHead className="text-right">Best score</TableHead>
          <TableHead>Last attempted</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {history.map((item) => {
          const status = STATUS[item.status]
          return (
            <TableRow key={item.quizId}>
              <TableCell className="font-medium whitespace-normal">{item.title}</TableCell>
              <TableCell>
                <Badge variant={status.variant}>{status.label}</Badge>
              </TableCell>
              <TableCell className="text-right tabular-nums">{item.attempts}</TableCell>
              <TableCell className="text-right tabular-nums">{item.bestScore ?? '—'}</TableCell>
              <TableCell>
                <time dateTime={item.lastAttemptedAt.toISOString()}>{formatDate(item.lastAttemptedAt)}</time>
              </TableCell>
              <TableCell className="text-right">
                <Link
                  href={item.status === 'inProgress' ? '/quizzes' : `/quizzes/${item.quizId}/leaderboard`}
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  {item.status === 'inProgress' ? 'Resume' : 'Leaderboard'}
                </Link>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
