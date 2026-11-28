'use client'

import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useAdminRequest } from './useAdminRequest'

// Revoke for an unused code, Release for a used one; both behind a confirm
export function CodeActions({ id, code, claimedByEmail }: { id: string; code: string; claimedByEmail: string | null }) {
  const { send, pending, error } = useAdminRequest()
  const [open, setOpen] = useState(false)
  const used = claimedByEmail !== null

  async function confirm() {
    setOpen(false)
    await (used
      ? send(`/api/admin/codes/${id}/release`, { method: 'POST' })
      : send(`/api/admin/codes/${id}`, { method: 'DELETE' }))
  }

  return (
    <div className="flex flex-col items-end">
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger
          render={<Button variant="ghost" size="sm" className={used ? undefined : 'text-destructive'} disabled={pending} />}
        >
          {pending ? 'Working…' : used ? 'Release' : 'Revoke'}
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{used ? `Release ${code}?` : `Revoke ${code}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {used
                ? `${claimedByEmail} will no longer be able to log in with this code. Their email login keeps working. Only release a code so the same person can claim it again.`
                : 'The code is deleted and can no longer be used to sign up.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant={used ? 'default' : 'destructive'} onClick={confirm}>
              {used ? 'Release' : 'Revoke'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
