'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { readErrorBody } from '@/lib/errorBody'

// Sends one admin request, then refreshes the server-rendered list.
// Returns the parsed JSON body on success, null on failure (error is set).
export function useAdminRequest() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(url: string, init: { method: 'POST' | 'DELETE'; body?: object }) {
    setPending(true)
    setError(null)
    const res = await fetch(url, {
      method: init.method,
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
    })
    setPending(false)

    if (!res.ok) {
      const body = await readErrorBody(res)
      setError(body?.error ?? `Something went wrong (server error ${res.status}).`)
      return null
    }
    router.refresh()
    return (await res.json()) as unknown
  }

  return { send, pending, error }
}
