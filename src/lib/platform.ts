/** iPhone or iPad, including iPadOS that reports itself as a Mac. */
export const isIOS = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
