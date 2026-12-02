import { expect, it } from 'vitest'
import { CLEAN_TRACK, isTrack, mark } from './track'

it('marks where a run needed help, and keeps hints over corrections', () => {
  const track = mark(mark(mark(CLEAN_TRACK, 0, 'd'), 0.55, 'h'), 0.58, 'd')
  expect(track).toBe('d....h....')
  expect(mark(track, 1, 'h')).toBe('d....h...h')
  expect(isTrack(track)).toBe(true)
  expect(isTrack('d....x....')).toBe(false)
})
