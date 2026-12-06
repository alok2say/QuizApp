'use client'

import { createContext, useContext, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { refreshAdminStats } from '@/lib/admin/refreshStats'
import { cn } from '@/lib/utils'
import { PageSkeleton } from '@/ui'

type Refresh = { pending: boolean; refresh: () => void }
const RefreshContext = createContext<Refresh>({ pending: false, refresh: () => {} })

// "Refresh now" for the admin home: the server forgets its cached numbers,
// then the page is refreshed in place. Until the new page has arrived the
// body shows a skeleton; the title and the "Numbers from" line stay.
export function AdminRefreshProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const refresh = () =>
    startTransition(async () => {
      await refreshAdminStats()
      router.refresh()
    })
  return <RefreshContext.Provider value={{ pending, refresh }}>{children}</RefreshContext.Provider>
}

// Everything under the header: the skeleton while a refresh is running
export function AdminRefreshBody({ children }: { children: React.ReactNode }) {
  const { pending } = useContext(RefreshContext)
  return pending ? <PageSkeleton layout="grid" bodyOnly /> : <>{children}</>
}

// A plain button, not a form: it sits inside the header's <p>, where a
// <form> isn't allowed
export function RefreshStatsButton() {
  const { pending, refresh } = useContext(RefreshContext)
  return (
    <button
      type="button"
      disabled={pending}
      onClick={refresh}
      className="inline-flex items-center gap-1 align-baseline font-medium text-foreground underline underline-offset-4 hover:text-brand disabled:opacity-60"
    >
      <RefreshCw aria-hidden="true" className={cn('size-3.5 self-center', pending && 'animate-spin motion-reduce:animate-none')} />
      {pending ? 'Refreshing…' : 'Refresh now'}
    </button>
  )
}
