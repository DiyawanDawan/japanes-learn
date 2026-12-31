import {
  DAKUTEN_CHARS,
  HIRAGANA_CHARS,
  HIRAGANA_WORDS,
  KANJI_CHARS,
  KATAKANA_CHARS,
  ROMAJI_MAP,
} from '../data/hiraganaData'
import { HIRAGANA_STROKES } from '../data/hiraganaStrokes'

export interface StrokePoint {
  x: number
  y: number
}

export interface StrokeData {
  color: string
  size: number
  points: StrokePoint[]
}

export interface WordCellEvaluation {
  char: string
  isCorrect: boolean
  reason: string
}

export interface WordHandwritingEvaluation {
  isCorrect: boolean
  reason: string
  cellResults: WordCellEvaluation[]
}

export interface WordScriptVariants {
  kana: string
  kanji: string | null
  romaji: string
}

const PUNCTUATION_RE = /[\s。、.,!?？！「」『』()（）・…\-—~～\[\]\/]/g
const KANJI_RE = /[\u4E00-\u9FFF々]/
const KANA_ONLY_RE = /^[\u3040-\u309F\u30A0-\u30FFー]+$/

/**
 * Splits a Japanese word/phrase into individual drawable characters (up to maxChars).
 */
export function splitWordForWriting(text: string, maxChars = 8): string[] {
  const cleaned = text.trim().replace(PUNCTUATION_RE, '')
  return Array.from(cleaned).slice(0, maxChars)
}

/**
 * Resolves the short romaji reading for a single character 100% from DB-loaded character tables
 * (HIRAGANA_CHARS, DAKUTEN_CHARS, KATAKANA_CHARS, KANJI_CHARS, ROMAJI_MAP).
 */
export function resolveCharRomaji(char: string): string {
  if (!char) return ''
  const pools = [HIRAGANA_CHARS, DAKUTEN_CHARS, KATAKANA_CHARS, KANJI_CHARS]
  for (const pool of pools) {
    const found = pool.find((item) => item.char === char)
    if (found?.romaji) return found.romaji
  }
  for (const [romajiKey, mappedChar] of Object.entries(ROMAJI_MAP)) {
    if (mappedChar === char) {
      return romajiKey === 'nn' ? 'n' : romajiKey
    }
  }
  return ''
}

/**
 * Converts a Kana string into romaji using DB-loaded character definitions.
 */
export function kanaToSimpleRomaji(kana: string): string {
  const chars = Array.from(kana.trim())
  let out = ''
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]
    const next = chars[i + 1]
    if ((ch === 'っ' || ch === 'ッ') && next) {
      const nextRom = resolveCharRomaji(next)
      if (nextRom) {
        out += nextRom[0]
        continue
      }
    }
    if (next) {
      const pair = `${ch}${next}`
      const pairRom = resolveCharRomaji(pair)
      if (pairRom) {
        out += pairRom
        i += 1
        continue
      }
    }
    out += resolveCharRomaji(ch) || ch
  }
  return out
}

/**
 * Resolves Kana vs Kanji variants and romaji 100% dynamically from:
 * 1) the material's own expression/reading, and
 * 2) DB-loaded HIRAGANA_WORDS & KANJI_CHARS (zero hardcoded kanji tables).
 */
export function resolveWordScriptVariants(
  expression: string,
  reading?: string | null,
  explicitKanji?: string | null,
): WordScriptVariants {
  const cleanExpr = expression.trim()
  const rawReading = (reading || '').trim()

  const kanaPartMatch = rawReading.match(/[\u3040-\u309F\u30A0-\u30FFー]+/)
  const romajiPartMatch = rawReading.match(/[A-Za-z][A-Za-z0-9\s\-āīūēō']*/)
  const extractedKana = kanaPartMatch ? kanaPartMatch[0] : ''
  const extractedRomaji = romajiPartMatch ? romajiPartMatch[0].trim() : ''

  const exprHasKanji = KANJI_RE.test(cleanExpr)
  let kana = cleanExpr
  let kanji: string | null = explicitKanji?.trim() || null

  if (exprHasKanji) {
    kanji = cleanExpr
    if (extractedKana) {
      kana = extractedKana
    } else if (extractedRomaji) {
      // Look up matching kana word in DB by romaji
      const normRom = extractedRomaji.toLowerCase()
      const kanaMatch = HIRAGANA_WORDS.find(
        (w) => !KANJI_RE.test(w.word) && w.romaji.toLowerCase().trim() === normRom,
      )
      if (kanaMatch) kana = kanaMatch.word
    }
  } else if (KANA_ONLY_RE.test(cleanExpr)) {
    kana = cleanExpr
  }

  const romaji =
    extractedRomaji ||
    (KANA_ONLY_RE.test(kana) ? kanaToSimpleRomaji(kana) : '')

  // Dynamically resolve Kanji counterpart from DB (HIRAGANA_WORDS.kanji, HIRAGANA_WORDS, or KANJI_CHARS)
  if (!kanji && romaji) {
    const normRom = romaji.toLowerCase().trim()
    const directWordWithKanji = HIRAGANA_WORDS.find(
      (w) =>
        w.kanji &&
        w.kanji.trim() &&
        (w.word === kana || w.romaji.toLowerCase().trim() === normRom),
    )
    if (directWordWithKanji?.kanji) {
      kanji = directWordWithKanji.kanji.trim()
    }
  }
  if (!kanji && romaji) {
    const normRom = romaji.toLowerCase().trim()
    const kanjiWordMatch = HIRAGANA_WORDS.find(
      (w) =>
        KANJI_RE.test(w.word) &&
        w.word !== kana &&
        w.romaji.toLowerCase().trim() === normRom,
    )
    if (kanjiWordMatch) {
      kanji = kanjiWordMatch.word
    } else {
      const kanjiCharMatch = KANJI_CHARS.find(
        (c) =>
          KANJI_RE.test(c.char) &&
          c.romaji
            .toLowerCase()
            .split(/[,/\s・]+/)
            .map((s) => s.trim())
            .includes(normRom),
      )
      if (kanjiCharMatch) {
        kanji = kanjiCharMatch.char
      }
    }
  }

  return {
    kana,
    kanji: kanji && kanji !== kana ? kanji : null,
    romaji,
  }
}

export function getGuideFontSize(text: string): number {
  const len = Array.from(text).length
  if (len <= 1) return 220
  if (len === 2) return 150
  if (len === 3) return 110
  return 82
}

export function strokePathLength(stroke: StrokeData): number {
  if (stroke.points.length < 2) return 0
  let sum = 0
  for (let i = 1; i < stroke.points.length; i += 1) {
    const dx = stroke.points[i].x - stroke.points[i - 1].x
    const dy = stroke.points[i].y - stroke.points[i - 1].y
    sum += Math.hypot(dx, dy)
  }
  return sum
}

export function countMeaningfulStrokes(
  strokes: StrokeData[],
  canvasLogicalSize = 360,
): number {
  const minLen = Math.max(10, canvasLogicalSize * 0.04)
  return strokes.filter((s) => strokePathLength(s) >= minLen).length
}

const HANDAKUTEN_CODES = new Set([0x3071, 0x3074, 0x3077, 0x307a, 0x307d])
const DAKUTEN_CODES = new Set([
  0x304c, 0x304e, 0x3050, 0x3052, 0x3054,
  0x3056, 0x3058, 0x305a, 0x305c, 0x305e,
  0x3060, 0x3062, 0x3065, 0x3067, 0x3069,
  0x3070, 0x3073, 0x3076, 0x3079, 0x307c,
])

export function resolveStrokeGuides(char: string): number[][][] | null {
  const direct = HIRAGANA_STROKES[char]
  if (direct && direct.length > 0) return direct

  const chars = Array.from(char)
  if (chars.length !== 1) return null
  const code = chars[0].codePointAt(0) ?? 0

  if (HANDAKUTEN_CODES.has(code)) {
    const base = String.fromCodePoint(code - 2)
    const baseStrokes = HIRAGANA_STROKES[base]
    if (baseStrokes && baseStrokes.length > 0) {
      return [
        ...baseStrokes,
        [
          [83, 14],
          [90, 18],
          [87, 26],
          [80, 23],
          [83, 14],
        ],
      ]
    }
  }

  if (DAKUTEN_CODES.has(code)) {
    const base = String.fromCodePoint(code - 1)
    const baseStrokes = HIRAGANA_STROKES[base]
    if (baseStrokes && baseStrokes.length > 0) {
      return [
        ...baseStrokes,
        [
          [77, 17],
          [83, 27],
        ],
        [
          [85, 13],
          [91, 23],
        ],
      ]
    }
  }

  return null
}

function sampleUserPoints(strokes: StrokeData[], stepPx = 5): StrokePoint[] {
  const out: StrokePoint[] = []
  for (const s of strokes) {
    if (s.points.length === 0) continue
    out.push(s.points[0])
    for (let i = 1; i < s.points.length; i += 1) {
      const a = s.points[i - 1]
      const b = s.points[i]
      const dist = Math.hypot(b.x - a.x, b.y - a.y)
      const steps = Math.max(1, Math.ceil(dist / stepPx))
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      }
    }
  }
  return out
}

function sampleGuideStroke(
  guide: number[][],
  canvasLogicalSize: number,
  samples = 9,
): StrokePoint[] {
  const pts = guide
    .filter((p) => p.length >= 2)
    .map((p) => ({
      x: (p[0] / 100) * canvasLogicalSize,
      y: (p[1] / 100) * canvasLogicalSize,
    }))
  if (pts.length <= 1) return pts

  const segLens: number[] = []
  let totalLen = 0
  for (let i = 1; i < pts.length; i += 1) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    segLens.push(d)
    totalLen += d
  }
  if (totalLen <= 0.001) return [pts[0]]

  const out: StrokePoint[] = []
  for (let s = 0; s < samples; s += 1) {
    const targetDist = (s / (samples - 1)) * totalLen
    let acc = 0
    let picked = pts[pts.length - 1]
    for (let i = 0; i < segLens.length; i += 1) {
      const seg = segLens[i]
      if (acc + seg >= targetDist || i === segLens.length - 1) {
        const localT =
          seg <= 0.0001 ? 0 : Math.max(0, Math.min(1, (targetDist - acc) / seg))
        picked = {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT,
        }
        break
      }
      acc += seg
    }
    out.push(picked)
  }
  return out
}

/**
 * Evaluates user strokes against the target Hiragana character/word by checking:
 * 1) Required meaningful stroke count,
 * 2) Per-guide-stroke waypoint coverage (preventing premature completion),
 * 3) Offscreen pixel coverage & precision.
 */
export function evaluateHandwriting(
  char: string,
  strokes: StrokeData[],
  canvasLogicalSize = 360,
): { isCorrect: boolean; reason: string } {
  const minLen = Math.max(10, canvasLogicalSize * 0.04)
  const meaningful = strokes.filter((s) => strokePathLength(s) >= minLen)
  const totalPoints = meaningful.reduce((sum, s) => sum + s.points.length, 0)

  if (meaningful.length === 0 || totalPoints < 6) {
    return {
      isCorrect: false,
      reason: 'Goresan masih terlalu sedikit. Tulis hurufnya terlebih dahulu.',
    }
  }

  const guides = resolveStrokeGuides(char)
  if (guides && guides.length > 0) {
    const expectedCount = guides.length
    if (meaningful.length < expectedCount) {
      return {
        isCorrect: false,
        reason: `Goresan belum selesai (${meaningful.length}/${expectedCount} goresan). Lengkapi semua urutan goresan.`,
      }
    }

    const denseUser = sampleUserPoints(meaningful, 5)
    const tolerance = canvasLogicalSize * 0.165
    for (let gIdx = 0; gIdx < guides.length; gIdx += 1) {
      const guideSamples = sampleGuideStroke(guides[gIdx], canvasLogicalSize, 9)
      if (guideSamples.length === 0) continue
      let hitCount = 0
      for (const gp of guideSamples) {
        if (
          denseUser.some(
            (up) => Math.hypot(up.x - gp.x, up.y - gp.y) <= tolerance,
          )
        ) {
          hitCount += 1
        }
      }
      if (hitCount / guideSamples.length < 0.45) {
        return {
          isCorrect: false,
          reason: `Goresan ke-${gIdx + 1} belum tertulis lengkap. Ikuti jalur panduan sampai selesai.`,
        }
      }
    }
  }

  const size = 120
  const scale = size / canvasLogicalSize
  const fontSize = getGuideFontSize(char) * (canvasLogicalSize / 360) * scale

  const targetCanvas = document.createElement('canvas')
  targetCanvas.width = size
  targetCanvas.height = size
  const tCtx = targetCanvas.getContext('2d')
  if (!tCtx) {
    return { isCorrect: false, reason: 'Kanvas belum siap.' }
  }

  tCtx.fillStyle = '#000000'
  tCtx.font = `700 ${fontSize}px "Noto Serif JP", serif`
  tCtx.textAlign = 'center'
  tCtx.textBaseline = 'middle'
  tCtx.fillText(char, size / 2, size / 2 + 8 * scale)
  const exactData = tCtx.getImageData(0, 0, size, size).data

  const zoneCanvas = document.createElement('canvas')
  zoneCanvas.width = size
  zoneCanvas.height = size
  const zCtx = zoneCanvas.getContext('2d')
  if (!zCtx) {
    return { isCorrect: false, reason: 'Kanvas belum siap.' }
  }
  zCtx.strokeStyle = '#000000'
  zCtx.fillStyle = '#000000'
  zCtx.lineWidth = 14
  zCtx.lineJoin = 'round'
  zCtx.font = `700 ${fontSize}px "Noto Serif JP", serif`
  zCtx.textAlign = 'center'
  zCtx.textBaseline = 'middle'
  zCtx.strokeText(char, size / 2, size / 2 + 8 * scale)
  zCtx.fillText(char, size / 2, size / 2 + 8 * scale)
  const zoneData = zCtx.getImageData(0, 0, size, size).data

  const userCanvas = document.createElement('canvas')
  userCanvas.width = size
  userCanvas.height = size
  const uCtx = userCanvas.getContext('2d')
  if (!uCtx) {
    return { isCorrect: false, reason: 'Kanvas belum siap.' }
  }
  uCtx.strokeStyle = '#000000'
  uCtx.fillStyle = '#000000'
  uCtx.lineCap = 'round'
  uCtx.lineJoin = 'round'

  meaningful.forEach((stroke) => {
    if (stroke.points.length === 0) return
    const scaledSize = Math.max(6, stroke.size * scale * 1.25)
    uCtx.lineWidth = scaledSize
    if (stroke.points.length === 1) {
      uCtx.beginPath()
      uCtx.arc(
        stroke.points[0].x * scale,
        stroke.points[0].y * scale,
        scaledSize / 2,
        0,
        Math.PI * 2,
      )
      uCtx.fill()
    } else {
      uCtx.beginPath()
      uCtx.moveTo(stroke.points[0].x * scale, stroke.points[0].y * scale)
      for (let i = 1; i < stroke.points.length; i += 1) {
        uCtx.lineTo(stroke.points[i].x * scale, stroke.points[i].y * scale)
      }
      uCtx.stroke()
    }
  })
  const userData = uCtx.getImageData(0, 0, size, size).data

  let exactPixels = 0
  let coveredExactPixels = 0
  let userPixels = 0
  let userInZonePixels = 0

  for (let i = 3; i < exactData.length; i += 4) {
    const isExact = exactData[i] > 60
    const isZone = zoneData[i] > 60
    const isUser = userData[i] > 60

    if (isExact) {
      exactPixels += 1
      if (isUser) coveredExactPixels += 1
    }
    if (isUser) {
      userPixels += 1
      if (isZone) userInZonePixels += 1
    }
  }

  const coverage = exactPixels > 0 ? coveredExactPixels / exactPixels : 0
  const precision = userPixels > 0 ? userInZonePixels / userPixels : 0

  if (exactPixels > 0 && userPixels > exactPixels * 2.65) {
    return {
      isCorrect: false,
      reason: 'Terlalu banyak coretan. Hapus dan tulis ulang sesuai bentuk huruf.',
    }
  }

  if (precision < 0.48) {
    return {
      isCorrect: false,
      reason: 'Banyak goresan keluar dari bentuk huruf. Coba ikuti garis panduan.',
    }
  }

  if (coverage < 0.48) {
    return {
      isCorrect: false,
      reason: 'Bentuk huruf belum lengkap. Lengkapi semua goresan huruf.',
    }
  }

  return {
    isCorrect: true,
    reason: 'Tulisanmu sudah sesuai dengan bentuk huruf!',
  }
}

/**
 * Evaluates a multi-character word by checking each character cell individually.
 * Returns per-cell pass/fail breakdown so the UI can highlight only cells needing correction.
 */
export function evaluateWordHandwriting(
  chars: string[],
  cellStrokes: StrokeData[][],
  canvasLogicalSize = 360,
): WordHandwritingEvaluation {
  if (chars.length === 0) {
    return {
      isCorrect: false,
      reason: 'Tidak ada huruf target untuk diperiksa.',
      cellResults: [],
    }
  }

  const cellResults: WordCellEvaluation[] = chars.map((ch, idx) => {
    const strokes = cellStrokes[idx] ?? []
    const res = evaluateHandwriting(ch, strokes, canvasLogicalSize)
    return {
      char: ch,
      isCorrect: res.isCorrect,
      reason: res.reason,
    }
  })

  const firstFailIdx = cellResults.findIndex((r) => !r.isCorrect)
  if (firstFailIdx === -1) {
    return {
      isCorrect: true,
      reason:
        chars.length === 1
          ? `Tulisan "${chars[0]}" sudah tepat!`
          : `Mantap! Seluruh ${chars.length} huruf kata "${chars.join('')}" sudah tertulis dengan tepat!`,
      cellResults,
    }
  }

  const failed = cellResults[firstFailIdx]
  return {
    isCorrect: false,
    reason:
      chars.length === 1
        ? failed.reason
        : `Kotak ke-${firstFailIdx + 1} (${failed.char}): ${failed.reason}`,
    cellResults,
  }
}
