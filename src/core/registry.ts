import { dusk } from '@/games/dusk'
import { float } from '@/games/float'
import { fuse } from '@/games/fuse'
import { glide } from '@/games/glide'
import { pack } from '@/games/pack'
import { perch } from '@/games/perch'
import { plots } from '@/games/plots'
import { trail } from '@/games/trail'
import { weave } from '@/games/weave'

/** Add a game here, give it an i18n entry under `games.<id>` and a check in `verify.ts`. */
export const games = [trail, plots, weave, fuse, glide, perch, pack, dusk, float] as const

export type Game = (typeof games)[number]
export type GameId = Game['id']

export const findGame = (id: string): Game | undefined => games.find((g) => g.id === id)
