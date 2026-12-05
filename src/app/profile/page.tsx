import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/session'
import { getProfile } from '@/lib/profile/details'
import { getQuizHistory } from '@/lib/profile/history'
import { ProfileView } from '@/features/profile/ProfileView'

export default async function ProfilePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?callbackUrl=%2Fprofile')

  const [profile, history] = await Promise.all([getProfile(user.id), getQuizHistory(user.id)])
  // the account was deleted while the session lived on
  if (!profile) redirect('/login?callbackUrl=%2Fprofile')

  return <ProfileView profile={profile} history={history} />
}
