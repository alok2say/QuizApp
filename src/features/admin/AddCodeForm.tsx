'use client'

import { useState } from 'react'
import { generateCode } from '@/lib/accessCodes/codes'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAdminRequest } from './useAdminRequest'

export function AddCodeForm() {
  const { send, pending, error } = useAdminRequest()
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [added, setAdded] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setAdded(null)
    if (await send('/api/admin/codes', { method: 'POST', body: { code, password } })) {
      setAdded(code.trim().toUpperCase())
      setCode('')
      setPassword('')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="new-code">Code</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="new-code"
              autoComplete="off"
              spellCheck={false}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button type="button" variant="outline" onClick={() => setCode(generateCode())}>
              Generate
            </Button>
          </div>
        </Field>
        <Field>
          <FieldLabel htmlFor="new-code-password">Password</FieldLabel>
          <Input
            id="new-code-password"
            autoComplete="off"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Adding…' : 'Add code'}
        </Button>
        {added && (
          <p role="status" className="text-sm text-muted-foreground">
            Added {added}.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </form>
  )
}
