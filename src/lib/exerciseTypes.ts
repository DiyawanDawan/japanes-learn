export interface ExerciseOption {
  key: string
  label: string
}

export const TREE_EXERCISE_OPTIONS: ExerciseOption[] = [
  { key: 'audio_card', label: 'Kartu Audio' },
  { key: 'multiple_choice', label: 'Pilihan Ganda' },
  { key: 'word_bank', label: 'Susun Kata/Kalimat' },
  { key: 'match_pairs', label: 'Cocokkan Pasangan' },
  { key: 'match_audio', label: 'Cocokkan Suara' },
  { key: 'fill_blank', label: 'Lengkapi Kalimat' },
  { key: 'type_answer', label: 'Ketik Jawaban' },
  { key: 'writing_canvas', label: 'Kanvas Menulis' },
  { key: 'writing_word', label: 'Tulis Kata' },
  { key: 'listening', label: 'Listening' },
  { key: 'review_quiz', label: 'Kuis Campuran' },
  { key: 'gojuon_chart', label: 'Tabel Gojūon' },
]

export const CUSTOM_BASE_MODE_OPTIONS: ExerciseOption[] = [
  { key: 'multiple_choice', label: 'Pilihan Ganda' },
  { key: 'word_bank', label: 'Susun Kata / Kalimat' },
  { key: 'fill_blank', label: 'Lengkapi Kalimat' },
  { key: 'type_answer', label: 'Ketik Jawaban' },
  { key: 'writing_canvas', label: 'Kanvas Menulis' },
  { key: 'writing_word', label: 'Tulis Kata' },
  { key: 'listening', label: 'Listening (Audio)' },
  { key: 'match_pairs', label: 'Cocokkan Pasangan' },
  { key: 'match_audio', label: 'Cocokkan Suara' },
  { key: 'audio_card', label: 'Kartu Materi' },
]

export const ALLOWED_STANDARD_EXERCISE_TYPES = new Set(
  TREE_EXERCISE_OPTIONS.map((o) => o.key),
)

export const DEFAULT_TREE_EXERCISE_TYPES = [
  'word_bank',
  'multiple_choice',
  'match_pairs',
]

const EXERCISE_LABEL_MAP = new Map<string, string>(
  TREE_EXERCISE_OPTIONS.map((o) => [o.key, o.label] as const),
)

export function isCustomExerciseToken(token: string): boolean {
  return token.trim().toLowerCase().startsWith('custom:')
}

export function parseExerciseToken(raw: string): {
  raw: string
  isCustom: boolean
  baseMode: string
  label: string
} {
  const trimmed = raw.trim()
  const lower = trimmed.toLowerCase()
  if (lower.startsWith('custom:')) {
    const rest = trimmed.slice('custom:'.length)
    const sepIdx = rest.indexOf(':')
    if (sepIdx > 0) {
      const candidateMode = rest.slice(0, sepIdx).trim().toLowerCase()
      const customLabel = rest.slice(sepIdx + 1).trim().slice(0, 48)
      const baseMode = ALLOWED_STANDARD_EXERCISE_TYPES.has(candidateMode)
        ? candidateMode
        : 'multiple_choice'
      if (customLabel) {
        return {
          raw: `custom:${baseMode}:${customLabel}`,
          isCustom: true,
          baseMode,
          label: customLabel,
        }
      }
    }
    const fallbackLabel = rest.replace(/:/g, ' ').trim().slice(0, 48) || 'Latihan Custom'
    return {
      raw: `custom:multiple_choice:${fallbackLabel}`,
      isCustom: true,
      baseMode: 'multiple_choice',
      label: fallbackLabel,
    }
  }

  return {
    raw: lower,
    isCustom: false,
    baseMode: lower,
    label: EXERCISE_LABEL_MAP.get(lower) ?? trimmed,
  }
}

export function buildCustomExerciseToken(baseMode: string, label: string): string | null {
  const safeLabel = label.replace(/[:\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48)
  if (!safeLabel) return null
  const safeMode = ALLOWED_STANDARD_EXERCISE_TYPES.has(baseMode.trim().toLowerCase())
    ? baseMode.trim().toLowerCase()
    : 'multiple_choice'
  return `custom:${safeMode}:${safeLabel}`
}

export function formatExerciseLabel(token: string): string {
  return parseExerciseToken(token).label
}

export function normalizeExerciseTypes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_TREE_EXERCISE_TYPES
  const seen = new Set<string>()
  const out: string[] = []

  for (const item of raw) {
    const trimmed = String(item ?? '').trim()
    if (!trimmed) continue
    const lower = trimmed.toLowerCase()
    if (ALLOWED_STANDARD_EXERCISE_TYPES.has(lower)) {
      if (!seen.has(lower)) {
        seen.add(lower)
        out.push(lower)
      }
      continue
    }
    if (lower.startsWith('custom:')) {
      const parsed = parseExerciseToken(trimmed)
      const dedupeKey = parsed.raw.toLowerCase()
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey)
        out.push(parsed.raw)
      }
    }
  }

  return out.length > 0 ? out : DEFAULT_TREE_EXERCISE_TYPES
}
