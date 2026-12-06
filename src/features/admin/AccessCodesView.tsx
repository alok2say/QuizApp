'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { CodeRow } from '@/lib/accessCodes/admin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BackLink, EmptyState, Page, PageHeader } from '@/ui'
import { AddCodeForm } from './AddCodeForm'
import { CodeActions } from './CodeActions'
import { ImportCodesForm } from './ImportCodesForm'
import { formatDate } from '@/lib/format'

const FILTERS = ['All', 'Unused', 'Used'] as const

export function AccessCodesView({ codes }: { codes: CodeRow[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  const [search, setSearch] = useState('')

  const used = codes.filter((row) => row.claimedBy).length
  const query = search.trim().toLowerCase()
  const shown = codes.filter(
    (row) =>
      (filter === 'All' || (filter === 'Used') === Boolean(row.claimedBy)) &&
      (!query || row.code.toLowerCase().includes(query) || row.claimedBy?.email.toLowerCase().includes(query)),
  )

  return (
    <Page width="wide">
      <BackLink href="/admin">Admin</BackLink>
      <PageHeader
        title="Access codes"
        description={`${codes.length - used} unused · ${used} used. A code lets one person sign up at /signup/code.`}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Add a code</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AddCodeForm />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Upload a list</h2>
            </CardTitle>
            <CardDescription>Codes already on the list are skipped.</CardDescription>
          </CardHeader>
          <CardContent>
            <ImportCodesForm />
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="codes-heading" className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="codes-heading" className="text-lg font-semibold">
            Codes
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Show" className="flex gap-1">
              {FILTERS.map((name) => (
                <Button
                  key={name}
                  size="sm"
                  variant={filter === name ? 'secondary' : 'ghost'}
                  aria-pressed={filter === name}
                  onClick={() => setFilter(name)}
                >
                  {name}
                </Button>
              ))}
            </div>
            <Input
              type="search"
              aria-label="Search by code or email"
              placeholder="Search code or email"
              className="w-56"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {codes.length === 0 && <EmptyState>No codes yet. Add one or upload a list.</EmptyState>}
        {codes.length > 0 && shown.length === 0 && <EmptyState>No codes match.</EmptyState>}

        {shown.length > 0 && (
          <Card className="py-0">
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Code</TableHead>
                    <TableHead>Status</TableHead>
                    {/* on phones the action sits under the status instead (see the status cell) */}
                    <TableHead className="hidden pr-4 text-right sm:table-cell">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="pl-4 font-mono">{row.code}</TableCell>
                      <TableCell className="pr-4 whitespace-normal sm:pr-2">
                        {row.claimedBy ? (
                          <span className="flex flex-wrap items-center gap-2">
                            <Badge>Used</Badge>
                            <span className="text-muted-foreground">
                              by{' '}
                              <Link href={`/admin/users/${row.claimedBy.id}/activity`} className="text-foreground underline underline-offset-4">
                                {row.claimedBy.name ? `${row.claimedBy.name} (${row.claimedBy.email})` : row.claimedBy.email}
                              </Link>
                              {row.claimedAt && ` on ${formatDate(new Date(row.claimedAt))}`}
                            </span>
                          </span>
                        ) : (
                          <Badge variant="outline">Unused</Badge>
                        )}
                        <div className="mt-1 flex sm:hidden">
                          <CodeActions id={row.id} code={row.code} claimedByEmail={row.claimedBy?.email ?? null} />
                        </div>
                      </TableCell>
                      <TableCell className="hidden pr-4 text-right sm:table-cell">
                        <CodeActions id={row.id} code={row.code} claimedByEmail={row.claimedBy?.email ?? null} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </section>
    </Page>
  )
}
