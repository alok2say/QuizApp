import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { Hexagon, NavLink } from '@/ui'
import { SignOutButton } from './SignOutButton'

// Rendered by the root layout on every page; the layout loads the user
// signupHref depends on the deployment's SIGNUP_MODE (open or code sign-up)
export function SiteHeader({ user, signupHref }: { user: { role: 'USER' | 'ADMIN' } | null; signupHref: string }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Hexagon className="size-7 bg-linear-to-br from-indigo to-sky" />
          DemoQuizApp
        </Link>
        <nav aria-label="Site" className="flex flex-wrap items-center gap-1">
          <NavLink href="/">Home</NavLink>
          <NavLink href="/library">PG Book Club</NavLink>
          <NavLink href="/quizzes">Quiz</NavLink>
          {user?.role === 'ADMIN' && (
            <>
              <NavLink href="/admin/quizzes">Admin</NavLink>
              <NavLink href="/admin/codes">Codes</NavLink>
            </>
          )}
          {user ? (
            <SignOutButton />
          ) : (
            <>
              <NavLink href={signupHref}>Sign up</NavLink>
              <Link href="/login" className={buttonVariants({ size: 'sm', className: 'ml-1 px-4' })}>
                Log in
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
