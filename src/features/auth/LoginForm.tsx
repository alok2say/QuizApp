'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { withCallbackUrl } from '@/lib/safeRedirect'
import { limitedMessage, MESSAGES } from '@/lib/accessCodes/messages'
import Link from 'next/link'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Page } from '@/ui'

// callbackUrl arrives already sanitized by the server page
export function LoginForm({
  callbackUrl,
  justCreated,
  signupHref,
}: {
  callbackUrl: string
  justCreated: boolean
  signupHref: string
}) {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const result = await signIn('credentials', {
      identifier,
      password,
      redirect: false,
    })

    setSubmitting(false)

    if (result?.error) {
      const limited = result.error.match(/^RATE_LIMITED:(\d+)$/)
      setError(limited ? limitedMessage(Number(limited[1])) : MESSAGES.loginFailed)
      return
    }

    router.push(callbackUrl)
    router.refresh()
  }

  return (
    <Page width="narrow">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
          </CardTitle>
          <CardDescription>Pick up where you left off.</CardDescription>
        </CardHeader>
        <CardContent>
          {justCreated && (
            <Alert role="status" className="mb-6">
              <CircleCheck />
              <AlertDescription>Account created. Log in to start.</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="login-identifier">Email or code</FieldLabel>
                <Input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="login-password">Password</FieldLabel>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              {error && (
                <Alert variant="destructive">
                  <CircleAlert />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? 'Logging in…' : 'Log in'}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter className="justify-center text-muted-foreground">
          <p>
            New here?{' '}
            <Link className="text-foreground underline underline-offset-4" href={withCallbackUrl(signupHref, callbackUrl)}>
              Create an account
            </Link>
          </p>
        </CardFooter>
      </Card>
    </Page>
  )
}
