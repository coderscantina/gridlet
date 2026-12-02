import { isMultiplier } from './rules'

export const exponent = (value: number) => Math.round(Math.log2(value))
/** Each doubling turns the hue a step, so equal values match at a glance. */
export const colorOf = (value: number) => `oklch(0.8 0.13 ${(215 + exponent(value) * 31) % 360})`

/** Font size in container widths on a board of `size` cells, shrinking for long numbers. */
export const fontOf = (value: number, size: number) => {
  const digits = String(isMultiplier(value) ? 10 : value).length
  return `${(100 / size) * (digits <= 2 ? 0.36 : digits === 3 ? 0.29 : 0.23)}cqw`
}
