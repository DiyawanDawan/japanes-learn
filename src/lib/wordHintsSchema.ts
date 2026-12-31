import type { WordHintEntry } from '@/types/curriculum'

const MAX_WORD_HINTS = 60

function cleanOptionalText(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLen) : null
}

/**
 * Validates and sanitizes an incoming word_hints payload from admin forms/API.
 * Returns null when empty or invalid so callers can persist SQL NULL cleanly.
 */
export function sanitizeWordHints(
  raw: unknown,
  options?: { isJapanese?: boolean },
): WordHintEntry[] | null {
  if (!Array.isArray(raw)) return null
  const allowJapaneseFields = options?.isJapanese !== false
  const out: WordHintEntry[] = []

  for (const item of raw) {
    if (out.length >= MAX_WORD_HINTS) break
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>

    const token = cleanOptionalText(rec.token, 80)
    const meaning = cleanOptionalText(rec.meaning, 200)
    if (!token || !meaning) continue

    const entry: WordHintEntry = {
      token,
      meaning,
    }

    const romaji = cleanOptionalText(rec.romaji, 120)
    if (romaji) entry.romaji = romaji

    if (allowJapaneseFields) {
      const kanji = cleanOptionalText(rec.kanji, 80)
      if (kanji) entry.kanji = kanji

      const furigana = cleanOptionalText(rec.furigana, 120)
      if (furigana) entry.furigana = furigana
    }

    const note = cleanOptionalText(rec.note, 160)
    if (note) entry.note = note

    out.push(entry)
  }

  return out.length > 0 ? out : null
}

/**
 * Safely reads a stored Prisma JsonB word_hints column into a typed array.
 */
export function readWordHints(raw: unknown): WordHintEntry[] {
  return sanitizeWordHints(raw) ?? []
}
