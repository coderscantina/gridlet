import { EMPTY, fillings, lines, opposite, type DuskClues } from './rules'

/** What the board gives away next. */
export interface Step {
  /** Cells that are certain, with what they have to be. */
  found: Map<number, number>
  /** The number of open cells in the line one has to think through, or 0 when a glance is enough. */
  thought: number
}

/** Cells next to a pair, between two of a kind, across a sign, or in a line that has all of one kind. */
function glance({ signs }: DuskClues, cells: readonly number[]): Step['found'] {
  const found = new Map<number, number>()
  const see = (cell: number, kind: number) => cells[cell] === EMPTY && found.set(cell, kind)
  for (const { a, b, same } of signs) {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      const kind = cells[from]!
      if (kind !== EMPTY) see(to, same ? kind : opposite(kind))
    }
  }
  for (const line of lines) {
    line.forEach((_, i) => {
      const three = line.slice(i, i + 3)
      if (three.length < 3) return
      for (const cell of three) {
        const [one, two] = three.filter((other) => other !== cell).map((other) => cells[other]!)
        if (one !== EMPTY && one === two) see(cell, opposite(one!))
      }
    })
    for (const kind of [0, 1])
      if (line.filter((cell) => cells[cell] === kind).length === line.length / 2) for (const cell of line) see(cell, opposite(kind))
  }
  return found
}

/** Cells that are the same in every way to fill the line. */
function study({ signs }: DuskClues, cells: readonly number[], line: readonly number[]): Step['found'] {
  const joints = signs.flatMap(({ a, b, same }) =>
    line.includes(a) && line.includes(b) ? [{ a: line.indexOf(a), b: line.indexOf(b), same }] : [],
  )
  const left = fillings.filter(
    (filling) =>
      line.every((cell, i) => cells[cell] === EMPTY || cells[cell] === filling[i]) &&
      joints.every(({ a, b, same }) => (filling[a] === filling[b]) === same),
  )
  return new Map(
    line.flatMap((cell, i) =>
      cells[cell] === EMPTY && left.length && left.every((filling) => filling[i] === left[0]![i]) ? [[cell, left[0]![i]!]] : [],
    ),
  )
}

/** The easiest step there is, as a person would take it, or null when one would have to guess. */
export function nextStep(clues: DuskClues, cells: readonly number[]): Step | null {
  const found = glance(clues, cells)
  if (found.size) return { found, thought: 0 }
  const open = (line: readonly number[]) => line.filter((cell) => cells[cell] === EMPTY).length
  const steps = lines.map((line) => ({ found: study(clues, cells, line), thought: open(line) })).filter((step) => step.found.size)
  return steps.sort((a, b) => a.thought - b.thought)[0] ?? null
}
