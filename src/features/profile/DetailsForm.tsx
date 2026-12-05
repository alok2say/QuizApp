'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { readErrorBody } from '@/lib/errorBody'
import type { Profile } from '@/lib/profile/details'
import { FormStatus } from './FormStatus'

type Editable = { name: string; mobile: string; institution: string }

export function DetailsForm({ profile }: { profile: Profile }) {
  const router = useRouter()
  const initial: Editable = { name: profile.name ?? '', mobile: profile.mobile ?? '', institution: profile.institution ?? '' }
  const [values, setValues] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const changed = (Object.keys(values) as (keyof Editable)[]).some((key) => values[key] !== initial[key])

  const field = (name: keyof Editable) => ({
    id: `profile-${name}`,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setSaved(false)
      setValues({ ...values, [name]: e.target.value })
    },
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (!res.ok) {
        const body = await readErrorBody(res)
        setError(body?.error ?? `Something went wrong (server error ${res.status}). Try again.`)
        return
      }
      setSaved(true)
      router.refresh()
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="profile-email">Email</FieldLabel>
          <Input id="profile-email" type="email" value={profile.email} readOnly disabled />
          <FieldDescription>Your email can’t be changed.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="profile-name">Username</FieldLabel>
          <Input autoComplete="name" maxLength={60} {...field('name')} />
        </Field>
        <Field>
          <FieldLabel htmlFor="profile-mobile">Phone number</FieldLabel>
          <Input type="tel" autoComplete="tel" {...field('mobile')} />
        </Field>
        <Field>
          <FieldLabel htmlFor="profile-institution">Institution</FieldLabel>
          <Input autoComplete="organization" maxLength={120} {...field('institution')} />
        </Field>
        <FormStatus error={error} success={saved ? 'Your details are saved.' : null} />
        <div>
          <Button type="submit" disabled={saving || !changed}>
            {saving ? 'Saving…' : 'Save details'}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
