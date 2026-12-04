import { useClipboard } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { puzzleNumber } from '@/lib/dates'
import { drawPicture, sealMotif, trackMotif } from '@/lib/picture'
import { sealOf } from '@/lib/seal'
import { formatTime } from '@/lib/utils'
import { isFlawless } from './journey'
import { useProgress, type DailyResult } from './progress'
import { games, type Game, type GameId } from './registry'
import { useRotation } from './rotation'
import { useRun } from './run'
import type { Difficulty, Mode } from './types'

/** The closest emoji to each game's colours. */
const tiles: Record<GameId, string> = {
  trail: '🟢',
  plots: '🟪',
  weave: '🟧',
  fuse: '🟦',
  glide: '🟥',
  perch: '🟩',
  pack: '🟨',
  dusk: '🟣',
  float: '🎈',
}

const drawTrack = (game: GameId, track: string) => [...track].map((mark) => ({ '.': tiles[game], d: '💧', h: '💡' })[mark]).join('')

export interface Share {
  text: string
  link: string
  picture: () => Promise<Blob>
}

/** Where sharing opens the system's sheet. Elsewhere the text is copied, and the picture can be saved. */
export const sharesNatively = Boolean(navigator.share) && matchMedia('(pointer: coarse)').matches

/** Texts, links and pictures for results. Nothing in them gives away any of the puzzle. */
export function useShare() {
  const { t, locale } = useI18n()
  const progress = useProgress()
  const rotation = useRotation()
  const run = useRun()
  const { copy, copied } = useClipboard({ legacy: true })

  const quality = (result: Pick<DailyResult, 'hints' | 'drops'>) => {
    if (isFlawless(result)) return `✨ ${t('win.flawless')}`
    return result.hints ? `💡 ${t('play.hints', result.hints)}` : result.drops ? `💧 ${t('ink.corrected')}` : t('home.solved')
  }
  const streakLine = (count: number) => (count > 1 ? [`🔥 ${t('win.shareStreak', { n: count })}`] : [])

  function gameShare(
    game: Game,
    result: Pick<DailyResult, 'ms' | 'hints' | 'drops' | 'track'>,
    at: { mode: Mode; day: string; seed: number; difficulty: Difficulty },
  ): Share {
    const name = t(`games.${game.id}.name`)
    const daily = at.mode === 'daily'
    const level = t(`difficulty.${at.difficulty}`)
    const link = daily
      ? `${location.origin}/play/${game.id}/daily/${at.day}`
      : `${location.origin}/play/${game.id}/train?seed=${at.seed}&level=${at.difficulty}`
    return {
      link,
      text: [
        `${t('app.name')} · ${name} ${daily ? `#${puzzleNumber(at.day)}` : `· ${t('win.shareTraining')}`} · ${level}`,
        ...(result.track ? [drawTrack(game.id, result.track)] : []),
        `⏱ ${formatTime(result.ms)} · ${quality(result)}`,
        ...(daily && at.day === progress.today ? streakLine(progress.streak(game.id).count) : []),
        t('win.challenge'),
      ].join('\n'),
      picture: () =>
        drawPicture({
          colors: game.accent,
          title: name,
          subtitle: `${daily ? t('mode.daily', { n: puzzleNumber(at.day) }) : t('mode.train')} · ${level}`,
          time: formatTime(result.ms),
          note: isFlawless(result) ? t('win.flawless') : result.hints ? t('play.hints', result.hints) : t('home.solved'),
          motif: trackMotif(result.track ?? '..........'),
          footer: location.host,
        }),
    }
  }

  function dayShare(day: string): Share {
    const solved = run.solved(day).map((game) => ({ game, result: progress.dailyResult(game.id, day)! }))
    const total = formatTime(solved.reduce((sum, { result }) => sum + result.ms, 0))
    const flawless = run.isFull(day) && solved.every(({ result }) => isFlawless(result))
    const seal = sealOf(
      day,
      games.map((game) => game.accent),
    )
    const date = new Intl.DateTimeFormat(locale.value, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${day}T12:00:00Z`),
    )
    return {
      link: `${location.origin}/day/${day}`,
      text: [
        `${t('app.name')} · ${t('day.number', { n: puzzleNumber(day) })} · ${flawless ? `✨ ${t('day.flawless')}` : `${solved.length}/${rotation.goal(day)}`}`,
        ...solved.map(
          ({ game, result }) =>
            `${tiles[game.id]} ${t(`games.${game.id}.name`)} ${formatTime(result.ms)}${isFlawless(result) ? ' ✨' : result.hints ? ' 💡' : result.drops ? ' 💧' : ''}`,
        ),
        `⏱ ${total}`,
        ...(day === progress.today ? streakLine(progress.overallStreak.value.count) : []),
      ].join('\n'),
      picture: () =>
        drawPicture({
          colors: seal.colors,
          title: t('day.number', { n: puzzleNumber(day) }),
          subtitle: date,
          time: total,
          note: flawless ? t('day.flawless') : t('day.games', solved.length),
          motif: sealMotif(seal, rotation.level(day)),
          footer: location.host,
        }),
    }
  }

  /** Opens the share sheet with picture, text and link, or copies text and link. */
  async function share({ text, link, picture }: Share) {
    const full = `${text}\n${link}`
    if (!sharesNatively) return copy(full)
    const files = [new File([await picture()], 'gridlet.png', { type: 'image/png' })]
    const data = navigator.canShare?.({ files }) ? { files, text: full } : { text: full }
    // Closing the sheet counts as an error, and there is nothing to do about it.
    await navigator.share(data).catch(() => undefined)
  }

  async function savePicture({ picture }: Share) {
    const url = URL.createObjectURL(await picture())
    Object.assign(document.createElement('a'), { href: url, download: 'gridlet.png' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return { gameShare, dayShare, share, savePicture, copied }
}
