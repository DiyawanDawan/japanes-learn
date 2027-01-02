import type { WordHintEntry } from '@/types/curriculum'

/**
 * Shared TypeScript contracts for the AI-Assisted Segment Material Editor.
 *
 * Strictly aligned with existing Prisma/Supabase tables:
 * - curriculum_units (CurriculumUnit)
 * - unit_sections (UnitSection)
 * - section_topics (SectionTopic — exercise_types[])
 * - topic_materials (TopicMaterial — word_id, sentence_id, expression, content_type,
 *   reading, meaning, example_note, audio_url, audio_text, kanji_form, furigana,
 *   word_hints, sort_order, is_active)
 * - HiraganaWord & ReadingSentence (Single Source of Truth FK targets)
 */

export const SEGMENT_AI_MIN_COUNT = 5
export const SEGMENT_AI_DEFAULT_COUNT = 10
export const SEGMENT_AI_MAX_COUNT = 20
export const SEGMENT_AI_MAX_INSTRUCTION_LEN = 400

export type SegmentAiProviderKind = 'auto' | 'google' | 'openrouter'

export interface SegmentAiProviderChoice {
  id: string
  label: string
  provider: SegmentAiProviderKind
  model?: string
  available: boolean
}

export type SegmentAiMixPreference =
  | 'balanced'
  | 'vocab_focus'
  | 'sentence_focus'
  | 'with_characters'

export type SegmentAiContentType = 'character' | 'word' | 'sentence'

export type SegmentAiDraftStatus = 'bank_fk' | 'new' | 'needs_check'

export type SegmentAiSaveMode = 'append' | 'replace'

export type SegmentAiWarningCode =
  | 'spoiler_in_meaning'
  | 'spoiler_in_note'
  | 'duplicate_existing'
  | 'duplicate_in_draft'
  | 'audio_cleaned'
  | 'audio_empty'
  | 'missing_reading'
  | 'exercise_mismatch'

export interface SegmentAiWarning {
  code: SegmentAiWarningCode
  message: string
}

/**
 * Raw material shape parsed directly from AI JSON before server-side
 * sanitization, anti-spoiler checking, and FK matching.
 */
export interface SegmentAiRawMaterial {
  expression?: unknown
  kanjiForm?: unknown
  furigana?: unknown
  wordHints?: unknown
  contentType?: unknown
  reading?: unknown
  meaning?: unknown
  exampleNote?: unknown
  audioText?: unknown
}

export interface SegmentAiRawOutput {
  rationale?: unknown
  exerciseRationale?: unknown
  exerciseTypes?: unknown
  materials?: unknown
}

/**
 * Server-validated draft row returned by POST /api/admin/segment-ai/preview
 * and edited inline inside SegmentAiReviewTable before confirmation.
 */
export interface SegmentAiDraftMaterial {
  tempId: string
  selected: boolean
  status: SegmentAiDraftStatus
  wordId: string | null
  sentenceId: string | null
  expression: string
  kanjiForm: string | null
  furigana: string | null
  wordHints?: WordHintEntry[]
  contentType: SegmentAiContentType
  reading: string
  meaning: string
  exampleNote: string
  audioUrl: string | null
  audioText: string
  warnings: SegmentAiWarning[]
}

export interface SegmentAiDiffSummary {
  existingCount: number
  draftCount: number
  bankFkCount: number
  newCount: number
  needsCheckCount: number
  duplicateCount: number
  oldExerciseTypes: string[]
  suggestedExerciseTypes: string[]
  addedExerciseTypes: string[]
  removedExerciseTypes: string[]
}

/**
 * Read-only context loaded from Supabase/Prisma before invoking AI.
 */
export interface SegmentAiBankWordCandidate {
  id: string
  word: string
  kanji: string | null
  furigana: string | null
  romaji: string
  meaningId: string
  category: string
  script: string
  level: number
}

export interface SegmentAiBankSentenceCandidate {
  id: string
  sentence: string
  kanjiSentence: string | null
  furigana: string | null
  romaji: string
  meaningId: string
  script: string
  level: number
}

export interface SegmentAiExistingMaterialSummary {
  id: string
  expression: string
  contentType: string
  reading: string | null
  meaning: string
  wordId: string | null
  sentenceId: string | null
  isActive: boolean
}

export interface SegmentAiDetectedChapter {
  book: number
  chapter: number
  categoryHint: string
}

export interface SegmentAiContextSnapshot {
  language: {
    id: string
    code: string
    name: string
  }
  unit: {
    id: string
    title: string
    unitNumber: number
    description: string | null
    guidebookText: string | null
    levelCode: string
    levelName: string
    levelSortOrder: number
  }
  section: {
    id: string
    title: string
    description: string | null
    nodeType: string
  }
  topic: {
    id: string
    title: string
    subtitle: string | null
    exerciseTypes: string[]
  }
  siblingTopics: Array<{
    id: string
    title: string
    exerciseTypes: string[]
    materialCount: number
  }>
  existingMaterials: SegmentAiExistingMaterialSummary[]
  detectedChapter: SegmentAiDetectedChapter | null
  bankWords: SegmentAiBankWordCandidate[]
  bankSentences: SegmentAiBankSentenceCandidate[]
}

/**
 * API contracts for POST /api/admin/segment-ai/preview (Read-Only / Zero DB Write)
 */
export interface SegmentAiPreviewRequest {
  topicId: string
  provider?: string
  targetCount?: number
  mixPreference?: SegmentAiMixPreference
  customInstruction?: string
}

export interface SegmentAiPreviewChoicesResponse {
  ok: true
  choices: SegmentAiProviderChoice[]
}

export interface SegmentAiPreviewResponse {
  ok: true
  topicId: string
  providerUsed: string
  usedFallback: boolean
  rationale: string
  exerciseRationale: string
  drafts: SegmentAiDraftMaterial[]
  exerciseTypes: string[]
  droppedExerciseTypes: string[]
  existingExerciseTypes: string[]
  diff: SegmentAiDiffSummary
}

/**
 * API contracts for POST /api/admin/segment-ai/apply (Transactional Save)
 */
export interface SegmentAiApplyMaterialInput {
  wordId?: string | null
  sentenceId?: string | null
  expression: string
  kanjiForm?: string | null
  furigana?: string | null
  wordHints?: WordHintEntry[]
  contentType: SegmentAiContentType | 'auto'
  reading?: string | null
  meaning: string
  exampleNote?: string | null
  audioUrl?: string | null
  audioText?: string | null
  isActive?: boolean
}

export interface SegmentAiApplyRequest {
  topicId: string
  mode: SegmentAiSaveMode
  confirmReplace?: boolean
  updateExerciseTypes?: boolean
  exerciseTypes?: string[]
  materials: SegmentAiApplyMaterialInput[]
}

export interface SegmentAiApplyResponse {
  ok: true
  mode: SegmentAiSaveMode
  createdCount: number
  skippedCount: number
  deletedCount: number
  totalMaterials: number
  exerciseTypes: string[]
}
