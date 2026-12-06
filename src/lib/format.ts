export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(totalSeconds, 0)
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

// Users and admins are in India, so every date in the app is shown in IST
export const APP_TIME_ZONE = 'Asia/Kolkata'

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: APP_TIME_ZONE })
const TIME = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: APP_TIME_ZONE })

// "5 Dec 2026"
export function formatDate(date: Date): string {
  return DATE.format(date)
}

// "5 Dec 2026, 7:49 pm"
export function formatDateTime(date: Date): string {
  return `${DATE.format(date)}, ${TIME.format(date)}`
}

// "7:49 pm"
export function formatTime(date: Date): string {
  return TIME.format(date)
}
