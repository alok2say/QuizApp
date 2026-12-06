import { formatDuration } from '@/lib/format'

type Describable = { name: string; props: Record<string, unknown>; path: string | null }

const FIELD_LABEL: Record<string, string> = { name: 'username', mobile: 'phone number', institution: 'institution' }
const SIGNUP_REFUSED: Record<string, string> = {
  code_mismatch: "code and password didn't match",
  code_used: 'code already used',
  rate_limited: 'too many attempts',
  email_exists: 'email already has an account',
  invalid: 'details not valid',
}
const LOGIN_REFUSED: Record<string, string> = { mismatch: "details didn't match", rate_limited: 'too many attempts' }

// One plain-words line per event for the admin activity page. Quiz ids are
// shown as titles; an event without a label shows its name and details.
export function describeEvent(event: Describable, quizTitles: Map<string, string>): string {
  const p = event.props
  const quiz = () => (typeof p.quizId === 'string' ? (quizTitles.get(p.quizId) ?? `quiz ${p.quizId}`) : 'a quiz')
  const via = (method: unknown) => (method === 'code' ? 'an access code' : 'email')

  switch (event.name) {
    case 'signup_completed':
      return `Signed up with ${via(p.method)}${p.ownPassword ? ' (chose own password)' : ''}`
    case 'signup_failed':
      return `Sign-up refused: ${SIGNUP_REFUSED[String(p.reason)] ?? String(p.reason)}`
    case 'login_succeeded':
      return `Logged in with ${via(p.method)}`
    case 'login_failed':
      return `Login refused (${p.method === 'code' ? 'access code' : 'email'}): ${LOGIN_REFUSED[String(p.reason)] ?? String(p.reason)}`
    case 'quiz_started':
      return `Started ${quiz()}`
    case 'quiz_resumed':
      return `Resumed ${quiz()}`
    case 'quiz_submitted':
      return `Submitted ${quiz()}: ${p.score}/${p.maxScore} in ${formatDuration(Number(p.seconds) || 0)}${p.trigger === 'timer' ? ' (time ran out)' : ''}`
    case 'leaderboard_viewed':
      return `Viewed the ${quiz()} leaderboard`
    case 'library_doc_opened':
      return `Opened ${String(p.slug)}`
    case 'profile_updated':
      return `Updated profile: ${(Array.isArray(p.fields) ? p.fields : []).map((f) => FIELD_LABEL[f] ?? f).join(', ')}`
    case 'password_changed':
      return 'Changed password'
    case 'password_change_failed':
      return 'Password change refused: wrong current password'
    case 'page_viewed':
      return `Viewed ${event.path ?? String(p.path)}`
    default:
      return `${event.name} ${JSON.stringify(p)}`
  }
}
