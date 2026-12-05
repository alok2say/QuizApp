'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { readErrorBody } from '@/lib/errorBody'
import { FormStatus } from './FormStatus'

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' }

// The stored password is a hash, so it can only be shown masked.
// A new one needs the current one; the server checks it.
export function PasswordForm() {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)

  const field = (name: keyof typeof EMPTY) => ({
    id: `password-${name}`,
    type: 'password',
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [name]: e.target.value }),
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (!res.ok) {
        const body = await readErrorBody(res)
        setError(body?.error ?? `Something went wrong (server error ${res.status}). Try again.`)
        return
      }
      setValues(EMPTY)
      setOpen(false)
      setDone(true)
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  if (!open)
    return (
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="password-masked">Password</FieldLabel>
          <Input id="password-masked" type="password" value="••••••••" readOnly disabled />
        </Field>
        <FormStatus error={null} success={done ? 'Your password is changed.' : null} />
        <div>
          <Button type="button" variant="outline" onClick={() => { setDone(false); setOpen(true) }}>
            Change password
          </Button>
        </div>
      </FieldGroup>
    )

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="password-currentPassword">Current password</FieldLabel>
          <Input autoComplete="current-password" required {...field('currentPassword')} />
        </Field>
        <Field>
          <FieldLabel htmlFor="password-newPassword">New password</FieldLabel>
          <Input autoComplete="new-password" required {...field('newPassword')} />
          <FieldDescription>
            At least 8 characters. If you log in with an access code, the code uses this password too.
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="password-confirmPassword">New password again</FieldLabel>
          <Input autoComplete="new-password" required {...field('confirmPassword')} />
        </Field>
        <FormStatus error={error} success={null} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Changing…' : 'Change password'}
          </Button>
          <Button type="button" variant="ghost" disabled={saving} onClick={() => { setOpen(false); setValues(EMPTY); setError(null) }}>
            Cancel
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
