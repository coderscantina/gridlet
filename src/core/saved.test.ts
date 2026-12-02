import { describe, expect, it } from 'vitest'
import type { Saved } from './contract'
import { mergeSaved } from './saved'

describe('mergeSaved', () => {
  it('ends up the same on both devices', () => {
    const phone: Saved = {
      bestMs: { trail: { easy: 20_000, hard: 90_000 } },
      picks: ['trail'],
      pickedAt: 5,
      goals: { '2026-12-01': 4, '2026-12-02': 1 },
    }
    const laptop: Saved = {
      bestMs: { trail: { hard: 70_000 }, pack: { easy: 30_000 } },
      picks: null,
      pickedAt: 0,
      goals: { '2026-12-01': 3 },
    }
    const merged: Saved = {
      bestMs: { trail: { easy: 20_000, hard: 70_000 }, pack: { easy: 30_000 } },
      picks: ['trail'],
      pickedAt: 5,
      goals: { '2026-12-01': 3, '2026-12-02': 1 },
    }
    expect(mergeSaved(phone, laptop)).toEqual(merged)
    expect(mergeSaved(laptop, phone)).toEqual(merged)
  })
})
