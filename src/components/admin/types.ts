export type AdminTab =
  | 'overview'
  | 'units'
  | 'games'
  | 'users'
  | 'chars'
  | 'words'
  | 'levels'
  | 'sentences'
  | 'donation'
  | 'logs'

export interface AdminUser {
  id: string
  name: string
  email: string
  role: 'USER' | 'SUPER_ADMIN'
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
}

export interface OverviewData {
  admin: AdminUser
  metrics: OverviewMetrics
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
    role: 'USER' | 'SUPER_ADMIN'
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
  role: 'USER' | 'SUPER_ADMIN'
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
  user: { id: string; name: string; email: string; role: 'USER' | 'SUPER_ADMIN' } | null
}

export interface HiraganaCharRow {
  id: string
  char: string
  romaji: string
  group: string
  isDakuten: boolean
  mnemonic: string | null
  order: number
}

export interface HiraganaWordRow {
  id: string
  word: string
  chars: string[]
  romaji: string
  meaningId: string
  category: string
  order: number
}

export interface GameStageRow {
  id: number
  type: string
  title: string
  subtitle: string
  groups: string[]
  questionCount: number
  order: number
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
  romaji: string
  meaningId: string
  level: number
  order: number
}

export interface DonationConfigRow {
  id: string
  recipient: string
  channel: string
  supportUrl: string
  message: string | null
  isActive: boolean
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

export interface LearningUnitItemRow {
  id: string
  unitId: string
  sectionKey: string
  stepNumber: number
  title: string
  subtitle: string
  materialNotes: string | null
  contentType: 'chars' | 'words' | 'sentences'
  contentTypes?: string[]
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
