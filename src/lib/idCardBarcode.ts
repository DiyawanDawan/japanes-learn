/**
 * Pure Code-39 barcode generator (zero external dependencies).
 * Encodes A-Z, 0-9, '-', '.', ' ', '$', '/', '+', '%' cleanly so
 * member codes like "AN-2026-068B05" are genuinely scannable.
 */
const CODE39_PATTERNS: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
}

export interface BarcodeRect {
  x: number
  w: number
}

export interface BarcodeData {
  bars: BarcodeRect[]
  totalWidth: number
}

export function buildCode39Bars(rawCode: string, wideRatio = 2.6): BarcodeData {
  const sanitized = rawCode
    .toUpperCase()
    .replace(/[^A-Z0-9\-. $/+%]/g, '')
    .trim()
  const payload = `*${sanitized || 'AN-0000'}*`

  const bars: BarcodeRect[] = []
  let x = 0

  for (let c = 0; c < payload.length; c++) {
    const pattern = CODE39_PATTERNS[payload[c]] || CODE39_PATTERNS['-']
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === 'w' ? wideRatio : 1
      if (i % 2 === 0) {
        bars.push({ x, w })
      }
      x += w
    }
    // Narrow inter-character gap (except after stop character)
    if (c < payload.length - 1) {
      x += 1
    }
  }

  return { bars, totalWidth: x }
}
