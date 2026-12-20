import type { HiraganaWordItem } from '../data/hiraganaData'

export const VOCABULARY_REVIEW_SESSION_SIZE = 5

const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30]
const AGAIN_INTERVAL_MINUTES = 10

export interface VocabularyReviewRecord {
  dueAt: number
  intervalDays: number
  repetitions: number
  reviewedAt: number
}

export type VocabularyReviewRecords = Record<string, VocabularyReviewRecord>
export type VocabularyReviewRating = 'again' | 'easy'

function isVocabularyReviewRecord(value: unknown): value is VocabularyReviewRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false

  const record = value as Record<string, unknown>
  return (
    typeof record.dueAt === 'number' &&
    Number.isFinite(record.dueAt) &&
    typeof record.intervalDays === 'number' &&
    Number.isFinite(record.intervalDays) &&
    Number.isInteger(record.repetitions) &&
    typeof record.reviewedAt === 'number' &&
    Number.isFinite(record.reviewedAt)
  )
}

export function getVocabularyReviewStorageKey(playerKey: string) {
  return `hiragana_dojo_vocab_review_v1:${encodeURIComponent(playerKey || 'guest')}`
}

export function parseVocabularyReviewRecords(raw: string | null): VocabularyReviewRecords {
  if (!raw) return {}

  const parsed: unknown = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Data pengulangan kosakata tidak valid.')
  }

  const records: VocabularyReviewRecords = {}
  for (const [word, value] of Object.entries(parsed)) {
    if (!isVocabularyReviewRecord(value)) {
      throw new Error('Data pengulangan kosakata tidak valid.')
    }
    records[word] = value
  }
  return records
}

export function getNextEasyIntervalDays(previous?: VocabularyReviewRecord) {
  const nextRepetition = (previous?.repetitions ?? 0) + 1
  return REVIEW_INTERVALS_DAYS[Math.min(nextRepetition - 1, REVIEW_INTERVALS_DAYS.length - 1)]
}

export function scheduleVocabularyReview(
  previous: VocabularyReviewRecord | undefined,
  rating: VocabularyReviewRating,
  now = Date.now(),
): VocabularyReviewRecord {
  if (rating === 'again') {
    return {
      dueAt: now + AGAIN_INTERVAL_MINUTES * 60 * 1000,
      intervalDays: 0,
      repetitions: 0,
      reviewedAt: now,
    }
  }

  const intervalDays = getNextEasyIntervalDays(previous)
  return {
    dueAt: now + intervalDays * 24 * 60 * 60 * 1000,
    intervalDays,
    repetitions: (previous?.repetitions ?? 0) + 1,
    reviewedAt: now,
  }
}

export function getReviewableWords(
  words: HiraganaWordItem[],
  records: VocabularyReviewRecords,
  now = Date.now(),
) {
  const due = words
    .filter((word) => records[word.word] && records[word.word].dueAt <= now)
    .sort((a, b) => records[a.word].dueAt - records[b.word].dueAt)
  const unseen = words.filter((word) => !records[word.word])

  return [...due, ...unseen]
}
