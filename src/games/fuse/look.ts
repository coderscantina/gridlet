import { palette, shade } from '@/core/gridPointer'
import { isMultiplier } from './rules'

export const exponent = (value: number) => Math.round(Math.log2(value))
/** Around the colour wheel once, from 1 to 256. Doublings next to each other are easy to tell apart. */
const wheel = [1, 6, 2, 3, 8, 0, 5, 4, 7].map((i) => palette[i]!)
/** Equal values match at a glance. */
export const colorOf = (value: number) => wheel[exponent(value) % wheel.length]!
export const fillOf = (value: number) => shade(colorOf(value), 'var(--color-ink)', 0.1)

export const labelOf = (value: number) => (isMultiplier(value) ? `×${-value}` : String(value))
/** Font size in cells, shrinking for long numbers. */
export const fontOf = (value: number) => (isMultiplier(value) ? 0.3 : ([0.46, 0.46, 0.42, 0.34, 0.27][String(value).length] ?? 0.22))
