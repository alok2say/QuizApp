import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { isAuthorizedForPath } from '@/lib/authorization'

// Next 16 "proxy" (formerly middleware): runs before matching routes.
export async function proxy(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
  const role = (token?.role as 'USER' | 'ADMIN' | undefined) ?? null

  if (isAuthorizedForPath(request.nextUrl.pathname, role)) {
    return NextResponse.next()
  }

  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('callbackUrl', request.nextUrl.pathname + request.nextUrl.search)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: ['/quizzes/:path*', '/admin/:path*', '/profile/:path*'],
}
