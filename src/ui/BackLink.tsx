import Link from 'next/link'

// "← Admin" above a page title: the way back up one level
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <p className="mb-2 text-sm">
      <Link href={href} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
        ← {children}
      </Link>
    </p>
  )
}
