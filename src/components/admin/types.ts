import type { WordHintEntry } from '@/types/curriculum'

export type AdminTab =
  | 'overview'
  | 'languages'
  | 'curriculum'
  | 'units'
  | 'collaborators'
  | 'comments'
  | 'games'
  | 'quests'
  | 'challenge'
  | 'users'
  | 'chars'
  | 'words'
  | 'levels'
  | 'sentences'
  | 'donation'
  | 'logs'

export type AccessRelation =
  | 'super_admin'
  | 'owner'
  | 'collaborator_full'
  | 'collaborator_scoped'
  | 'readonly_teacher'

export interface LanguagePermissions {
  relation: AccessRelation
  isSuperAdmin: boolean
  isOwner: boolean
  isCollaborator: boolean
  canEditLanguage: boolean
  canDeleteLanguage: boolean
  canManageCollaborators: boolean
  canInviteCollaborators?: boolean
  canResolveComments: boolean
  canComment: boolean
  editableLevelIds?: string[]
  editableUnitIds: string[]
  editableSectionIds: string[]
  editableTopicIds: string[]
}

export interface LanguageRow {
  id: string
  code: string
  name: string
  nativeName: string
  flagEmoji: string
  iconUrl?: string | null
  ttsLocale: string
  isActive: boolean
  sortOrder: number
  uiConfig?: {
    enableWritingCanvas?: boolean
    enableGojuon?: boolean
    enableKotoBlade?: boolean
    enableQuests?: boolean
    enableStreakFreeze?: boolean
    enableEnergySystem?: boolean
    enableSlowAudio?: boolean
    enableWordShare?: boolean
  } | null
  description?: string | null
  createdBy?: string | null
  creator?: { id: string; name: string; email: string } | null
  permissions?: LanguagePermissions
  createdAt?: string
  _count?: {
    units: number
    words: number
    chars: number
    sentences: number
    stages: number
  }
}

export type AppUserRole = 'student' | 'teacher' | 'super_admin'

export interface AdminUser {
  id: string
  name: string
  email: string
  role: AppUserRole
}

export interface OverviewMetrics {
  totalUsers: number
  verifiedUsers: number
  unverifiedUsers: number
  superAdmins: number
  totalProgress: number
  guestProgress: number
  totalStudySessions: number
  totalStudyMinutes: number
  avgAccuracy: number
  totalXp: number
  totalScore: number
  studyLogXp: number
  totalChars: number
  basicChars: number
  dakutenChars: number
  totalWords: number
  totalStages: number
  totalLevels: number
  totalSentences: number
  activeOtps: number
  donationActive: boolean
  totalLanguages?: number
}

export interface OverviewData {
  admin: AdminUser
  metrics: OverviewMetrics
  languageSummaries?: Array<{
    id: string
    code: string
    name: string
    flagEmoji: string
    isActive: boolean
    units: number
    chars: number
    words: number
    sentences: number
    stages: number
    learners: number
  }>
  dailyTrend: Array<{
    date: string
    sessions: number
    minutes: number
    avgAccuracy: number
  }>
  topModes: Array<{
    mode: string
    sessions: number
    avgAccuracy: number
    minutes: number
  }>
  recentUsers: Array<{
    id: string
    name: string
    email: string
    role: AppUserRole
    isVerified: boolean
    createdAt: string
    progress: { xp: number; totalScore: number; unlockedLevel: number } | null
  }>
  recentLogs: Array<{
    id: string
    playerLabel: string
    playerEmail: string | null
    mode: string
    score: number
    xpEarned: number
    accuracy: number
    durationSeconds: number
    createdAt: string
  }>
}

export interface ManagedUser {
  id: string
  name: string
  email: string
  role: AppUserRole
  avatarUrl?: string | null
  memberCode?: string | null
  activeLanguageCode?: string | null
  country?: string | null
  province?: string | null
  city?: string | null
  teachingSubjects?: string[]
  activeLanguages?: string[]
  isVerified: boolean
  verifiedAt: string | null
  createdAt: string
  updatedAt: string
  progress: {
    id: string
    playerKey: string
    xp: number
    totalScore: number
    unlockedLevel: number
    unlockedStage: number
    completedLevels: number[]
    completedStages: number[]
    writtenChars: string[]
    weakChars: Record<string, number>
    charMastery: Record<string, number>
  } | null
  _count: { studyLogs: number; otps: number }
}

export interface PlayerProgressAdminRow {
  id: string
  playerKey: string
  playerName: string
  userId: string | null
  unlockedLevel: number
  unlockedStage: number
  completedLevels: number[]
  completedStages: number[]
  writtenChars: string[]
  weakChars: Record<string, number>
  charMastery: Record<string, number>
  totalScore: number
  xp: number
  updatedAt: string
  user: { id: string; name: string; email: string; role: AppUserRole } | null
}

export interface HiraganaCharRow {
  id: string
  char: string
  romaji: string
  phonetic?: string | null
  group: string
  script: 'hiragana' | 'katakana' | 'kanji' | 'campuran'
  isDakuten: boolean
  mnemonic: string | null
  order: number
}

export interface HiraganaWordRow {
  id: string
  word: string
  kanji?: string | null
  furigana?: string | null
  chars: string[]
  romaji: string
  phonetic?: string | null
  wordType?: string | null
  meaningId: string
  category: string
  script: 'hiragana' | 'katakana' | 'kanji' | 'campuran'
  level?: number
  order: number
}

export interface GameStageRow {
  id: number
  type: string
  title: string
  subtitle: string
  groups: string[]
  scripts?: string[]
  levelId?: string | null
  curriculumUnitId?: string | null
  questionCount: number
  order: number
}

export interface LevelExamRow {
  id: string
  levelId: string
  languageId: string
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

export interface TopicMaterialRow {
  id: string
  topicId: string
  languageId: string
  wordId?: string | null
  sentenceId?: string | null
  expression: string
  kanjiForm?: string | null
  furigana?: string | null
  wordHints?: WordHintEntry[] | null
  contentType: 'auto' | 'character' | 'word' | 'sentence'
  reading: string | null
  meaning: string
  exampleNote: string | null
  audioUrl: string | null
  audioText: string | null
  sortOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface SectionTopicRow {
  id: string
  sectionId: string
  languageId: string
  title: string
  subtitle: string | null
  exerciseTypes: string[]
  xpReward: number
  sortOrder: number
  isActive: boolean
  materials?: TopicMaterialRow[]
  _count?: { materials: number }
  createdAt?: string
  updatedAt?: string
}

export interface UnitSectionRow {
  id: string
  unitId: string
  languageId: string
  title: string
  description: string | null
  nodeType: 'star' | 'book' | 'headphone' | string
  xpReward: number
  sequentialLock: boolean
  sortOrder: number
  isActive: boolean
  topics?: SectionTopicRow[]
  _count?: { topics: number }
  createdAt?: string
  updatedAt?: string
}

export interface CurriculumUnitRow {
  id: string
  levelId: string
  languageId: string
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
  sections?: UnitSectionRow[]
  _count?: { items: number; stages: number; sections?: number }
}

export interface LanguageLevelRow {
  id: string
  languageId: string
  code: string
  name: string
  description: string | null
  standardLabel: string | null
  accentColor: string
  sequentialLock: boolean
  requireExam: boolean
  sortOrder: number
  isActive: boolean
  exam?: LevelExamRow | null
  units?: CurriculumUnitRow[]
  _count?: { units: number; unitItems: number; stages: number }
}

export interface GameLevelRow {
  level: number
  jpTitle: string
  title: string
  subtitle: string
  questionCount: number
  timePerQuestion: number
  minScore: number
  requireZeroMistakes: boolean
}

export interface ReadingSentenceRow {
  id: string
  sentence: string
  kanjiSentence?: string | null
  furigana?: string | null
  wordHints?: WordHintEntry[] | null
  romaji: string
  phonetic?: string | null
  meaningId: string
  script: 'hiragana' | 'katakana' | 'kanji' | 'campuran'
  level: number
  order: number
}

export interface DonationConfigRow {
  id: string
  recipient: string
  channel: string
  supportUrl: string
  qrImageUrl: string | null
  message: string | null
  isActive: boolean
  appDownloadUrl: string | null
  appDownloadLabel: string | null
  appDownloadNote: string | null
  appDownloadActive: boolean
  updatedAt?: string
}

export interface StudyLogAdminRow {
  id: string
  playerKey: string
  mode: string
  score: number
  xpEarned: number
  accuracy: number
  durationSeconds: number
  createdAt: string
  user: { name: string; email: string } | null
  language?: { code: string; name: string; flagEmoji: string } | null
}

export interface EmailOtpAdminRow {
  id: string
  userId: string
  email: string
  purpose: 'ACTIVATION' | 'RESET_PASSWORD'
  attempts: number
  maxAttempts: number
  usedAt: string | null
  expiresAt: string
  createdAt: string
  user: { name: string; isVerified: boolean }
}

export interface LearningSectionRow {
  id: string
  sectionNumber: number
  title: string
  subtitle: string
  accentColor: string
  isActive: boolean
  order: number
}

export interface ChallengeConfigRow {
  id: string
  enableChooseChar: boolean
  enableMatchPairs: boolean
  enableDrawChar: boolean
  enableArrangeWord: boolean
  enableTypeRomaji: boolean
  enableArrangeSentence: boolean
  focusQuestionCount: number
  lessonCharCount: number
  wordQuestionCount: number
  sentenceQuestionCount: number
  selectedWordIds: string[]
  selectedSentenceIds: string[]
}

export interface MaterialItemRow {
  id: string
  materialId: string
  languageId: string
  title: string
  reading: string | null
  meaning: string
  exampleNote: string | null
  audioText: string | null
  sortOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface LearningUnitItemRow {
  id: string
  unitId: string
  levelId?: string | null
  curriculumUnitId?: string | null
  sectionKey: string
  stepNumber: number
  title: string
  subtitle: string
  materialNotes: string | null
  contentType: 'chars' | 'words' | 'sentences'
  contentTypes?: string[]
  scripts?: string[]
  groups: string[]
  wordCategories: string[]
  wordIds: string[]
  sentenceLevels: number[]
  sentenceIds: string[]
  iconKey: string
  minUnlockedLevel: number
  totalParts: number
  partLabels: string[]
  isActive: boolean
  order: number
  materialItems?: MaterialItemRow[]
  _count?: { materialItems: number }
}

export interface LearningUnitRow {
  id: string
  sectionId: string | null
  section: { id: string; sectionNumber: number; title: string } | null
  unitNumber: number
  jpTag: string
  title: string
  subtitle: string
  guidebookText: string | null
  accentColor: string
  kind: 'learn' | 'game'
  sequentialLock: boolean
  isActive: boolean
  order: number
  items: LearningUnitItemRow[]
}
