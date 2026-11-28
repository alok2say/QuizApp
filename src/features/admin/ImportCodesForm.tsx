'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAdminRequest } from './useAdminRequest'

type Summary = { added: number; skipped: string[]; invalid: { line: number; reason: string }[] }

// "Added 48. Skipped 2 already on the list: ABC1, XYZ9. 1 row invalid: line 7 (missing password)."
export function summarize({ added, skipped, invalid }: Summary): string {
  const parts = [`Added ${added}.`]
  if (skipped.length) parts.push(`Skipped ${skipped.length} already on the list: ${skipped.join(', ')}.`)
  if (invalid.length) {
    const lines = invalid.map((row) => (row.line ? `line ${row.line} (${row.reason.toLowerCase()})` : row.reason))
    parts.push(`${invalid.length} ${invalid.length === 1 ? 'row' : 'rows'} invalid: ${lines.join(', ')}.`)
  }
  return parts.join(' ')
}

export function ImportCodesForm() {
  const { send, pending, error } = useAdminRequest()
  const [file, setFile] = useState<File | null>(null)
  const [summary, setSummary] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file) return
    // React clears currentTarget once the handler awaits, so keep the form now
    const form = e.currentTarget
    setSummary(null)
    const result = await send('/api/admin/codes/import', { method: 'POST', body: { csv: await file.text() } })
    if (result) {
      setSummary(summarize(result as Summary))
      form.reset()
      setFile(null)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor="codes-csv">CSV file</FieldLabel>
        <Input
          id="codes-csv"
          type="file"
          accept=".csv,text/csv"
          required
          aria-describedby="codes-csv-help"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <FieldDescription id="codes-csv-help">
          Header <code>code,password</code>, one code per row, up to 2,000 rows.
        </FieldDescription>
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending || !file}>
          {pending ? 'Uploading…' : 'Upload CSV'}
        </Button>
        {summary && (
          <p role="status" className="text-sm text-muted-foreground">
            {summary}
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
