/** A set of options as bits, 32 per number. */
type Mask = Int32Array

function members(set: Mask, open: Mask): number[] {
  const out: number[] = []
  for (let i = 0; i < set.length; i++) {
    for (let bits = set[i]! & open[i]!; bits; bits &= bits - 1) out.push(i * 32 + 31 - Math.clz32(bits & -bits))
  }
  return out
}

const NONE = -1
const SEVERAL = -2

/** The one option of a group that is still open. Trying options on a big board asks this a hundred thousand times. */
function onlyOne(group: Mask, open: Mask): number {
  let only = NONE
  for (let i = 0; i < group.length; i++) {
    const bits = group[i]! & open[i]!
    if (!bits) continue
    if (only !== NONE || bits & (bits - 1)) return SEVERAL
    only = i * 32 + 31 - Math.clz32(bits)
  }
  return only
}

function remove(from: Mask, set: Mask) {
  for (let i = 0; i < from.length; i++) from[i]! &= ~set[i]!
}

/** Nobody counts further than this. A spot with more options than that is checked by looking for a gap. */
const MAX_LOOK = 6

/**
 * How much work it is to solve a puzzle by deduction, for games where every group needs exactly one option:
 * a bird per row, a plot per cell, a place per piece. `options` lists the groups each option fills. Groups from
 * `needed` on may stay empty, but still take only one. `picks` is how many options make up a solution.
 *
 * Always takes the easiest step there is, as a person would:
 * 1. A group has one option left. The fewer such groups there are, the longer it takes to spot one.
 * 2. An option would block all options of another group. The more of them, the harder to see.
 * 3. Trying an option and following the forced steps ends in a contradiction. The longer that takes, the harder.
 *
 * `Infinity` when none of these help and only a guess would. A finite result also means there is no second solution.
 */
export function deductionEffort(options: readonly number[][], needed: number, picks: number): number {
  const words = Math.ceil(options.length / 32)
  const groups: Mask[] = Array.from({ length: Math.max(needed, ...options.flat().map((g) => g + 1)) }, () => new Int32Array(words))
  options.forEach((fills, o) => fills.forEach((g) => (groups[g]![o >> 5]! |= 1 << (o & 31))))
  const must = groups.slice(0, needed)
  const rivals = options.map((fills, o) => {
    const mask = new Int32Array(words).map((_, i) => fills.reduce((bits, g) => bits | groups[g]![i]!, 0))
    mask[o >> 5]! &= ~(1 << (o & 31))
    return mask
  })

  const open = new Int32Array(words)
  options.forEach((_, o) => (open[o >> 5]! |= 1 << (o & 31)))
  const chosen = new Set<number>()
  let effort = 0

  /** Forced steps from choosing `option` up to a contradiction, or 0 when there is none. */
  const refute = (option: number): number => {
    const left = open.slice()
    const done = new Set([...chosen, option])
    remove(left, rivals[option]!)
    for (let steps = 1; ; steps++) {
      let next = NONE
      for (const group of must) {
        const only = onlyOne(group, left)
        if (only === NONE) return steps
        if (next === NONE && only !== SEVERAL && !done.has(only)) next = only
      }
      if (next === NONE) return 0
      done.add(next)
      remove(left, rivals[next]!)
    }
  }

  while (chosen.size < picks) {
    const left = must.map((group) => members(group, open)).sort((a, b) => a.length - b.length)
    if (!left[0]!.length) return Infinity

    const forced = new Set(left.flatMap((rest) => (rest.length === 1 && !chosen.has(rest[0]!) ? rest : [])))
    if (forced.size) {
      effort += (picks - chosen.size + 1) / (forced.size + 1)
      const [first] = forced
      chosen.add(first!)
      remove(open, rivals[first!]!)
      continue
    }

    const undecided = left.filter((rest) => rest.length > 1)
    const blocking = undecided.find((rest) => {
      const blockers = open.map((bits, i) => rest.reduce((all, o) => all & rivals[o]![i]!, bits))
      remove(open, blockers)
      return blockers.some(Boolean)
    })
    if (blocking) {
      effort += Math.min(blocking.length, MAX_LOOK)
      continue
    }

    const helped = undecided.some((rest) => {
      const before = effort
      for (const o of rest) {
        const steps = refute(o)
        effort += steps * 2
        if (steps) open[o >> 5]! &= ~(1 << (o & 31))
      }
      return effort > before
    })
    if (!helped) return Infinity
  }
  return effort
}
