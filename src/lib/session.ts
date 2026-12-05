import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

export type CurrentUser = { id: string; role: 'USER' | 'ADMIN'; email: string }

// email comes from the JWT: NextAuth copies the email authorize() returned
export async function getCurrentUser(): Promise<CurrentUser | null> {
    const session = await getServerSession(authOptions)
    if(!session?.user) return null
    return {id: session.user.id, role: session.user.role, email: session.user.email ?? ''}
}
