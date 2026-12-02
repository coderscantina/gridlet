import type { Difficulty } from '@/core/types'

const shape = (rows: string) => rows.split(' ')

/**
 * Board shapes, row by row: `#` can hold a letter, `.` is outside the board. Each needs one path through all its cells.
 * Boards stay within six columns, so a cell is big enough for a finger on a phone.
 */
export const shapes: Record<Difficulty, readonly string[][]> = {
  easy: [
    shape('##### ##### ##### #####'),
    shape('#### #### #### #### ####'),
    // Ring
    shape('###### ##..## ##..## ######'),
    // Zigzag
    shape('####.. ###### ###### ..####'),
    // Gate
    shape('##### ##### ##.## ##.##'),
    // Shield
    shape('##..## ###### ###### ..##..'),
    // Cut corners
    shape('####. ##### ##### .####'),
    // T
    shape('###### ###### .####. ..##.. ..##..'),
  ],
  medium: [
    shape('##### ##### ##### ##### #####'),
    shape('###### ###### ###### ######'),
    // Ring
    shape('##### ##### ##.## ##### #####'),
    // Diamond
    shape('..##.. .####. ###### ###### .####. ..##..'),
    // Cross
    shape('..##.. ..##.. ###### ###### ..##.. ..##..'),
    // H
    shape('##.## ##.## ##### ##### ##.## ##.##'),
    // Heart
    shape('##..## ###### ###### .####. ..##..'),
    // S
    shape('.##### .##### ###### #####. #####.'),
  ],
  hard: [
    shape('###### ###### ###### ###### ###### ######'),
    shape('##### ##### ##### ##### ##### ##### #####'),
    // Ring
    shape('###### ###### ##..## ##..## ###### ######'),
    // Egg
    shape('.####. ###### ###### ###### ###### ###### .####.'),
    // H
    shape('##..## ##..## ###### ###### ###### ##..## ##..##'),
    // Hourglass
    shape('###### ###### .####. ..##.. .####. ###### ######'),
    // Window
    shape('###### #.##.# ###### ###### #.##.# ######'),
    // Steps
    shape('####.. #####. ###### ###### ###### .##### ..####'),
  ],
}
