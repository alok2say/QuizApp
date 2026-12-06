import { Skeleton } from '@/components/ui/skeleton'
import { Page } from './Page'

type Layout = 'list' | 'grid' | 'cards' | 'table' | 'reader'

// Shown by a route's loading.tsx while the server renders the page, so a
// click changes the screen at once. Shapes only: the shapes are hidden from
// screen readers, which hear "Loading…" once.
export function PageSkeleton({
  width = 'default',
  layout = 'list',
  bodyOnly = false,
}: {
  width?: React.ComponentProps<typeof Page>['width']
  layout?: Layout
  // just the shapes, for under a page header that stays on screen
  bodyOnly?: boolean
}) {
  if (bodyOnly && layout !== 'reader') {
    return (
      <div role="status">
        <span className="sr-only">Loading…</span>
        <div aria-hidden="true">
          <Shapes layout={layout} />
        </div>
      </div>
    )
  }

  if (layout === 'reader') {
    // matches DocumentView: the reader fills the window under the header
    return (
      <main className="flex flex-1 flex-col" role="status">
        <span className="sr-only">Loading…</span>
        <div aria-hidden="true" className="relative min-h-96 flex-1">
          <Skeleton className="absolute inset-4" />
        </div>
      </main>
    )
  }

  return (
    <Page width={width}>
      <div role="status">
        <span className="sr-only">Loading…</span>
        <div aria-hidden="true">
          <div className="mb-8 space-y-3">
            <Skeleton className="h-9 w-56 max-w-full" />
            <Skeleton className="h-5 w-96 max-w-full" />
          </div>
          <Shapes layout={layout} />
        </div>
      </div>
    </Page>
  )
}

function Shapes({ layout }: { layout: Exclude<Layout, 'reader'> }) {
  if (layout === 'grid') return <GridShapes />
  if (layout === 'cards') return <CardShapes />
  if (layout === 'table') return <TableShapes />
  return <ListShapes />
}

function ListShapes() {
  return (
    <div className="grid gap-4">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-28 w-full rounded-xl" />
      ))}
    </div>
  )
}

function GridShapes() {
  return (
    <>
      <div className="mb-10 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-44 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </>
  )
}

// matches LibraryListView: a card per document, two columns from small screens
function CardShapes() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-44 rounded-xl" />
      ))}
    </div>
  )
}

function TableShapes() {
  return (
    <div className="space-y-3 rounded-xl border p-4">
      <Skeleton className="h-8 w-full" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}
