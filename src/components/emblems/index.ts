import BrilliantEmblem from './BrilliantEmblem.vue'
import GotItEmblem from './GotItEmblem.vue'
import NailedEmblem from './NailedEmblem.vue'
import SharpEmblem from './SharpEmblem.vue'
import SmoothEmblem from './SmoothEmblem.vue'

export { default as FlawlessEmblem } from './FlawlessEmblem.vue'
export { stillEmblems } from './still'
export { BrilliantEmblem, GotItEmblem, NailedEmblem, SharpEmblem, SmoothEmblem }

/** What a result that wasn't flawless can be called, each with its own drawing. The names are keys of `win.titles`. */
const praises = [
  { title: 'brilliant', emblem: BrilliantEmblem },
  { title: 'nailed', emblem: NailedEmblem },
  { title: 'smooth', emblem: SmoothEmblem },
  { title: 'gotIt', emblem: GotItEmblem },
  { title: 'sharp', emblem: SharpEmblem },
] as const

let turn = Math.floor(Math.random() * praises.length)
/** They take turns, so two wins in a row never look the same. */
export const nextPraise = () => praises[turn++ % praises.length]!
