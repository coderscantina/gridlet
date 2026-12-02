/** Whether untrusted data is a list of integers. */
export const isIntList = (value: unknown): value is number[] => Array.isArray(value) && value.every(Number.isSafeInteger)
