import { safeCallbackUrl } from '@/lib/safeRedirect'
import { signupMode } from '@/lib/signupMode'
import { CodeSignupForm } from '@/features/auth/CodeSignupForm'

export default async function CodeSignupPage({ searchParams }: PageProps<'/signup/code'>) {
  const { callbackUrl } = await searchParams

  return (
    <CodeSignupForm
      callbackUrl={safeCallbackUrl(typeof callbackUrl === 'string' ? callbackUrl : null)}
      openSignup={signupMode() === 'open'}
    />
  )
}
