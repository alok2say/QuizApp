'use client'

import { useTransition } from 'react'
import { RefreshCw } from 'lucide-react'
import { refreshAdminStats } from '@/lib/admin/refreshStats'
import { cn } from '@/lib/utils'

// "Refresh now" beside the "Numbers from …" line: reads every number again.
// A plain button, not a form: it sits inside the header's <p>, where a
// <form> isn't allowed.
export function RefreshStatsButton() {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => refreshAdminStats())}
      className="inline-flex items-center gap-1 align-baseline font-medium text-foreground underline underline-offset-4 hover:text-brand disabled:opacity-60"
    >
      <RefreshCw aria-hidden="true" className={cn('size-3.5 self-center', pending && 'animate-spin motion-reduce:animate-none')} />
      {pending ? 'Refreshing…' : 'Refresh now'}
    </button>
  )
}
