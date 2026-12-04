/** None of them is red, that stands for a broken rule. */
const colors = ['#ff78d8', '#ffa958', '#ffdf5d', '#79dd8a', '#5fc4ff', '#ab98ff']
export const colorOf = (digit: number) => colors[digit - 1]!

/** A bigger number takes more air. */
export const sizeOf = (digit: number) => 0.8 + digit * 0.035

/** One breath after the other, as many as the number says. Every one stretches the balloon before it fills out. */
export function inflation(digit: number): { frames: Keyframe[]; duration: number } {
  const breaths = Array.from({ length: digit }, (_, i) => 0.4 + (0.6 * (i + 1)) / digit)
  return {
    frames: [
      { scale: '0.25 0.1' },
      ...breaths.flatMap((size) => [{ scale: `${size * 0.88} ${size * 1.2}` }, { scale: `${size * 1.08} ${size * 0.92}` }]),
      { scale: '1 1' },
    ],
    duration: 220 + digit * 45,
  }
}

/** The air rushes out and the balloon flies off in a curl. Lengths in cells. */
export function escape(): Keyframe[] {
  const side = Math.random() < 0.5 ? 1 : -1
  const far = 0.8 + Math.random() * 0.5
  return [
    { scale: '1 1' },
    { offset: 0.08, scale: '1.12 0.85' },
    { offset: 0.3, translate: `${side * 0.6 * far}px ${-0.7 * far}px`, rotate: `${side * 70}deg`, scale: '0.62 0.85' },
    { offset: 0.5, translate: `${side * 0.5 * far}px ${-1.5 * far}px`, rotate: `${side * -50}deg`, scale: '0.5 0.7' },
    { offset: 0.72, translate: `${side * -0.5 * far}px ${-1.3 * far}px`, rotate: `${side * -190}deg`, scale: '0.34 0.5' },
    { translate: `${side * 0.1 * far}px ${-2.1 * far}px`, rotate: `${side * -390}deg`, scale: '0.1 0.16' },
  ]
}
