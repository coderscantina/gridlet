import type { Ink } from './ink'

/** Unfinished daily, so leaving the page neither loses the board nor resets the clock. */
export interface DailySession<S> {
  state: S
  ms: number
  hints: number
  undos: number
  ink?: Ink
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
    localStorage.setItem(keyFor(game, day), JSON.stringify(session))
  } catch {
    // Storage full or blocked: the run still works, it just won't survive a reload.
  }
}

/** Drops sessions from earlier days. */
export function pruneSessions(today: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX) && !key.endsWith(`:${today}`)) localStorage.removeItem(key)
    }
  } catch {
    // Nothing to prune when storage is unavailable.
  }
}
