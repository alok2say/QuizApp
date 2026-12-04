'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import Link from 'next/link'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { readErrorBody } from '@/lib/errorBody'
import { withCallbackUrl } from '@/lib/safeRedirect'
import { normalizeCode } from '@/lib/accessCodes/codes'
import { codeSignupLoginPassword } from '@/lib/signupMode'
import { logInAfterCodeSignup } from '@/lib/accessCodes/autoLogin'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Page } from '@/ui'

const EMPTY_PROFILE = { email: '', name: '', mobile: '', institution: '', password: '' }

// Two steps: prove you hold a code (step 1), then create the account (step 2).
// The server re-checks the code on the final submit, so step 1 only gates the form.
// openSignup: the deployment also allows sign-up without a code (SIGNUP_MODE=open)
export function CodeSignupForm({ callbackUrl, openSignup }: { callbackUrl: string; openSignup: boolean }) {
  const router = useRouter()
  const [step, setStep] = useState<'code' | 'profile'>('code')
  const [code, setCode] = useState('')
  const [codePassword, setCodePassword] = useState('')
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [passwordChoice, setPasswordChoice] = useState<'keep' | 'own'>('keep')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)

  const field = (name: keyof typeof EMPTY_PROFILE) => ({
    value: profile[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setProfile({ ...profile, [name]: e.target.value }),
  })

  async function post(url: string, body: object) {
    setError(null)
    setSubmitting(true)
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    setSubmitting(false)
    if (!res.ok) {
      const errorBody = await readErrorBody(res)
      setError(errorBody?.error ?? `Something went wrong (server error ${res.status}). Try again.`)
    }
    return res.ok
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault()
    if (await post('/api/signup/code/check', { code, password: codePassword })) setStep('profile')
  }

  async function createAccount(e: React.FormEvent) {
    e.preventDefault()
    const { password, ...details } = profile
    const ok = await post('/api/signup/code', {
      code,
      codePassword,
      ...details,
      ...(passwordChoice === 'own' ? { password } : {}),
    })
    if (!ok) return

    // They just proved the code, so log them in with it instead of asking again
    setLoggingIn(true)
    const loggedIn = await logInAfterCodeSignup(
      signIn,
      code,
      codeSignupLoginPassword(passwordChoice, codePassword, password),
    )
    if (loggedIn) {
      router.push(callbackUrl)
      router.refresh()
      return
    }
    // rare (e.g. rate limited): the account exists, so fall back to the login page
    setLoggingIn(false)
    const loginUrl = withCallbackUrl('/login', callbackUrl)
    router.push(`${loginUrl}${loginUrl.includes('?') ? '&' : '?'}created=1`)
  }

  function startOver() {
    setStep('code')
    setCode('')
    setCodePassword('')
    setProfile(EMPTY_PROFILE)
    setPasswordChoice('keep')
    setError(null)
  }

  const errorAlert = error && (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  )

  return (
    <Page width="narrow">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl font-semibold tracking-tight">
              {step === 'code' ? 'Sign up with a code' : 'Create your account'}
            </h1>
          </CardTitle>
          <CardDescription>
            {step === 'code'
              ? 'Enter the code and password you were given.'
              : 'Only the email is required. You can log in with your email or your code.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 'code' ? (
            <form onSubmit={checkCode}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="code">Code</FieldLabel>
                  <Input
                    id="code"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="code-password">Password</FieldLabel>
                  <Input
                    id="code-password"
                    type="password"
                    autoComplete="off"
                    required
                    value={codePassword}
                    onChange={(e) => setCodePassword(e.target.value)}
                  />
                </Field>
                {errorAlert}
                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? 'Checking…' : 'Continue'}
                </Button>
              </FieldGroup>
            </form>
          ) : (
            <form onSubmit={createAccount}>
              <FieldGroup>
                <Alert role="status">
                  <CircleCheck />
                  <AlertDescription>Code {normalizeCode(code)} accepted.</AlertDescription>
                </Alert>
                <Field>
                  <FieldLabel htmlFor="signup-email">Email</FieldLabel>
                  <Input id="signup-email" type="email" autoComplete="email" required {...field('email')} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="signup-name">Username (optional)</FieldLabel>
                  <Input id="signup-name" autoComplete="nickname" maxLength={60} {...field('name')} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="signup-mobile">Mobile number (optional)</FieldLabel>
                  <Input id="signup-mobile" type="tel" autoComplete="tel" {...field('mobile')} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="signup-institution">Institution (optional)</FieldLabel>
                  <Input id="signup-institution" autoComplete="organization" maxLength={120} {...field('institution')} />
                </Field>
                <Field>
                  <FieldLabel id="password-choice-label">Login password</FieldLabel>
                  <RadioGroup
                    aria-labelledby="password-choice-label"
                    value={passwordChoice}
                    onValueChange={(value) => setPasswordChoice(value === 'own' ? 'own' : 'keep')}
                  >
                    <label className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="keep" />
                      Keep the code&apos;s password
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="own" />
                      Set my own
                    </label>
                  </RadioGroup>
                </Field>
                {passwordChoice === 'own' && (
                  <Field>
                    <FieldLabel htmlFor="signup-password">New password</FieldLabel>
                    <Input
                      id="signup-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      aria-describedby="signup-password-help"
                      {...field('password')}
                    />
                    <FieldDescription id="signup-password-help">At least 8 characters</FieldDescription>
                  </Field>
                )}
                {errorAlert}
                <Button type="submit" size="lg" className="w-full" disabled={submitting || loggingIn}>
                  {loggingIn ? 'Logging you in…' : submitting ? 'Creating account…' : 'Create account'}
                </Button>
                <Button type="button" variant="ghost" onClick={startOver}>
                  Use another code
                </Button>
              </FieldGroup>
            </form>
          )}
        </CardContent>
        {openSignup && (
          <CardFooter className="justify-center text-muted-foreground">
            <p>
              No code?{' '}
              <Link className="text-foreground underline underline-offset-4" href={withCallbackUrl('/signup', callbackUrl)}>
                Sign up without one
              </Link>
            </p>
          </CardFooter>
        )}
      </Card>
    </Page>
  )
}
