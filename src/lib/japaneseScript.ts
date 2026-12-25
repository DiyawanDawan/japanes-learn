export const JAPANESE_SCRIPTS = ['hiragana', 'katakana', 'kanji', 'campuran'] as const

export type JapaneseScript = (typeof JAPANESE_SCRIPTS)[number]

export const SCRIPT_META: Record<
  JapaneseScript,
  { label: string; badgeCls: string; desc: string }
> = {
  hiragana: {
    label: 'Hiragana',
    badgeCls: 'bg-[#9e2431]/10 text-[#9e2431]',
    desc: 'あ い う — aksara asli Jepang',
  },
  katakana: {
    label: 'Katakana',
    badgeCls: 'bg-[#005e5a]/10 text-[#005e5a]',
    desc: 'ア イ ウ — kata serapan asing',
  },
  kanji: {
    label: 'Kanji',
    badgeCls: 'bg-amber-100 text-amber-800',
    desc: '日 本 語 — huruf makna',
  },
  campuran: {
    label: 'Campuran',
    badgeCls: 'bg-[#6d28d9]/10 text-[#6d28d9]',
    desc: 'Gabungan Hiragana / Katakana / Kanji',
  },
}

export function isJapaneseScript(value: unknown): value is JapaneseScript {
  return (
    typeof value === 'string' &&
    (JAPANESE_SCRIPTS as readonly string[]).includes(value.toLowerCase())
  )
}

export function normalizeScript(value: unknown, fallbackText?: string): JapaneseScript {
  if (typeof value === 'string' && value.trim()) {
    const lower = value.trim().toLowerCase()
    if (isJapaneseScript(lower)) return lower
  }
  if (fallbackText) return detectJapaneseScript(fallbackText)
  return 'hiragana'
}

export function detectJapaneseScript(text: string): JapaneseScript {
  const s = (text || '').trim()
  if (!s) return 'hiragana'
  const hasHiragana = /[\u3040-\u309F]/.test(s)
  const hasKatakana = /[\u30A0-\u30FF]/.test(s)
  const hasKanji = /[\u4E00-\u9FFF]/.test(s)
  const kinds = [hasHiragana, hasKatakana, hasKanji].filter(Boolean).length
  if (kinds > 1) return 'campuran'
  if (hasKatakana) return 'katakana'
  if (hasKanji) return 'kanji'
  return 'hiragana'
}

export function parseScriptList(value: unknown): JapaneseScript[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : []
  const unique = new Set<JapaneseScript>()
  for (const item of raw) {
    const lower = String(item ?? '').trim().toLowerCase()
    if (isJapaneseScript(lower)) unique.add(lower)
  }
  return JAPANESE_SCRIPTS.filter((s) => unique.has(s))
}

export function collectAvailableScripts(
  records: ReadonlyArray<{ script?: string | null }>,
): JapaneseScript[] {
  const found = new Set<JapaneseScript>()
  for (const r of records) {
    const lower = String(r.script ?? '').trim().toLowerCase()
    if (isJapaneseScript(lower)) found.add(lower)
  }
  return JAPANESE_SCRIPTS.filter((s) => found.has(s))
}
