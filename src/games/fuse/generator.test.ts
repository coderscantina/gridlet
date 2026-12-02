import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generateFuse } from './generator'
import { countPieces, legalMoves, replay } from './rules'

describe('generateFuse', () => {
  it('is deterministic per seed', () => {
    expect(generateFuse(5, 'hard')).toEqual(generateFuse(5, 'hard'))
  })

  it.each(difficulties)('ships a %s board whose solution is legal and ends on one tile', (difficulty) => {
    for (let seed = 1; seed <= 12; seed++) {
      const { size, cells, solution } = generateFuse(seed, difficulty)
      let board = replay(cells, [])
      for (const move of solution) {
        expect(legalMoves(size, board.cells)).toContainEqual(move)
        board = replay(board.cells, [move])
      }
      expect(countPieces(board.cells)).toBe(1)
      expect(board.cells.find((v) => v !== 0)).toBeGreaterThan(0)
    }
  })
})
