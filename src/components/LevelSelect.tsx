'use client'

import {
  BookOpen,
  Brain,
  Check,
  Cloud,
  CloudOff,
  Compass,
  Crosshair,
  Flag,
  Grid,
  Headphones,
  Layers,
  LayoutGrid,
  Lock,
  PenTool,
  Play,
  RefreshCw,
  RotateCcw,
  Route,
  Sword,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  DAKUTEN_CHARS,
  HIRAGANA_CHARS,
  LEARNING_UNITS,
  LEVEL1_STAGES,
  LEVEL_CONFIG,
} from '../data/hiraganaData'
import type {
  CurriculumTreeState,
  LanguageUiConfig,
  LevelExamSummaryMap,
  SectionTopicConfig,
  UnitSectionConfig,
} from '@/types/curriculum'
import { getWrittenCharsCount, type ProgressState } from '../utils/storage'
import {
  computeCurriculumProgress,
  type LevelProgressSummary,
  type UnitProgressSummary,
} from './learning/curriculumProgress'
import GameHubView from './learning/GameHubView'
import LearningPathView from './learning/LearningPathView'

const GAME_SECTION_KEYS = new Set([
  'matching',
  'shooter',
  'vocab-review',
  'vocabulary',
  'kotoblade',
  'level1',
  'level2',
  'level3',
  'writing-quiz',
  'listening',
])

const LAYOUT_STORAGE_KEY = 'hiragana_dojo_layout_v1'

interface LevelSelectProps {
  progress: ProgressState
  playerKey: string
  viewMode?: 'learn' | 'games'
  uiConfig: LanguageUiConfig
  curriculumTree: CurriculumTreeState
  levelExamSummary: LevelExamSummaryMap
  activeLanguageId?: string
  activeLanguageCode?: string
  activeLanguageName?: string
  canShowTeacherActions?: boolean
  onOpenLanguagePicker?: () => void
  isAuthenticated: boolean
  cloudStatus: string
  onSwitchPlayerKey: (newKey: string) => void
  onManualSync: () => void
  onSelectActiveLevel: (levelId: string) => void
  onStartTopic: (
    topic: SectionTopicConfig,
    section: UnitSectionConfig,
    unitSummary: UnitProgressSummary,
  ) => void
  onOpenExam: (summary: LevelProgressSummary) => void
  onSelectLevel: (level: number) => void
  onOpenCanvas: () => void
  onOpenFlashcards: () => void
  onOpenGojuon: () => void
  onOpenListening: () => void
  onOpenMatching: () => void
  onOpenShooter: () => void
  onOpenKotoBlade: () => void
  onOpenVocabularyReview: () => void
  onOpenWritingQuiz: () => void
  onOpenReading: () => void
  onOpenRemedial: () => void
  onOpenWeakReview: () => void
  onResetSection: (section: string) => void
  onResetProgress: () => void
}

function LevelSelect({
  progress,
  playerKey,
  viewMode = 'learn',
  uiConfig,
  curriculumTree,
  levelExamSummary,
  activeLanguageId = '',
  activeLanguageCode = 'ja',
  activeLanguageName = 'Bahasa Jepang',
  canShowTeacherActions = false,
  onOpenLanguagePicker,
  isAuthenticated,
  cloudStatus,
  onSwitchPlayerKey,
  onManualSync,
  onSelectActiveLevel,
  onStartTopic,
  onOpenExam,
  onSelectLevel,
  onOpenCanvas,
  onOpenFlashcards,
  onOpenGojuon,
  onOpenListening,
  onOpenMatching,
  onOpenShooter,
  onOpenKotoBlade,
  onOpenVocabularyReview,
  onOpenWritingQuiz,
  onOpenReading,
  onOpenRemedial,
  onOpenWeakReview,
  onResetSection,
  onResetProgress,
}: LevelSelectProps) {
  const [inputKey, setInputKey] = useState('')
  const [layoutMode, setLayoutMode] = useState<'duolingo' | 'cards'>('duolingo')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
      if (saved === 'cards' || saved === 'duolingo') {
        setLayoutMode(saved)
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  const handleChangeLayout = (mode: 'duolingo' | 'cards') => {
    setLayoutMode(mode)
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, mode)
    } catch {
      // Ignore storage errors
    }
  }

  const weakEntries = Object.entries((progress.weakChars || {}) as Record<string, number>).sort(
    (a, b) => b[1] - a[1],
  )
  const writtenCount = getWrittenCharsCount()
  const completedSections = progress.completedSections || []
  const completedTopicSet = useMemo(
    () => new Set(progress.completedTopicIds || []),
    [progress.completedTopicIds],
  )

  const curriculumLevels = useMemo(
    () =>
      computeCurriculumProgress({
        languageLevels: curriculumTree.languageLevels,
        curriculumUnits: curriculumTree.curriculumUnits,
        levelExams: curriculumTree.levelExams,
        learningUnits: LEARNING_UNITS,
        hiraganaChars: HIRAGANA_CHARS,
        dakutenChars: DAKUTEN_CHARS,
        level1Stages: LEVEL1_STAGES,
        progress,
        examSummary: levelExamSummary,
      }),
    [curriculumTree, progress, levelExamSummary],
  )

  const hasStructuredCurriculum =
    curriculumLevels.length > 0 &&
    curriculumTree.curriculumUnits.some((u) => u.isActive !== false)

  const activeLevelId = useMemo(() => {
    if (curriculumLevels.length === 0) return ''
    if (
      progress.activeLevelId &&
      curriculumLevels.some((lv) => lv.level.id === progress.activeLevelId)
    ) {
      return progress.activeLevelId
    }
    const firstUnlockedIncomplete = curriculumLevels.find(
      (lv) => !lv.isLocked && !lv.isGraduated,
    )
    return (firstUnlockedIncomplete ?? curriculumLevels[0]).level.id
  }, [curriculumLevels, progress.activeLevelId])

  const openLegacySectionByKey = (rawKey: string) => {
    const baseKey = rawKey.replace(/-\d+$/, '')
    switch (baseKey) {
      case 'gojuon':
        onOpenGojuon()
        break
      case 'flashcards':
        onOpenFlashcards()
        break
      case 'reading':
        onOpenReading()
        break
      case 'writing':
        onOpenCanvas()
        break
      case 'writing-quiz':
        onOpenWritingQuiz()
        break
      case 'listening':
        onOpenListening()
        break
      case 'matching':
        onOpenMatching()
        break
      case 'shooter':
        onOpenShooter()
        break
      case 'kotoblade':
        onOpenKotoBlade()
        break
      case 'vocab-review':
      case 'vocabulary':
        onOpenVocabularyReview()
        break
      case 'level1':
        onSelectLevel(1)
        break
      case 'level2':
        onSelectLevel(2)
        break
      case 'level3':
        onSelectLevel(3)
        break
      default:
        break
    }
  }

  // Build legacy fallback units (used when a language doesn't have curriculumUnits yet)
  const level1Cfg = LEVEL_CONFIG[1]
  const level2Cfg = LEVEL_CONFIG[2]
  const level3Cfg = LEVEL_CONFIG[3]

  const isGojuonDone = completedSections.includes('gojuon')
  const isFlashcardsDone = completedSections.includes('flashcards')
  const isWritingDone = writtenCount >= 5
  const isLevel1Done = progress.completedLevels.includes(1)
  const isLevel2Done = progress.completedLevels.includes(2)
  const isLevel3Done = progress.completedLevels.includes(3)
  const isListeningDone = completedSections.includes('listening')
  const isMatchingDone = completedSections.includes('matching')
  const isShooterDone = completedSections.includes('shooter')
  const isWritingQuizDone = completedSections.includes('writing-quiz')
  const isReadingDone = completedSections.includes('reading')

  const legacyDoneKeys = useMemo(() => {
    const set = new Set<string>(completedSections)
    if (isWritingDone) set.add('writing')
    if (isLevel1Done) set.add('level1')
    if (isLevel2Done) set.add('level2')
    if (isLevel3Done) set.add('level3')
    return set
  }, [completedSections, isWritingDone, isLevel1Done, isLevel2Done, isLevel3Done])

  const fallbackUnits = [
    {
      id: 'unit-1',
      unitNumber: 1,
      jpTag: '第一単元 • PENGENALAN',
      title: 'Unit 1: Kenali Bentuk & Bacaan Hiragana',
      subtitle: 'Mulai dari peta huruf, hafalan mnemonic, hingga latihan membaca kata.',
      accentBg: 'bg-[#7d061d]',
      lessons: [
        {
          id: 'gojuon',
          step: 1,
          title: 'Tabel Gojūon & Dakuten',
          subtitle: 'Kenali 46 huruf dasar & dengarkan suaranya',
          done: isGojuonDone,
          locked: false,
          icon: Grid,
          action: onOpenGojuon,
        },
        {
          id: 'flashcards',
          step: 2,
          title: 'Flashcard & Mnemonic',
          subtitle: 'Hafalkan bentuk huruf dengan jembatan keledai',
          done: isFlashcardsDone,
          locked: false,
          icon: BookOpen,
          action: onOpenFlashcards,
        },
        {
          id: 'reading',
          step: 3,
          title: 'Membaca Hiragana',
          subtitle: 'Baca kata per suku kata & ikut uji baca',
          done: isReadingDone,
          locked: false,
          icon: BookOpen,
          action: onOpenReading,
        },
      ],
    },
    {
      id: 'unit-2',
      unitNumber: 2,
      jpTag: '第二単元 • MENULIS & DENGAR',
      title: 'Unit 2: Tulis Bentuk & Latih Pendengaran',
      subtitle: 'Latih goresan tangan, tebak tulisan dari romaji, dan kenali suara.',
      accentBg: 'bg-[#9e2431]',
      lessons: [
        {
          id: 'writing',
          step: 4,
          title: 'Kanvas Menulis Hiragana',
          subtitle: `${writtenCount}/${HIRAGANA_CHARS.length} huruf ditulis (min. 5 selesai)`,
          done: isWritingDone,
          locked: false,
          icon: PenTool,
          action: onOpenCanvas,
        },
        {
          id: 'writing-quiz',
          step: 5,
          title: 'Game Menulis Hiragana',
          subtitle: 'Tampil romaji (mis: sa), tulis bentuknya di kanvas',
          done: isWritingQuizDone,
          locked: false,
          icon: PenTool,
          action: onOpenWritingQuiz,
        },
        {
          id: 'listening',
          step: 6,
          title: 'Kuis Mendengar',
          subtitle: 'Dengar pelafalan Jepang & pilih huruf yang tepat',
          done: isListeningDone,
          locked: false,
          icon: Headphones,
          action: onOpenListening,
        },
      ],
    },
    {
      id: 'unit-3',
      unitNumber: 3,
      jpTag: '第三単元 • UJIAN LEVEL',
      title: 'Unit 3: Jalur Level Utama (Bertahap)',
      subtitle: 'Selesaikan setiap level berurutan untuk membuka tantangan berikutnya.',
      accentBg: 'bg-[#c83e37]',
      lessons: [
        {
          id: 'level1',
          step: 7,
          title: level1Cfg?.title || 'Level 1: Tebak Huruf Bertahap',
          subtitle: `${progress.completedStages?.length || 0}/${LEVEL1_STAGES.length} tahap lulus • Terbaik: ${progress.bestScores[1] ?? 0} poin`,
          done: isLevel1Done,
          locked: false,
          icon: Play,
          action: () => onSelectLevel(1),
        },
        {
          id: 'level2',
          step: 8,
          title: level2Cfg?.title || 'Level 2: Susun Kata Hiragana',
          subtitle:
            progress.unlockedLevel < 2
              ? 'Terkunci — Selesaikan Level 1 terlebih dahulu'
              : `Susun kata sesuai arti • Terbaik: ${progress.bestScores[2] ?? 0} poin`,
          done: isLevel2Done,
          locked: progress.unlockedLevel < 2,
          icon: Layers,
          action: () => onSelectLevel(2),
        },
        {
          id: 'level3',
          step: 9,
          title: level3Cfg?.title || 'Level 3: Tulis Kata Hiragana',
          subtitle:
            progress.unlockedLevel < 3
              ? 'Terkunci — Selesaikan Level 2 terlebih dahulu'
              : `Ketik kata Hiragana • Terbaik: ${progress.bestScores[3] ?? 0} poin`,
          done: isLevel3Done,
          locked: progress.unlockedLevel < 3,
          icon: PenTool,
          action: () => onSelectLevel(3),
        },
      ],
    },
    {
      id: 'unit-4',
      unitNumber: 4,
      jpTag: '第四単元 • PENGUATAN',
      title: 'Unit 4: Game Refleks & Pengulangan Kosakata',
      subtitle: 'Pertajam ingatan jangka panjang dengan game interaktif.',
      accentBg: 'bg-[#7d061d]',
      lessons: [
        {
          id: 'matching',
          step: 10,
          title: 'Cocokkan Bentuk & Bacaan',
          subtitle: 'Pasangkan Hiragana dan romaji secara acak',
          done: isMatchingDone,
          locked: false,
          icon: Layers,
          action: onOpenMatching,
        },
        {
          id: 'shooter',
          step: 11,
          title: 'Pesawat Mimis Hiragana',
          subtitle: 'Tembak musuh Hiragana dengan mimis huruf latin',
          done: isShooterDone,
          locked: false,
          icon: Crosshair,
          action: onOpenShooter,
        },
        {
          id: 'vocabulary',
          step: 12,
          title: 'Pengulangan Kosakata',
          subtitle: 'Latih arti & pelafalan dengan jadwal pintar',
          done: false,
          locked: false,
          icon: Brain,
          action: onOpenVocabularyReview,
        },
        {
          id: 'kotoblade',
          step: 13,
          title: 'KotoBlade RPG (Tebas Monster)',
          subtitle: 'RPG Timer 5 detik, Fever 2x, SRS Monster Bangkit & Peti Misteri',
          done: false,
          locked: false,
          icon: Sword,
          action: onOpenKotoBlade,
        },
      ],
    },
  ]

  const defaultLessonsByKey = new Map(
    fallbackUnits.flatMap((u) =>
      u.lessons.map((l) => [l.id === 'vocabulary' ? 'vocab-review' : l.id, l]),
    ),
  )
  const iconByKey: Record<string, typeof BookOpen> = {
    grid: Grid,
    style: BookOpen,
    book: BookOpen,
    pen: PenTool,
    edit: PenTool,
    headphones: Headphones,
    gamepad: Play,
    layers: Layers,
    keyboard: PenTool,
    extension: Layers,
    rocket: Crosshair,
    schedule: Brain,
    sword: Sword,
  }

  const legacyLearningUnits =
    LEARNING_UNITS.length > 0
      ? LEARNING_UNITS.map((unit) => ({
          id: unit.id,
          unitNumber: unit.unitNumber,
          jpTag: unit.sectionNumber
            ? `BAGIAN ${unit.sectionNumber}, UNIT ${unit.unitNumber} • ${unit.jpTag}`
            : unit.jpTag,
          title: unit.title,
          subtitle: unit.guidebookText ? `${unit.subtitle} — ${unit.guidebookText}` : unit.subtitle,
          accentBg: 'bg-[#7d061d]',
          lessons: unit.items
            .map((item) => {
              const baseKey = item.sectionKey.replace(/-\d+$/, '')
              if (!uiConfig.enableGojuon && baseKey === 'gojuon') return null
              if (
                !uiConfig.enableWritingCanvas &&
                (baseKey === 'writing' || baseKey === 'writing-quiz')
              ) {
                return null
              }
              if (!uiConfig.enableKotoBlade && baseKey === 'kotoblade') return null

              const isGameItem = unit.kind === 'game' || GAME_SECTION_KEYS.has(baseKey)
              if (viewMode === 'learn' && isGameItem) return null
              if (viewMode === 'games' && !isGameItem) return null

              const base =
                defaultLessonsByKey.get(item.sectionKey) ?? defaultLessonsByKey.get(baseKey)
              if (!base) return null

              const isLockedByLevel = progress.unlockedLevel < (item.minUnlockedLevel || 1)
              const partSuffix =
                item.totalParts && item.totalParts > 1 ? ` • ${item.totalParts} bagian` : ''
              return {
                ...base,
                id: item.sectionKey,
                step: item.stepNumber,
                title: item.title || base.title,
                subtitle: isLockedByLevel
                  ? `Terkunci — Minimal Level ${item.minUnlockedLevel}`
                  : `${item.subtitle || base.subtitle}${partSuffix}`,
                locked: isLockedByLevel,
                icon: iconByKey[item.iconKey] || base.icon,
              }
            })
            .filter((x): x is (typeof fallbackUnits)[number]['lessons'][number] => Boolean(x)),
        })).filter((u) => u.lessons.length > 0)
      : activeLanguageCode === 'ja'
        ? fallbackUnits
            .map((u) => ({
              ...u,
              lessons: u.lessons.filter((l) => {
                if (!uiConfig.enableGojuon && l.id === 'gojuon') return false
                if (
                  !uiConfig.enableWritingCanvas &&
                  (l.id === 'writing' || l.id === 'writing-quiz')
                ) {
                  return false
                }
                if (!uiConfig.enableKotoBlade && l.id === 'kotoblade') return false
                const isGameItem = GAME_SECTION_KEYS.has(l.id)
                return viewMode === 'games' ? isGameItem : !isGameItem
              }),
            }))
            .filter((u) => u.lessons.length > 0)
        : []

  const allLegacyLessons = legacyLearningUnits.flatMap((u) => u.lessons)
  const completedRoadmapCount = allLegacyLessons.filter((l) => l.done).length
  const roadmapPercent =
    allLegacyLessons.length > 0
      ? Math.round((completedRoadmapCount / allLegacyLessons.length) * 100)
      : 0
  const currentLessonId =
    allLegacyLessons.find((l) => !l.done && !l.locked)?.id ?? allLegacyLessons[0]?.id ?? null

  const getRecommendedAction = () => {
    if (progress.unlockedStage === 1 && progress.xp === 0) {
      return {
        badge: 'Langkah 1 • Mulai dari Sini',
        title: 'Kenali Huruf Hiragana Lewat Flashcard atau Tabel Gojūon',
        desc: 'Pahami dulu 5 huruf vokal (あ い う え お), lalu coba latihan menulis atau Level 1.',
        cta: 'Buka Flashcard Pemula',
        action: onOpenFlashcards,
      }
    }
    if (progress.unlockedLevel === 1) {
      return {
        badge: `Rekomendasi • Level 1 Tahap ${progress.unlockedStage}`,
        title: 'Lanjutkan Tantangan Bertahap Level 1',
        desc: 'Selesaikan tiap kelompok huruf tanpa salah untuk membuka Level 2 (Susun Kata).',
        cta: `Lanjut Level 1 (Tahap ${progress.unlockedStage})`,
        action: () => onSelectLevel(1),
      }
    }
    if (progress.unlockedLevel === 2) {
      return {
        badge: 'Rekomendasi • Level 2 Terbuka',
        title: 'Susun Kata Hiragana dengan Terjemahan',
        desc: 'Rangkai huruf Hiragana menjadi kosakata bahasa Jepang sehari-hari.',
        cta: 'Mulai Level 2',
        action: () => onSelectLevel(2),
      }
    }
    return {
      badge: 'Rekomendasi • Level 3 Terbuka',
      title: 'Tulis Kata Hiragana & Uji Kecepatan',
      desc: 'Ketik kosakata Jepang atau asah refleks di Game Pesawat Galaxy.',
      cta: 'Mulai Level 3',
      action: () => onSelectLevel(3),
    }
  }

  const nextStep = getRecommendedAction()

  const isEmptyLearnState =
    viewMode === 'learn' && !hasStructuredCurriculum && legacyLearningUnits.length === 0

  return (
    <main className="page-container space-y-6 sm:space-y-8">
      {/* Header / Dojo Banner — Single <h1> for SEO */}
      <header className="relative overflow-hidden rounded-3xl bg-[#7d061d] text-[#fffafb] p-6 sm:p-9 shadow-[0_24px_60px_-15px_rgba(125,6,29,0.35)]">
        <div
          aria-hidden="true"
          className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-[#c83e37]/25 blur-2xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute right-8 bottom-3 font-jp-serif text-7xl sm:text-8xl font-black text-white/10 select-none pointer-events-none"
        >
          {activeLanguageCode === 'ja' ? '日本語' : activeLanguageCode.toUpperCase()}
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-[#c83e37] text-white text-[11px] font-bold tracking-wider uppercase">
              AwanNippon • {viewMode === 'games' ? 'Arena Game' : 'Peta Belajar'}
            </span>
            <h1 className="font-jp-serif text-2xl sm:text-4xl font-bold tracking-tight">
              {viewMode === 'games'
                ? `Arena Game ${activeLanguageName}`
                : `Belajar ${activeLanguageName}`}
            </h1>
            <p className="text-xs sm:text-sm text-[#f9d7de] max-w-xl">
              {viewMode === 'games'
                ? 'Pilih arena game bebas kapan saja untuk melatih refleks, pendengaran, dan kosakata.'
                : 'Ikuti alur belajar terstruktur dari Level, Unit, Bagian, hingga Pembahasan & Ujian.'}
            </p>
          </div>

          <div className="bg-white/12 backdrop-blur-xs rounded-2xl px-4 py-3 text-left sm:text-right shrink-0">
            <p className="text-[11px] uppercase tracking-wider text-[#f9d7de]">XP Terkumpul</p>
            <p className="text-2xl font-extrabold text-white">{progress.xp}</p>
            <p className="text-[11px] text-[#f5b7c2] mt-0.5">
              Level Terbuka: {progress.unlockedLevel} / 3
            </p>
          </div>
        </div>
      </header>

      {/* Quick Study Shortcuts (Learn Mode) */}
      {viewMode === 'learn' && (
        <div className="flex flex-wrap items-center gap-2">
          {uiConfig.enableGojuon && (
            <button
              type="button"
              onClick={onOpenGojuon}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fffafb] px-3.5 py-2 text-xs font-bold text-[#7d061d] ring-1 ring-[#e8cdd3] hover:bg-[#f9eaed] transition cursor-pointer"
            >
              <Grid className="h-3.5 w-3.5" />
              <span>Tabel Gojūon</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenFlashcards}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fffafb] px-3.5 py-2 text-xs font-bold text-[#2b171b] ring-1 ring-[#e8cdd3] hover:bg-[#f9eaed] transition cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Flashcard</span>
          </button>
          {uiConfig.enableWritingCanvas && (
            <button
              type="button"
              onClick={onOpenCanvas}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fffafb] px-3.5 py-2 text-xs font-bold text-[#2b171b] ring-1 ring-[#e8cdd3] hover:bg-[#f9eaed] transition cursor-pointer"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>Kanvas Menulis</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenReading}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fffafb] px-3.5 py-2 text-xs font-bold text-[#2b171b] ring-1 ring-[#e8cdd3] hover:bg-[#f9eaed] transition cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Latihan Baca</span>
          </button>
        </div>
      )}

      {/* Cloud Sync (Supabase + Prisma) Bar */}
      <section className="rounded-3xl bg-[#fffafb] p-4 sm:p-5 shadow-[0_14px_40px_-14px_rgba(125,6,29,0.14)] ring-1 ring-[#f0dce0] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              cloudStatus === 'synced'
                ? 'bg-[#005e5a]/12 text-[#005e5a]'
                : cloudStatus === 'unconfigured' || cloudStatus === 'error'
                  ? 'bg-[#c83e37]/15 text-[#c83e37]'
                  : 'bg-[#7d061d]/10 text-[#7d061d]'
            }`}
          >
            {cloudStatus === 'unconfigured' || cloudStatus === 'error' ? (
              <CloudOff className="w-5 h-5" />
            ) : (
              <Cloud className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2b171b] truncate">
              Simpan Online • ID:{' '}
              <span className="font-mono text-[#7d061d]">{playerKey}</span>
            </p>
            <p className="text-[11px] text-[#6f4e56]">
              {cloudStatus === 'synced'
                ? 'Progres sudah tersinkron dengan akun online.'
                : cloudStatus === 'syncing'
                  ? 'Menyinkronkan progres belajarmu...'
                  : cloudStatus === 'unconfigured'
                    ? 'Server penyimpanan belum dikonfigurasi.'
                    : 'Mode offline (tersimpan di browser).'}
            </p>
          </div>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={onManualSync}
            className="inline-flex items-center gap-1.5 self-start md:self-auto px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
            <span>Sync Akun</span>
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!inputKey.trim()) return
              onSwitchPlayerKey(inputKey)
              setInputKey('')
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="Ganti ID Pemain..."
              className="px-3 py-1.5 rounded-xl bg-[#f9eaed] text-xs text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#7d061d]/30"
            />
            <button
              type="submit"
              disabled={!inputKey.trim()}
              className="px-3 py-1.5 rounded-xl bg-[#7d061d] hover:bg-[#610516] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
            >
              Pakai ID
            </button>
            <button
              type="button"
              onClick={onManualSync}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </form>
        )}
      </section>

      {/* Main Content Switch: Game Hub vs 5-Tier Learning Path vs Legacy Fallback */}
      {viewMode === 'games' ? (
        <GameHubView
          progress={progress}
          uiConfig={uiConfig}
          onSelectLevel={onSelectLevel}
          onOpenListening={onOpenListening}
          onOpenMatching={onOpenMatching}
          onOpenShooter={onOpenShooter}
          onOpenKotoBlade={onOpenKotoBlade}
          onOpenVocabularyReview={onOpenVocabularyReview}
          onOpenWritingQuiz={onOpenWritingQuiz}
        />
      ) : hasStructuredCurriculum ? (
        <LearningPathView
          levels={curriculumLevels}
          activeLevelId={activeLevelId}
          completedTopicIds={completedTopicSet}
          canShowTeacherActions={canShowTeacherActions}
          languageId={activeLanguageId}
          languageCode={activeLanguageCode}
          onSelectLevel={onSelectActiveLevel}
          onStartTopic={onStartTopic}
          onOpenExam={onOpenExam}
          onOpenLegacyItem={openLegacySectionByKey}
          onOpenStage={() => onSelectLevel(1)}
          legacyDoneKeys={legacyDoneKeys}
        />
      ) : isEmptyLearnState ? (
        <div className="max-w-2xl mx-auto rounded-3xl bg-[#fffafb] p-8 sm:p-10 text-center shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f9eaed] text-2xl">
            🌐
          </div>
          <h2 className="text-lg font-extrabold text-[#2b171b]">
            Materi {activeLanguageName} Belum Tersedia
          </h2>
          <p className="text-xs sm:text-sm text-[#6f4e56]">
            Admin belum menambahkan unit materi untuk bahasa ini. Anda bisa menambahkannya melalui Dashboard Admin atau mengganti bahasa belajar.
          </p>
          {onOpenLanguagePicker && (
            <button
              type="button"
              onClick={onOpenLanguagePicker}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7d061d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#610516] transition cursor-pointer"
            >
              Ganti Bahasa Belajar
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Recommended Next Step Banner */}
          <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[#9e2431]">
                <Compass className="w-4 h-4" />
                <span>{nextStep.badge}</span>
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">{nextStep.title}</h2>
              <p className="text-xs sm:text-sm text-[#6f4e56]">{nextStep.desc}</p>
            </div>

            <button
              type="button"
              onClick={nextStep.action}
              className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{nextStep.cta}</span>
            </button>
          </section>

          {/* Legacy Learning Path */}
          <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[#c83e37]">
                  <Flag className="w-3.5 h-3.5" />
                  <span>Jalur Belajar Terstruktur</span>
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
                  Ikuti Urutan Belajar Langkah demi Langkah
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#f9eaed] text-xs font-bold text-[#7d061d]">
                  {completedRoadmapCount}/{allLegacyLessons.length} Materi Selesai ({roadmapPercent}%)
                </span>

                <div className="inline-flex items-center gap-1 rounded-2xl bg-[#f9eaed] p-1">
                  <button
                    type="button"
                    onClick={() => handleChangeLayout('duolingo')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      layoutMode === 'duolingo'
                        ? 'bg-[#7d061d] text-white shadow-xs'
                        : 'text-[#6f4e56] hover:bg-[#f0dce0]'
                    }`}
                  >
                    <Route className="w-3.5 h-3.5" />
                    <span>Jalur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeLayout('cards')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      layoutMode === 'cards'
                        ? 'bg-[#7d061d] text-white shadow-xs'
                        : 'text-[#6f4e56] hover:bg-[#f0dce0]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Kartu</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="w-full h-3 rounded-full bg-[#efd5db] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#7d061d] transition-all duration-500"
                style={{ width: `${roadmapPercent}%` }}
              />
            </div>

            {layoutMode === 'duolingo' ? (
              <div className="space-y-8">
                {legacyLearningUnits.map((unit) => {
                  const unitDoneCount = unit.lessons.filter((l) => l.done).length
                  return (
                    <div key={unit.id} className="space-y-5">
                      <div
                        className={`rounded-2xl ${unit.accentBg} text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-md`}
                      >
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-bold uppercase tracking-widest text-[#f9d7de]">
                            {unit.jpTag}
                          </p>
                          <h3 className="text-base sm:text-lg font-bold">{unit.title}</h3>
                          <p className="text-xs text-[#f9d7de]">{unit.subtitle}</p>
                        </div>
                        <span className="self-start sm:self-center px-3 py-1 rounded-full bg-white/15 text-xs font-bold shrink-0">
                          {unitDoneCount}/{unit.lessons.length} Selesai
                        </span>
                      </div>

                      <div className="relative mx-auto max-w-xl py-2 space-y-5">
                        <div
                          aria-hidden="true"
                          className="absolute left-7 sm:left-1/2 top-6 bottom-6 w-1 -translate-x-1/2 rounded-full bg-[#efd5db]"
                        />

                        {unit.lessons.map((lesson, idx) => {
                          const IconComponent = lesson.icon
                          const isCurrent = lesson.id === currentLessonId
                          const zigZagOffset =
                            idx % 3 === 0
                              ? 'sm:-translate-x-10'
                              : idx % 3 === 1
                                ? 'sm:translate-x-10'
                                : 'sm:translate-x-0'

                          return (
                            <div
                              key={lesson.id}
                              className={`relative flex items-center gap-4 sm:justify-center ${zigZagOffset}`}
                            >
                              <button
                                type="button"
                                disabled={lesson.locked}
                                onClick={lesson.action}
                                className={`group relative z-10 flex items-center gap-4 w-full sm:w-[420px] rounded-2xl p-3.5 text-left transition-all ${
                                  lesson.locked
                                    ? 'bg-[#f2dde2]/80 opacity-70 cursor-not-allowed'
                                    : isCurrent
                                      ? 'bg-[#fffafb] ring-4 ring-[#c83e37]/30 shadow-[0_14px_35px_-10px_rgba(200,62,55,0.28)] hover:-translate-y-0.5 cursor-pointer'
                                      : lesson.done
                                        ? 'bg-[#005e5a]/8 hover:bg-[#005e5a]/12 shadow-xs cursor-pointer'
                                        : 'bg-[#f9eaed] hover:bg-[#f2d6dc] shadow-xs cursor-pointer'
                                }`}
                              >
                                <div
                                  className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 shadow-md transition-transform group-hover:scale-105 ${
                                    lesson.locked
                                      ? 'bg-[#e5c1c9] text-[#6f4e56]'
                                      : lesson.done
                                        ? 'bg-[#005e5a] text-white'
                                        : isCurrent
                                          ? 'bg-[#c83e37] text-white ring-4 ring-[#c83e37]/25'
                                          : 'bg-[#7d061d] text-white'
                                  }`}
                                >
                                  {lesson.locked ? (
                                    <Lock className="w-5 h-5" />
                                  ) : lesson.done ? (
                                    <Check className="w-6 h-6" />
                                  ) : (
                                    <IconComponent className="w-6 h-6" />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#7d061d]">
                                      Langkah {lesson.step}
                                    </span>
                                    {isCurrent && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#c83e37] text-white text-[10px] font-bold uppercase tracking-wider">
                                        Mulai di Sini
                                      </span>
                                    )}
                                    {lesson.done && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#005e5a]/15 text-[#005e5a] text-[10px] font-bold">
                                        Selesai
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm sm:text-base font-bold text-[#2b171b] truncate">
                                    {lesson.title}
                                  </p>
                                  <p className="text-xs text-[#6f4e56] line-clamp-2">
                                    {lesson.subtitle}
                                  </p>
                                </div>
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="space-y-8">
                {legacyLearningUnits.map((unit) => {
                  const unitDoneCount = unit.lessons.filter((l) => l.done).length
                  return (
                    <div key={unit.id} className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-full ${unit.accentBg} text-white font-bold text-sm flex items-center justify-center shrink-0`}
                          >
                            {unit.unitNumber}
                          </span>
                          <div>
                            <h3 className="text-base sm:text-lg font-bold text-[#2b171b]">
                              {unit.title}
                            </h3>
                            <p className="text-xs text-[#6f4e56]">{unit.subtitle}</p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#f9eaed] text-xs font-bold text-[#7d061d] shrink-0">
                          {unitDoneCount}/{unit.lessons.length} Selesai
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {unit.lessons.map((lesson) => {
                          const IconComponent = lesson.icon
                          const isCurrent = lesson.id === currentLessonId
                          return (
                            <div
                              key={lesson.id}
                              className={`rounded-3xl p-5 flex flex-col justify-between gap-4 transition ${
                                lesson.locked
                                  ? 'bg-[#f2dde2]/80 opacity-75'
                                  : isCurrent
                                    ? 'bg-[#fffafb] ring-2 ring-[#c83e37]/40 shadow-[0_14px_35px_-12px_rgba(200,62,55,0.24)]'
                                    : 'bg-[#f9eaed] shadow-xs'
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7d061d]">
                                    Langkah {lesson.step}
                                  </span>
                                  {lesson.done ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#005e5a]/15 text-[#005e5a] text-[11px] font-bold">
                                      <span>Selesai</span>
                                      <Check className="w-3 h-3" />
                                    </span>
                                  ) : lesson.locked ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#6f4e56]/15 text-[#6f4e56] text-[11px] font-bold">
                                      <Lock className="w-3 h-3" />
                                      <span>Terkunci</span>
                                    </span>
                                  ) : isCurrent ? (
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#c83e37] text-white text-[11px] font-bold">
                                      Mulai di Sini
                                    </span>
                                  ) : null}
                                </div>

                                <h4 className="text-base font-bold text-[#2b171b]">
                                  {lesson.title}
                                </h4>
                                <p className="text-xs text-[#6f4e56] leading-relaxed">
                                  {lesson.subtitle}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={lesson.locked}
                                onClick={lesson.action}
                                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                                  lesson.locked
                                    ? 'bg-[#e5c1c9] text-[#6f4e56] cursor-not-allowed'
                                    : isCurrent
                                      ? 'bg-[#c83e37] hover:bg-[#b0342e] text-white shadow-md cursor-pointer'
                                      : 'bg-[#7d061d] hover:bg-[#610516] text-white shadow-xs cursor-pointer'
                                }`}
                              >
                                <IconComponent className="w-4 h-4" />
                                <span>
                                  {lesson.locked
                                    ? 'Terkunci'
                                    : lesson.done
                                      ? 'Ulangi Materi'
                                      : 'Mulai Belajar'}
                                </span>
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Weak Characters Smart Review Banner */}
      {weakEntries.length > 0 && (
        <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(200,62,55,0.2)] ring-1 ring-[#f0dce0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              復習 • Pelacak Huruf Lemah
            </span>
            <h2 className="text-lg font-bold text-[#2b171b]">
              Ada {weakEntries.length} huruf yang perlu diulang
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {weakEntries.slice(0, 8).map(([char, count]) => (
                <span
                  key={char}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c83e37]/10 text-[#c83e37] text-xs font-bold"
                >
                  <span className="font-jp-serif text-sm">{char}</span>
                  <span className="opacity-75">×{count}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRemedial}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] font-semibold text-sm transition cursor-pointer"
            >
              <span>Detail Remedial</span>
            </button>
            <button
              type="button"
              onClick={onOpenWeakReview}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Latih Huruf Lemah</span>
            </button>
          </div>
        </section>
      )}

      {/* Footer / Granular Reset per Section */}
      <footer className="bg-[#fffafb] rounded-3xl p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.1)] ring-1 ring-[#f0dce0] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6f4e56]">
          <p className="font-semibold text-[#2b171b]">
            Reset Progres per Bagian (hanya mereset bagian yang dipilih)
          </p>
          <p>Progres &amp; skor tersimpan otomatis di browser.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => onResetSection('level1')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Level 1</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('level2')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Level 2</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('level3')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Level 3</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('weak')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Huruf Lemah</span>
          </button>
          {uiConfig.enableWritingCanvas && (
            <button
              type="button"
              onClick={() => onResetSection('writing')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b] font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Menulis</span>
            </button>
          )}
          <button
            type="button"
            onClick={onResetProgress}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#c83e37]/15 hover:bg-[#c83e37]/25 text-[#c83e37] font-semibold transition cursor-pointer sm:ml-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Semua</span>
          </button>
        </div>
      </footer>
    </main>
  )
}

export default LevelSelect
