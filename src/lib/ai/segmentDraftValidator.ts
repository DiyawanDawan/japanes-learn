import type {
  SegmentAiBankSentenceCandidate,
  SegmentAiBankWordCandidate,
  SegmentAiContentType,
  SegmentAiContextSnapshot,
  SegmentAiDiffSummary,
  SegmentAiDraftMaterial,
  SegmentAiDraftStatus,
  SegmentAiRawMaterial,
  SegmentAiRawOutput,
  SegmentAiWarning,
} from '../aiSegmentTypes'
import {
  ALLOWED_STANDARD_EXERCISE_TYPES,
  DEFAULT_TREE_EXERCISE_TYPES,
} from '../exerciseTypes'
import {
  containsKanji,
  normalizeFuriganaOkurigana,
  stripRubyBrackets,
} from '../openRouterWordHints'
import { sanitizeWordHints } from '../wordHintsSchema'

const CJK_OR_KANA_RE = /[\u3040-\u30FF\u4E00-\u9FFF]/
const PURE_KANA_RE = /^[\u3040-\u30FF\u30FC]+$/
const NON_TOKEN_RE = /[^a-z0-9\u3040-\u30FF\u4E00-\u9FFF\u30FC]+/g
const ALT_SEP_RE = /[/,;|]+/

// Symbols/annotations that break or pollute ja-JP TTS pronunciation
const ILLEGAL_TTS_RE =
  /\[[^[\]]*\]|[～〜~]|[\u2160-\u217F]|[\u2460-\u2473]|[（(][^）)]*[）)]/g

const TRAILING_PUNCT_RE = /[。、.,!?！？\s]+$/g
const LEADING_PUNCT_RE = /^[。、.,!?！？\s]+/g

function foldMacrons(input: string): string {
  return input
    .replace(/ā/g, 'a')
    .replace(/ī/g, 'i')
    .replace(/ū/g, 'u')
    .replace(/ē/g, 'e')
    .replace(/ō/g, 'o')
}

/**
 * Ported from Flutter `answer_spoiler_guard.dart` for Web/Flutter parity.
 * Normalizes text into lowercase alphanumeric/kana/kanji tokens with
 * punctuation, parentheses, and macrons stripped.
 */
export function normalizeAnswerTokens(raw: string): string[] {
  const folded = foldMacrons(raw.toLowerCase())
  const cleaned = folded.replace(NON_TOKEN_RE, ' ').trim()
  if (!cleaned) return []
  return cleaned.split(/\s+/).filter(Boolean)
}

/**
 * Detects whether `text` (e.g. meaning or exampleNote) leaks any candidate
 * answer from `answerCandidates` (kana, kanji, or romaji reading).
 */
export function leaksAnswer(
  text: string | null | undefined,
  answerCandidates: ReadonlyArray<string | null | undefined>,
  options?: { isCharacter?: boolean },
): boolean {
  if (!text || !text.trim()) return false

  const textTokens = normalizeAnswerTokens(text)
  if (textTokens.length === 0) return false
  const textTokenSet = new Set(textTokens)
  const joinedText = ` ${textTokens.join(' ')} `
  const compactText = foldMacrons(text.toLowerCase()).replace(NON_TOKEN_RE, '')
  const isCharacter = Boolean(options?.isCharacter)

  for (const rawCandidate of answerCandidates) {
    if (!rawCandidate || !rawCandidate.trim()) continue

    const variants = rawCandidate
      .split(ALT_SEP_RE)
      .map((v) => v.trim())
      .filter(Boolean)

    for (const variant of variants) {
      if (CJK_OR_KANA_RE.test(variant)) {
        const kanaCore = variant.toLowerCase().replace(NON_TOKEN_RE, '')
        if (kanaCore.length > 0 && compactText.includes(kanaCore)) {
          return true
        }
        continue
      }

      const candTokens = normalizeAnswerTokens(variant)
      if (candTokens.length === 0) continue

      if (candTokens.length === 1) {
        const single = candTokens[0]
        // Avoid false positives on short Indonesian function words ("ya", "di", "ke", "a")
        // unless this is specifically a character-reading prompt.
        if (!isCharacter && single.length < 3) continue
        if (textTokenSet.has(single)) return true
      } else {
        const joinedCand = ` ${candTokens.join(' ')} `
        if (joinedText.includes(joinedCand)) return true
      }
    }
  }

  return false
}

export interface SanitizedAudioResult {
  cleaned: string
  wasModified: boolean
  isEmpty: boolean
}

/**
 * Strips TTS-unsafe markup (`[...]`, `～`, `〜`, Roman numerals `Ⅰ/Ⅱ/Ⅲ`,
 * circled numbers `①–⑳`, and parenthetical glosses `（...）`/`(...)`) from
 * `audioText` so Web Speech API and Flutter TTS read cleanly.
 */
export function sanitizeSegmentAudioText(
  rawAudioText: string | null | undefined,
  fallbackExpression: string,
): SanitizedAudioResult {
  const original = (rawAudioText ?? '').trim()
  const source = original || fallbackExpression.trim()
  const stripped = source
    .replace(ILLEGAL_TTS_RE, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)

  const hadIllegalInOriginal =
    original.length > 0 &&
    (ILLEGAL_TTS_RE.test(original) || stripped !== original.replace(/\s+/g, ' ').trim())
  ILLEGAL_TTS_RE.lastIndex = 0

  return {
    cleaned: stripped,
    wasModified: hadIllegalInOriginal,
    isEmpty: stripped.length === 0,
  }
}

/**
 * Generates normalized lookup keys for matching expressions like
 * `わたし（私）` or `わたしは マイク・ミラーです。` against DB Single Source
 * of Truth rows in `HiraganaWord` and `ReadingSentence`.
 */
export function extractLookupKeys(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed) return []

  const keys = new Set<string>()
  const add = (val: string) => {
    const base = val
      .trim()
      .replace(LEADING_PUNCT_RE, '')
      .replace(TRAILING_PUNCT_RE, '')
      .replace(/\s+/g, ' ')
      .toLowerCase()
    if (base) keys.add(base)
    const compact = base.replace(/\s+/g, '')
    if (compact) keys.add(compact)
  }

  add(trimmed)

  // Handle glosses like `わたし（私）` -> both `わたし` and `私`
  const parenMatch = trimmed.match(/^([^（(]+)[（(]([^）)]+)[）)]$/)
  if (parenMatch) {
    add(parenMatch[1])
    add(parenMatch[2])
  } else {
    const withoutParens = trimmed.replace(/[（(][^）)]*[）)]/g, ' ')
    add(withoutParens)
  }

  return Array.from(keys)
}

function inferContentType(
  rawType: unknown,
  expression: string,
  isJapanese: boolean,
): SegmentAiContentType {
  if (rawType === 'character' || rawType === 'word' || rawType === 'sentence') {
    return rawType
  }
  const trimmed = expression.trim()
  if (/\s/.test(trimmed) || /[。！？.!?]/.test(trimmed)) {
    return 'sentence'
  }
  const chars = Array.from(trimmed)
  if (isJapanese && PURE_KANA_RE.test(trimmed) && chars.length <= 2) {
    return 'character'
  }
  if (!isJapanese && chars.length === 1) {
    return 'character'
  }
  return 'word'
}

export function evaluateDraftWarnings(params: {
  expression: string
  contentType: SegmentAiContentType
  reading: string
  meaning: string
  exampleNote: string
  audioText: string
  audioWasCleaned?: boolean
  isDuplicateExisting?: boolean
  isDuplicateInDraft?: boolean
  isJapanese: boolean
}): SegmentAiWarning[] {
  const warnings: SegmentAiWarning[] = []
  const isCharacter = params.contentType === 'character'

  const answerCandidates: string[] = [params.expression]
  if (params.reading.trim()) answerCandidates.push(params.reading)

  if (leaksAnswer(params.meaning, answerCandidates, { isCharacter })) {
    warnings.push({
      code: 'spoiler_in_meaning',
      message: 'Arti terdeteksi mengandung bocoran bacaan/jawaban.',
    })
  }

  if (
    params.exampleNote.trim() &&
    leaksAnswer(params.exampleNote, answerCandidates, { isCharacter })
  ) {
    warnings.push({
      code: 'spoiler_in_note',
      message: 'Catatan mengandung bacaan/jawaban yang berisiko membocorkan soal.',
    })
  }

  if (params.audioText.trim().length === 0) {
    warnings.push({
      code: 'audio_empty',
      message: 'Teks audio kosong; isi teks bersih untuk pelafalan.',
    })
  } else if (params.audioWasCleaned) {
    warnings.push({
      code: 'audio_cleaned',
      message: 'Teks audio otomatis dibersihkan dari tanda baca/simbol non-vokal.',
    })
  }

  if (params.isJapanese && !params.reading.trim()) {
    warnings.push({
      code: 'missing_reading',
      message: 'Cara baca (kana/romaji) masih kosong.',
    })
  }

  if (params.isDuplicateExisting) {
    warnings.push({
      code: 'duplicate_existing',
      message: 'Ungkapan sudah ada di materi segmen saat ini.',
    })
  }

  if (params.isDuplicateInDraft) {
    warnings.push({
      code: 'duplicate_in_draft',
      message: 'Duplikat dengan baris lain di dalam draf ini.',
    })
  }

  return warnings
}

export function deriveDraftStatus(params: {
  wordId: string | null
  sentenceId: string | null
  warnings: ReadonlyArray<SegmentAiWarning>
}): SegmentAiDraftStatus {
  if (params.warnings.length > 0) return 'needs_check'
  if (params.wordId || params.sentenceId) return 'bank_fk'
  return 'new'
}

export function filterAndValidateExerciseTypes(
  rawExerciseTypes: unknown,
  drafts: ReadonlyArray<SegmentAiDraftMaterial>,
  fallbackExisting: ReadonlyArray<string>,
): { exerciseTypes: string[]; droppedExerciseTypes: string[] } {
  const dropped: string[] = []
  const accepted: string[] = []
  const seen = new Set<string>()

  if (Array.isArray(rawExerciseTypes)) {
    for (const item of rawExerciseTypes) {
      const raw = String(item ?? '').trim()
      if (!raw) continue
      const key = raw.toLowerCase()
      if (!ALLOWED_STANDARD_EXERCISE_TYPES.has(key)) {
        if (!dropped.includes(raw)) dropped.push(raw)
        continue
      }
      if (!seen.has(key)) {
        seen.add(key)
        accepted.push(key)
      }
    }
  }

  // Compatibility guard: avoid incompatible exercise modes for the generated items
  const hasCharacter = drafts.some(
    (d) => d.contentType === 'character' || Array.from(d.expression.trim()).length <= 2,
  )
  const hasMultiUnit = drafts.some(
    (d) =>
      d.contentType === 'sentence' ||
      /\s/.test(d.expression.trim()) ||
      Array.from(d.expression.trim()).length >= 2,
  )

  const compatible = accepted.filter((key) => {
    if (key === 'writing_canvas' && !hasCharacter) {
      dropped.push(key)
      return false
    }
    if ((key === 'word_bank' || key === 'fill_blank') && !hasMultiUnit) {
      dropped.push(key)
      return false
    }
    return true
  })

  if (compatible.length > 0) {
    return { exerciseTypes: compatible, droppedExerciseTypes: dropped }
  }

  const validExisting = fallbackExisting
    .map((k) => k.trim().toLowerCase())
    .filter((k) => ALLOWED_STANDARD_EXERCISE_TYPES.has(k))

  return {
    exerciseTypes:
      validExisting.length > 0
        ? Array.from(new Set(validExisting))
        : [...DEFAULT_TREE_EXERCISE_TYPES],
    droppedExerciseTypes: dropped,
  }
}

export interface ValidatedSegmentDraftResult {
  rationale: string
  exerciseRationale: string
  drafts: SegmentAiDraftMaterial[]
  exerciseTypes: string[]
  droppedExerciseTypes: string[]
  diff: SegmentAiDiffSummary
}

/**
 * Full server-side validator, sanitizer, anti-spoiler checker, and FK matcher
 * for raw AI output. Strictly read-only — never touches Prisma/DB.
 */
export function validateAndMatchSegmentDraft(params: {
  rawOutput: SegmentAiRawOutput
  context: SegmentAiContextSnapshot
  maxItems?: number
}): ValidatedSegmentDraftResult {
  const { rawOutput, context } = params
  const isJapanese = context.language.code.toLowerCase() === 'ja'
  const maxItems = Math.max(5, Math.min(25, params.maxItems ?? 20))

  // Build FK lookup maps from Single Source of Truth bank candidates
  const wordByKey = new Map<string, SegmentAiBankWordCandidate>()
  for (const w of context.bankWords) {
    for (const key of extractLookupKeys(w.word)) {
      if (!wordByKey.has(key)) wordByKey.set(key, w)
    }
    if (w.kanji) {
      for (const key of extractLookupKeys(w.kanji)) {
        if (!wordByKey.has(key)) wordByKey.set(key, w)
      }
    }
  }

  const sentenceByKey = new Map<string, SegmentAiBankSentenceCandidate>()
  for (const s of context.bankSentences) {
    for (const key of extractLookupKeys(s.sentence)) {
      if (!sentenceByKey.has(key)) sentenceByKey.set(key, s)
    }
    if (s.kanjiSentence) {
      for (const key of extractLookupKeys(s.kanjiSentence)) {
        if (!sentenceByKey.has(key)) sentenceByKey.set(key, s)
      }
    }
  }

  // Build normalized existing material key set for duplicate detection
  const existingKeys = new Set<string>()
  for (const m of context.existingMaterials) {
    for (const key of extractLookupKeys(m.expression)) {
      existingKeys.add(key)
    }
  }

  const seenDraftKeys = new Set<string>()
  const rawList = Array.isArray(rawOutput.materials)
    ? (rawOutput.materials as SegmentAiRawMaterial[])
    : []

  const drafts: SegmentAiDraftMaterial[] = []

  for (let i = 0; i < rawList.length && drafts.length < maxItems; i++) {
    const item = rawList[i]
    if (!item || typeof item !== 'object') continue

    const expression = String(item.expression ?? '').trim().slice(0, 240)
    const meaning = String(item.meaning ?? '').trim().slice(0, 400)
    if (!expression || !meaning) continue

    const contentType = inferContentType(item.contentType, expression, isJapanese)
    const exprKeys = extractLookupKeys(expression)

    // Match FK against HiraganaWord / ReadingSentence
    let matchedWord: SegmentAiBankWordCandidate | undefined
    let matchedSentence: SegmentAiBankSentenceCandidate | undefined

    if (contentType === 'sentence') {
      for (const k of exprKeys) {
        matchedSentence = sentenceByKey.get(k)
        if (matchedSentence) break
      }
    } else {
      for (const k of exprKeys) {
        matchedWord = wordByKey.get(k)
        if (matchedWord) break
      }
      if (!matchedWord) {
        for (const k of exprKeys) {
          matchedSentence = sentenceByKey.get(k)
          if (matchedSentence) break
        }
      }
    }

    const wordId = matchedWord?.id ?? null
    const sentenceId = wordId ? null : (matchedSentence?.id ?? null)

    const rawReading = String(item.reading ?? '').trim().slice(0, 200)
    const reading =
      rawReading ||
      matchedWord?.romaji ||
      matchedSentence?.romaji ||
      ''

    const exampleNote = String(item.exampleNote ?? '').trim().slice(0, 800)

    const rawAudioText =
      typeof item.audioText === 'string' ? item.audioText : undefined
    const audioResult = sanitizeSegmentAudioText(rawAudioText, expression)

    let kanjiForm: string | null = null
    let furigana: string | null = null
    if (isJapanese) {
      const rawKanji =
        typeof item.kanjiForm === 'string' && item.kanjiForm.trim()
          ? stripRubyBrackets(item.kanjiForm.trim()).slice(0, 240)
          : matchedWord?.kanji?.trim() || matchedSentence?.kanjiSentence?.trim() || ''
      if (rawKanji && containsKanji(rawKanji)) {
        kanjiForm = rawKanji
      }

      const rawFuri =
        typeof item.furigana === 'string' && item.furigana.trim()
          ? normalizeFuriganaOkurigana(item.furigana.trim()).slice(0, 500)
          : matchedWord?.furigana?.trim() || matchedSentence?.furigana?.trim() || ''
      if (kanjiForm && rawFuri && containsKanji(rawFuri)) {
        furigana = normalizeFuriganaOkurigana(rawFuri)
      }
    }

    const wordHints = sanitizeWordHints(item.wordHints, { isJapanese }) ?? undefined

    const isDuplicateExisting = exprKeys.some((k) => existingKeys.has(k))
    const isDuplicateInDraft = exprKeys.some((k) => seenDraftKeys.has(k))
    for (const k of exprKeys) seenDraftKeys.add(k)

    const warnings = evaluateDraftWarnings({
      expression,
      contentType,
      reading,
      meaning,
      exampleNote,
      audioText: audioResult.cleaned,
      audioWasCleaned: audioResult.wasModified,
      isDuplicateExisting,
      isDuplicateInDraft,
      isJapanese,
    })

    const status = deriveDraftStatus({ wordId, sentenceId, warnings })

    drafts.push({
      tempId: `draft-${drafts.length + 1}`,
      selected: !isDuplicateInDraft,
      status,
      wordId,
      sentenceId,
      expression,
      kanjiForm,
      furigana,
      ...(wordHints ? { wordHints } : {}),
      contentType,
      reading,
      meaning,
      exampleNote,
      audioUrl: null,
      audioText: audioResult.cleaned,
      warnings,
    })
  }

  const { exerciseTypes, droppedExerciseTypes } = filterAndValidateExerciseTypes(
    rawOutput.exerciseTypes,
    drafts,
    context.topic.exerciseTypes,
  )

  const oldExerciseTypes = [...context.topic.exerciseTypes]
  const oldSet = new Set(oldExerciseTypes)
  const nextSet = new Set(exerciseTypes)

  const diff: SegmentAiDiffSummary = {
    existingCount: context.existingMaterials.length,
    draftCount: drafts.length,
    bankFkCount: drafts.filter((d) => d.status === 'bank_fk').length,
    newCount: drafts.filter((d) => d.status === 'new').length,
    needsCheckCount: drafts.filter((d) => d.status === 'needs_check').length,
    duplicateCount: drafts.filter((d) =>
      d.warnings.some(
        (w) => w.code === 'duplicate_existing' || w.code === 'duplicate_in_draft',
      ),
    ).length,
    oldExerciseTypes,
    suggestedExerciseTypes: exerciseTypes,
    addedExerciseTypes: exerciseTypes.filter((k) => !oldSet.has(k)),
    removedExerciseTypes: oldExerciseTypes.filter((k) => !nextSet.has(k)),
  }

  const rationale =
    typeof rawOutput.rationale === 'string' && rawOutput.rationale.trim()
      ? rawOutput.rationale.trim().slice(0, 400)
      : `Menyiapkan ${drafts.length} draf materi untuk segmen "${context.topic.title}".`

  const charCount = drafts.filter((d) => d.contentType === 'character').length
  const wordCount = drafts.filter((d) => d.contentType === 'word').length
  const sentenceCount = drafts.filter((d) => d.contentType === 'sentence').length
  const compositionParts: string[] = []
  if (charCount > 0) compositionParts.push(`${charCount} huruf`)
  if (wordCount > 0) compositionParts.push(`${wordCount} kosakata`)
  if (sentenceCount > 0) compositionParts.push(`${sentenceCount} kalimat`)

  const exerciseRationale =
    typeof rawOutput.exerciseRationale === 'string' &&
    rawOutput.exerciseRationale.trim()
      ? rawOutput.exerciseRationale.trim().slice(0, 240)
      : `Direkomendasikan ${exerciseTypes.length} mode latihan yang paling sesuai dengan komposisi ${compositionParts.join(', ') || `${drafts.length} materi`} pada segmen ini.`

  return {
    rationale,
    exerciseRationale,
    drafts,
    exerciseTypes,
    droppedExerciseTypes,
    diff,
  }
}
