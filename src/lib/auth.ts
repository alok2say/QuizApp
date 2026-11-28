import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { verifyCredentials } from '@/lib/credentials'
import { clientIp } from '@/lib/accessCodes/rateLimit'

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        identifier: { label: 'Email or code', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      // a thrown RATE_LIMITED:<minutes> reaches the form as signIn's result.error
      async authorize(credentials, req) {
        if (!credentials?.identifier || !credentials?.password) return null
        const forwardedFor = req.headers?.['x-forwarded-for']
        const ip = clientIp(Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)
        return verifyCredentials(credentials.identifier, credentials.password, ip)
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
      }
      return token
    },
    async session({ session, token }) {
      session.user.id = token.id
      session.user.role = token.role
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
}
