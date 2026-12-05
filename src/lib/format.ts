export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(totalSeconds, 0)
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

// "5 Dec 2026", in UTC so server and tests agree
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
}
