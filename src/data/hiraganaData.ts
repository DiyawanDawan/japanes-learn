import type {
  CurriculumUnitConfig,
  LanguageLevelConfig,
  LevelExamConfig,
} from '@/types/curriculum'

export interface HiraganaCharItem {
  char: string
  romaji: string
  group: string
  script?: string
  isDakuten?: boolean
}

export interface HiraganaWordItem {
  id?: string
  word: string
  kanji?: string | null
  furigana?: string | null
  chars: string[]
  romaji: string
  phonetic?: string | null
  wordType?: string | null
  meaningId: string
  category: string
  script?: string
  level?: number
}

export interface LevelConfigItem {
  level: number
  jpTitle: string
  title: string
  subtitle: string
  questionCount: number
  timePerQuestion: number
  minScore: number
  requireZeroMistakes: boolean
}

export interface GameStageItem {
  id: number
  type: 'learn' | 'review'
  title: string
  subtitle: string
  groups: string[]
  questionCount: number
}

export interface LearningUnitItemConfig {
  id: string
  sectionKey: string
  stepNumber: number
  title: string
  subtitle: string
  materialNotes: string | null
  contentType?: string
  contentTypes?: string[]
  groups: string[]
  iconKey: string
  minUnlockedLevel: number
  totalParts: number
  partLabels: string[]
  order: number
}

export interface LearningSectionConfig {
  id: string
  sectionNumber: number
  title: string
  subtitle: string
  accentColor: string
  order: number
}

export interface LearningUnitConfig {
  id: string
  sectionId: string | null
  sectionNumber: number | null
  sectionTitle: string | null
  unitNumber: number
  jpTag: string
  title: string
  subtitle: string
  guidebookText: string | null
  accentColor: string
  kind?: string
  sequentialLock?: boolean
  order: number
  items: LearningUnitItemConfig[]
}

// All game data is loaded dynamically from the server (/api/game-data -> Supabase PostgreSQL)
export const HIRAGANA_CHARS: HiraganaCharItem[] = []
export const DAKUTEN_CHARS: HiraganaCharItem[] = []
export const KATAKANA_CHARS: HiraganaCharItem[] = []
export const KANJI_CHARS: HiraganaCharItem[] = []
export const HIRAGANA_WORDS: HiraganaWordItem[] = []
export const LEVEL_CONFIG: Record<number, LevelConfigItem> = {}
export const LEVEL1_STAGES: GameStageItem[] = []
export const LEARNING_SECTIONS: LearningSectionConfig[] = []
export const LEARNING_UNITS: LearningUnitConfig[] = []
export const LANGUAGE_LEVELS: LanguageLevelConfig[] = []
export const CURRICULUM_UNITS: CurriculumUnitConfig[] = []
export const LEVEL_EXAMS: LevelExamConfig[] = []
export const ROMAJI_MAP: Record<string, string> = {}

/**
 * Converts romaji text to Hiragana in real time while preserving existing Hiragana.
 */
export function romajiToHiragana(rawInput: string) {
  const input = rawInput.toLowerCase()
  let result = ''
  let i = 0

  while (i < input.length) {
    const ch = input[i]

    if (ch >= '\u3040' && ch <= '\u309f') {
      result += ch
      i += 1
      continue
    }

    if (
      i + 1 < input.length &&
      ch === input[i + 1] &&
      /[bcdfghjklmpqrstvwxyz]/.test(ch) &&
      ch !== 'n'
    ) {
      result += 'っ'
      i += 1
      continue
    }

    const three = input.slice(i, i + 3)
    if (ROMAJI_MAP[three]) {
      result += ROMAJI_MAP[three]
      i += 3
      continue
    }

    const two = input.slice(i, i + 2)
    if (ROMAJI_MAP[two]) {
      result += ROMAJI_MAP[two]
      i += 2
      continue
    }

    if (ROMAJI_MAP[ch]) {
      result += ROMAJI_MAP[ch]
      i += 1
      continue
    }

    if (ch === 'n' && i + 1 < input.length && !/[aiueoyn]/.test(input[i + 1])) {
      result += 'ん'
      i += 1
      continue
    }

    result += ch
    i += 1
  }

  return result
}

export function applyRemoteGameData(remote: {
  hiraganaChars?: HiraganaCharItem[]
  dakutenChars?: HiraganaCharItem[]
  katakanaChars?: HiraganaCharItem[]
  kanjiChars?: HiraganaCharItem[]
  hiraganaWords?: HiraganaWordItem[]
  level1Stages?: GameStageItem[]
  levelConfig?: Record<number, LevelConfigItem>
  learningSections?: LearningSectionConfig[]
  learningUnits?: LearningUnitConfig[]
  languageLevels?: LanguageLevelConfig[]
  curriculumUnits?: CurriculumUnitConfig[]
  levelExams?: LevelExamConfig[]
  romajiMap?: Record<string, string>
}) {
  if (Array.isArray(remote.hiraganaChars)) {
    HIRAGANA_CHARS.splice(0, HIRAGANA_CHARS.length, ...remote.hiraganaChars)
  }
  if (Array.isArray(remote.dakutenChars)) {
    DAKUTEN_CHARS.splice(0, DAKUTEN_CHARS.length, ...remote.dakutenChars)
  }
  if (Array.isArray(remote.katakanaChars)) {
    KATAKANA_CHARS.splice(0, KATAKANA_CHARS.length, ...remote.katakanaChars)
  }
  if (Array.isArray(remote.kanjiChars)) {
    KANJI_CHARS.splice(0, KANJI_CHARS.length, ...remote.kanjiChars)
  }
  if (Array.isArray(remote.hiraganaWords)) {
    HIRAGANA_WORDS.splice(0, HIRAGANA_WORDS.length, ...remote.hiraganaWords)
  }
  if (Array.isArray(remote.level1Stages)) {
    LEVEL1_STAGES.splice(0, LEVEL1_STAGES.length, ...remote.level1Stages)
  }
  if (Array.isArray(remote.learningSections)) {
    LEARNING_SECTIONS.splice(0, LEARNING_SECTIONS.length, ...remote.learningSections)
  }
  if (Array.isArray(remote.learningUnits)) {
    LEARNING_UNITS.splice(0, LEARNING_UNITS.length, ...remote.learningUnits)
  }
  if (Array.isArray(remote.languageLevels)) {
    LANGUAGE_LEVELS.splice(0, LANGUAGE_LEVELS.length, ...remote.languageLevels)
  }
  if (Array.isArray(remote.curriculumUnits)) {
    CURRICULUM_UNITS.splice(0, CURRICULUM_UNITS.length, ...remote.curriculumUnits)
  }
  if (Array.isArray(remote.levelExams)) {
    LEVEL_EXAMS.splice(0, LEVEL_EXAMS.length, ...remote.levelExams)
  }
  Object.keys(LEVEL_CONFIG).forEach((k) => delete LEVEL_CONFIG[Number(k)])
  if (remote.levelConfig && Object.keys(remote.levelConfig).length > 0) {
    Object.assign(LEVEL_CONFIG, remote.levelConfig)
  }
  Object.keys(ROMAJI_MAP).forEach((k) => delete ROMAJI_MAP[k])
  if (remote.romajiMap && Object.keys(remote.romajiMap).length > 0) {
    Object.assign(ROMAJI_MAP, remote.romajiMap)
  } else {
    ;[...HIRAGANA_CHARS, ...DAKUTEN_CHARS].forEach((c) => {
      const key = c.romaji.toLowerCase()
      ROMAJI_MAP[key === 'n' ? 'nn' : key] = c.char
    })
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
