import type { Ink } from './ink'

/** Unfinished daily, so leaving the page neither loses the board nor resets the clock. */
export interface DailySession<S> {
  state: S
  ms: number
  hints: number
  undos: number
  ink?: Ink
  track?: string
  savedAt?: number
}

const PREFIX = 'gridlet:session:'
const keyFor = (game: string, day: string) => `${PREFIX}${game}:${day}`

export function loadSession<S>(game: string, day: string): DailySession<S> | null {
  try {
    const raw = localStorage.getItem(keyFor(game, day))
    return raw ? (JSON.parse(raw) as DailySession<S>) : null
  } catch {
    return null
  }
}

export function saveSession<S>(game: string, day: string, session: DailySession<S>) {
  try {
    localStorage.setItem(keyFor(game, day), JSON.stringify({ ...session, savedAt: Date.now() }))
  } catch {
    // Storage full or blocked: the run still works, it just won't survive a reload.
  }
}

/** How long an unfinished daily from the calendar is kept. */
const KEEP_MS = 14 * 86_400_000

/** Drops boards of other days that nobody came back to. */
export function pruneSessions(today: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX) || key.endsWith(`:${today}`)) continue
      const { savedAt = 0 } = JSON.parse(localStorage.getItem(key)!) as DailySession<unknown>
      if (Date.now() - savedAt > KEEP_MS) localStorage.removeItem(key)
    }
  } catch {
    // Nothing to prune when storage is unavailable.
  }
}
