import { safeCallbackUrl } from '@/lib/safeRedirect'
import { signupMode, signupPath } from '@/lib/signupMode'
import { LoginForm } from '@/features/auth/LoginForm'

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { callbackUrl, created } = await searchParams

  return (
    <LoginForm
      callbackUrl={safeCallbackUrl(typeof callbackUrl === 'string' ? callbackUrl : null)}
      justCreated={created === '1'}
      signupHref={signupPath(signupMode())}
    />
  )
}
