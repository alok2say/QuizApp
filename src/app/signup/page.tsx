import { redirect } from 'next/navigation'
import { safeCallbackUrl, withCallbackUrl } from '@/lib/safeRedirect'
import { signupMode, signupPath } from '@/lib/signupMode'
import { SignupForm } from '@/features/auth/SignupForm'

export default async function SignupPage({ searchParams }: PageProps<'/signup'>) {
  const { callbackUrl: rawCallbackUrl } = await searchParams
  const callbackUrl = safeCallbackUrl(typeof rawCallbackUrl === 'string' ? rawCallbackUrl : null)

  if (signupMode() === 'code') redirect(withCallbackUrl(signupPath('code'), callbackUrl))

  return <SignupForm callbackUrl={callbackUrl} />
}
