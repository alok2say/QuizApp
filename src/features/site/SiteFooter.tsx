import Link from 'next/link'

// Rendered by the root layout on every page
export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground">
        <p>
          We use a first-party cookie to understand how the site is used. No ads, no third parties.
        </p>
        <Link href="/contact" className="underline underline-offset-4 hover:text-foreground">
          Contact us
        </Link>
      </div>
    </footer>
  )
}
