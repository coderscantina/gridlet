/** Local calendar day as YYYY-MM-DD. Dailies roll over at local midnight. */
export function dayKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const isDayKey = (key: string) => {
  const at = Date.parse(`${key}T00:00:00Z`)
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === key
}

const toUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}

export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / 86_400_000)

export function addDays(key: string, days: number): string {
  const date = new Date(toUtc(key) + days * 86_400_000)
  return date.toISOString().slice(0, 10)
}

/** The first daily. */
export const LAUNCH_DAY = '2026-12-01'

/** Running puzzle number, shown in share text. */
export const puzzleNumber = (key: string) => daysBetween(LAUNCH_DAY, key) + 1

/** All days of a `YYYY-MM` month. */
export function daysOf(month: string): string[] {
  const days: string[] = []
  for (let day = `${month}-01`; day.startsWith(month); day = addDays(day, 1)) days.push(day)
  return days
}

/** Monday is 0. */
export const weekdayOf = (key: string) => (new Date(toUtc(key)).getUTCDay() + 6) % 7

/** Monday-first week containing the given day. */
export function weekOf(key: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(key, i - weekdayOf(key)))
}

export function msUntilTomorrow(now = new Date()): number {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return next.getTime() - now.getTime()
}
