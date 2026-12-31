export interface LanguageUiConfig {
  enableWritingCanvas: boolean
  enableGojuon: boolean
  enableKotoBlade: boolean
  enableQuests: boolean
  enableStreakFreeze: boolean
  enableEnergySystem: boolean
  enableSlowAudio: boolean
  enableWordShare: boolean
}

export const DEFAULT_LANGUAGE_UI_CONFIG: LanguageUiConfig = {
  enableWritingCanvas: true,
  enableGojuon: true,
  enableKotoBlade: true,
  enableQuests: true,
  enableStreakFreeze: true,
  enableEnergySystem: true,
  enableSlowAudio: true,
  enableWordShare: true,
}

export function resolveLanguageUiConfig(raw?: Partial<LanguageUiConfig> | null): LanguageUiConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_LANGUAGE_UI_CONFIG
  return {
    enableWritingCanvas: raw.enableWritingCanvas !== false,
    enableGojuon: raw.enableGojuon !== false,
    enableKotoBlade: raw.enableKotoBlade !== false,
    enableQuests: raw.enableQuests !== false,
    enableStreakFreeze: raw.enableStreakFreeze !== false,
    enableEnergySystem: raw.enableEnergySystem !== false,
    enableSlowAudio: raw.enableSlowAudio !== false,
    enableWordShare: raw.enableWordShare !== false,
  }
}

export type TopicMaterialContentType = 'auto' | 'character' | 'word' | 'sentence'

export interface WordHintEntry {
  token: string
  kanji?: string | null
  furigana?: string | null
  romaji?: string | null
  meaning: string
  note?: string | null
}

export interface TopicMaterialConfig {
  id: string
  topicId: string
  wordId?: string | null
  sentenceId?: string | null
  expression: string
  kanjiForm?: string | null
  furigana?: string | null
  wordHints?: WordHintEntry[] | null
  contentType: TopicMaterialContentType
  reading: string | null
  meaning: string
  exampleNote: string | null
  audioUrl: string | null
  audioText?: string | null
  sortOrder: number
  isActive: boolean
}

export interface SectionTopicConfig {
  id: string
  sectionId: string
  title: string
  subtitle: string | null
  description?: string
  exerciseTypes: string[]
  xpReward: number
  sortOrder: number
  isActive: boolean
  materials: TopicMaterialConfig[]
}

export interface UnitSectionConfig {
  id: string
  unitId: string
  title: string
  description: string | null
  nodeType: string
  xpReward: number
  sortOrder: number
  isActive: boolean
  topics: SectionTopicConfig[]
}

export interface CurriculumUnitConfig {
  id: string
  levelId: string
  legacyUnitId: string | null
  unitNumber: number
  title: string
  description: string | null
  guidebookText: string | null
  accentColor: string
  themeColor?: string
  sequentialLock: boolean
  sortOrder: number
  isActive: boolean
  sections: UnitSectionConfig[]
}

export interface LanguageLevelConfig {
  id: string
  code: string
  name: string
  description: string | null
  standardLabel: string | null
  accentColor: string
  sequentialLock: boolean
  requireExam: boolean
  sortOrder: number
  isActive: boolean
}

export interface LevelExamConfig {
  id: string
  levelId: string
  title: string
  description: string | null
  questionCount: number
  minPassScore: number
  timeLimitSeconds: number
  maxAttemptsPerDay: number
  includeChars: boolean
  includeWords: boolean
  includeSentences: boolean
  includeListening: boolean
  selectedWordIds: string[]
  selectedSentenceIds: string[]
  rewardXp: number
  isActive: boolean
}

export interface LevelExamSummaryItem {
  levelId?: string
  attemptsCount?: number
  attemptsToday?: number
  bestScore: number
  passed: boolean
  lastAttemptAt?: string | null
}

export type LevelExamSummaryMap = Record<string, LevelExamSummaryItem>

export interface CurriculumTreeState {
  languageLevels: LanguageLevelConfig[]
  curriculumUnits: CurriculumUnitConfig[]
  levelExams: LevelExamConfig[]
}
