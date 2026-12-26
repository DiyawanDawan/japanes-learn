import prisma from './prisma'

export interface LevelPresetDef {
  code: string
  name: string
  description: string
  standardLabel: string
  accentColor: string
  sequentialLock: boolean
  requireExam: boolean
  sortOrder: number
}

export const LEVEL_PRESETS: Record<'jlpt' | 'cefr', LevelPresetDef[]> = {
  jlpt: [
    {
      code: 'N5',
      name: 'JLPT N5 - Pemula',
      description: 'Hiragana, Katakana, kosakata dasar, dan kalimat sederhana.',
      standardLabel: 'JLPT',
      accentColor: '#9e2431',
      sequentialLock: false,
      requireExam: true,
      sortOrder: 1,
    },
    {
      code: 'N4',
      name: 'JLPT N4 - Dasar',
      description: 'Tata bahasa dasar lanjutan, kosakata harian, dan bacaan pendek.',
      standardLabel: 'JLPT',
      accentColor: '#005e5a',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 2,
    },
    {
      code: 'N3',
      name: 'JLPT N3 - Menengah',
      description: 'Komunikasi sehari-hari dan pemahaman bacaan tingkat menengah.',
      standardLabel: 'JLPT',
      accentColor: '#1d4ed8',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 3,
    },
    {
      code: 'N2',
      name: 'JLPT N2 - Menengah Atas',
      description: 'Artikel berita, percakapan alami, dan ungkapan formal.',
      standardLabel: 'JLPT',
      accentColor: '#6d28d9',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 4,
    },
    {
      code: 'N1',
      name: 'JLPT N1 - Mahir',
      description: 'Penguasaan tingkat lanjut untuk bacaan kompleks dan nuansa halus.',
      standardLabel: 'JLPT',
      accentColor: '#92400e',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 5,
    },
  ],
  cefr: [
    {
      code: 'A1',
      name: 'CEFR A1 - Dasar',
      description: 'Salam, perkenalan diri, angka, dan kalimat paling dasar.',
      standardLabel: 'CEFR',
      accentColor: '#0f766e',
      sequentialLock: false,
      requireExam: true,
      sortOrder: 1,
    },
    {
      code: 'A2',
      name: 'CEFR A2 - Dasar Lanjutan',
      description: 'Rutinitas harian, belanja, dan percakapan sederhana.',
      standardLabel: 'CEFR',
      accentColor: '#0369a1',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 2,
    },
    {
      code: 'B1',
      name: 'CEFR B1 - Menengah',
      description: 'Menceritakan pengalaman, rencana, dan opini sederhana.',
      standardLabel: 'CEFR',
      accentColor: '#1d4ed8',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 3,
    },
    {
      code: 'B2',
      name: 'CEFR B2 - Menengah Atas',
      description: 'Diskusi aktif, argumen terstruktur, dan teks profesional.',
      standardLabel: 'CEFR',
      accentColor: '#6d28d9',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 4,
    },
    {
      code: 'C1',
      name: 'CEFR C1 - Mahir',
      description: 'Komunikasi lancar dan fleksibel di bidang akademik & kerja.',
      standardLabel: 'CEFR',
      accentColor: '#9e2431',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 5,
    },
    {
      code: 'C2',
      name: 'CEFR C2 - Fasih',
      description: 'Pemahaman setara penutur asli dengan nuansa makna tinggi.',
      standardLabel: 'CEFR',
      accentColor: '#92400e',
      sequentialLock: true,
      requireExam: true,
      sortOrder: 6,
    },
  ],
}

export interface LevelExamSummaryEntry {
  levelId: string
  bestScore: number
  attemptCount: number
  passed: boolean
  lastAttemptAt: string | null
}

export function summarizeLevelExamAttempts(
  attempts: Array<{
    levelId: string
    scorePercent: number
    passed: boolean
    createdAt: Date
  }>,
): Record<string, LevelExamSummaryEntry> {
  const map: Record<string, LevelExamSummaryEntry> = {}
  for (const a of attempts) {
    const prev = map[a.levelId]
    const createdIso = a.createdAt.toISOString()
    if (!prev) {
      map[a.levelId] = {
        levelId: a.levelId,
        bestScore: a.scorePercent,
        attemptCount: 1,
        passed: a.passed,
        lastAttemptAt: createdIso,
      }
    } else {
      prev.bestScore = Math.max(prev.bestScore, a.scorePercent)
      prev.attemptCount += 1
      prev.passed = prev.passed || a.passed
      if (!prev.lastAttemptAt || createdIso > prev.lastAttemptAt) {
        prev.lastAttemptAt = createdIso
      }
    }
  }
  return map
}

export function computeLevelUnlockState(
  orderedLevels: Array<{
    id: string
    code: string
    sequentialLock: boolean
    requireExam: boolean
    minPassScore?: number
  }>,
  examSummary: Record<string, LevelExamSummaryEntry>,
): Record<string, { unlocked: boolean; lockReason: string | null }> {
  const result: Record<string, { unlocked: boolean; lockReason: string | null }> = {}
  for (let i = 0; i < orderedLevels.length; i++) {
    const lv = orderedLevels[i]
    if (i === 0 || !lv.sequentialLock) {
      result[lv.id] = { unlocked: true, lockReason: null }
      continue
    }
    const prev = orderedLevels[i - 1]
    const prevUnlocked = result[prev.id]?.unlocked ?? true
    if (!prevUnlocked) {
      result[lv.id] = {
        unlocked: false,
        lockReason: `Selesaikan jenjang ${prev.code} terlebih dahulu.`,
      }
      continue
    }
    const prevPassed = examSummary[prev.id]?.passed ?? false
    if (prev.requireExam && !prevPassed) {
      const kkm = prev.minPassScore ?? 80
      result[lv.id] = {
        unlocked: false,
        lockReason: `Lulus Ujian ${prev.code} (nilai minimal ${kkm}%) untuk membuka ${lv.code}.`,
      }
      continue
    }
    result[lv.id] = { unlocked: true, lockReason: null }
  }
  return result
}

export async function ensureDefaultExamForLevel(params: {
  levelId: string
  languageId: string
  languageCode: string
  levelCode: string
  levelName: string
}) {
  const existing = await prisma.levelExam.findUnique({
    where: { levelId: params.levelId },
  })
  if (existing) return existing
  return prisma.levelExam.create({
    data: {
      id: `exam-${params.levelId}`,
      levelId: params.levelId,
      languageId: params.languageId,
      title: `Ujian Kelulusan ${params.levelCode}`,
      description: `Raih minimal 80% untuk lulus ${params.levelName} dan membuka jenjang berikutnya.`,
      questionCount: 20,
      minPassScore: 80,
      timeLimitSeconds: 900,
      maxAttemptsPerDay: 0,
      includeChars: params.languageCode === 'ja',
      includeWords: true,
      includeSentences: true,
      includeListening: false,
      rewardXp: 150,
      isActive: true,
    },
  })
}
