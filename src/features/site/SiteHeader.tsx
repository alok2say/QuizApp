import Link from 'next/link'
import { CircleUser } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Hexagon, NavLink } from '@/ui'

// Rendered by the root layout on every page; the layout loads the user
// signupHref depends on the deployment's SIGNUP_MODE (open or code sign-up)
// Logged in, the email links to the profile page, which is where Log out lives
export function SiteHeader({
  user,
  signupHref,
}: {
  user: { role: 'USER' | 'ADMIN'; email: string } | null
  signupHref: string
}) {
  return (
    <header className="border-b">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Hexagon className="size-7 bg-linear-to-br from-indigo to-sky" />
          DemoQuizApp
        </Link>
        <nav aria-label="Site" className="flex min-w-0 flex-wrap items-center gap-1">
          <NavLink href="/">Home</NavLink>
          <NavLink href="/library">PG Book Club</NavLink>
          <NavLink href="/quizzes">Quiz</NavLink>
          <NavLink href="/contact">Contact</NavLink>
          {user?.role === 'ADMIN' && (
            <>
              <NavLink href="/admin/quizzes">Admin</NavLink>
              <NavLink href="/admin/codes">Codes</NavLink>
              <NavLink href="/admin/users">Users</NavLink>
            </>
          )}
          {user ? (
            <Link
              href="/profile"
              title={`Logged in as ${user.email}`}
              className={buttonVariants({ variant: 'outline', size: 'sm', className: 'ml-1 max-w-full min-w-0 gap-1.5' })}
            >
              <CircleUser aria-hidden="true" />
              <span className="text-muted-foreground max-sm:sr-only">Logged in as</span>
              {/* long emails are cut with an ellipsis; the full one is in the title */}
              <span className="max-w-64 truncate">{user.email}</span>
            </Link>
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
