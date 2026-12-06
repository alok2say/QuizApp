import Link from 'next/link'
import { Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { AdminUserRow } from '@/lib/admin/users'
import { formatDate } from '@/lib/format'
import { BackLink, EmptyState, Page, PageHeader } from '@/ui'

export function UsersView({ query, users }: { query: string; users: AdminUserRow[] }) {
  return (
    <Page width="wide">
      <BackLink href="/admin">Admin</BackLink>
      <PageHeader title="User analytics" description="Find a user by email to see their activity." />

      {/* a plain GET form: the search lives in the address, no script needed */}
      <form action="/admin/users" role="search" className="mb-6 flex flex-wrap gap-2">
        <label htmlFor="user-search" className="sr-only">
          Search by email
        </label>
        <Input id="user-search" name="q" type="search" defaultValue={query} placeholder="Search by email…" className="max-w-sm" />
        <Button type="submit">
          <Search aria-hidden="true" />
          Search
        </Button>
      </form>

      <p className="mb-3 text-sm text-muted-foreground">
        {query ? `Users whose email contains "${query}" (up to 20)` : 'The 20 newest users'}
      </p>

      {users.length === 0 ? (
        <EmptyState>No users match.</EmptyState>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Username</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium break-all whitespace-normal">
                  {u.email} {u.role === 'ADMIN' && <Badge variant="secondary">Admin</Badge>}
                </TableCell>
                <TableCell className="whitespace-normal">{u.name ?? '—'}</TableCell>
                <TableCell>{formatDate(u.createdAt)}</TableCell>
                <TableCell className="text-right">
                  <Link href={`/admin/users/${u.id}/activity`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                    Activity
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Page>
  )
}
