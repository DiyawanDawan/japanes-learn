'use client'

import { useCallback, useEffect, useState } from 'react'
import AboutPage from './components/AboutPage'
import AuthModal from './components/AuthModal'
import CharacterLessonPage from './components/CharacterLessonPage'
import Flashcards from './components/Flashcards'
import GojuonChart from './components/GojuonChart'
import LeaderboardModal from './components/LeaderboardModal'
import Level1Quiz from './components/Level1Quiz'
import Level2Arrange from './components/Level2Arrange'
import Level3Type from './components/Level3Type'
import LevelSelect from './components/LevelSelect'
import ListeningQuiz from './components/ListeningQuiz'
import MatchingGame from './components/MatchingGame'
import Navbar from './components/Navbar'
import ProfileModal, { type ProfileModalTab } from './components/ProfileModal'
import { isPortalRole, type PublicAuthUser } from './types/auth'
import {
  resolveLanguageUiConfig,
  type CurriculumTreeState,
  type LevelExamSummaryMap,
  type SectionTopicConfig,
  type UnitSectionConfig,
} from './types/curriculum'
import type {
  LevelProgressSummary,
  UnitProgressSummary,
} from './components/learning/curriculumProgress'
import LevelExamView from './components/learning/LevelExamView'
import TopicPracticeView from './components/learning/TopicPracticeView'
import GlobalStopwatchBar from './components/GlobalStopwatchBar'
import SakuraOfflineBanner from './components/SakuraOfflineBanner'
import QuestsView from './components/quests/QuestsView'
import StreakCelebrationModal from './components/quests/StreakCelebrationModal'
import {
  flushOfflineQueue,
  getOfflineQueueCount,
  loadGameDataCache,
  loadLanguagesCache,
  saveGameDataCache,
  saveLanguagesCache,
} from './utils/offlineQueue'
import ReadingPractice from './components/ReadingPractice'
import RemedialPage from './components/RemedialPage'
import ShooterGame from './components/ShooterGame'
import SiteFooter, { type PublicAppDownloadInfo } from './components/SiteFooter'
import KotoBladeGame from './components/KotoBladeGame'
import LanguagePickerModal, { type PublicLanguageOption } from './components/LanguagePickerModal'
import StudyStatsPage from './components/StudyStatsPage'
import SupportDeveloperModal, { type PublicDonationInfo } from './components/SupportDeveloperModal'
import VocabularyReview from './components/VocabularyReview'
import WritingCanvas from './components/WritingCanvas'
import WritingQuizGame from './components/WritingQuizGame'
import { applyRemoteGameData } from './data/hiraganaData'
import { HIRAGANA_MNEMONICS } from './data/hiraganaMnemonics'
import { HIRAGANA_STROKES } from './data/hiraganaStrokes'
import {
  addBonusScore,
  DEFAULT_PROGRESS,
  fetchProgressFromCloud,
  getActiveLanguageCode,
  getOrCreateGuestPlayerKey,
  getWrittenChars,
  hasPickedLanguageWeb,
  loadProgress,
  markPickedLanguageWeb,
  markSectionCompleted,
  normalizeProgress,
  recordCharMistake,
  reduceCharMistake,
  restoreGuestProgressSnapshot,
  resetProgress,
  resetSectionProgress,
  saveGuestProgressSnapshot,
  saveLevelResult,
  saveStageResult,
  saveProgressLocally,
  setActiveLanguageCodeStorage,
  setActiveLevelIdLocally,
  setCustomPlayerKey,
  syncProgressToCloud,
} from './utils/storage'
import { setSpeechLocale } from './utils/sound'

const PAGE_TITLES = {
  null: 'AwanNippon (ひらがな道場) — Belajar Bahasa Jepang & Game Hiragana',
  1: 'Level 1: Tebak Huruf Bertahap — AwanNippon',
  2: 'Level 2: Susun Kata Hiragana — AwanNippon',
  3: 'Level 3: Tulis Kata Hiragana — AwanNippon',
  canvas: 'Kanvas Menulis Hiragana — AwanNippon',
  flashcards: 'Flashcard & Mnemonic Hiragana — AwanNippon',
  gojuon: 'Tabel Gojūon & Dakuten — AwanNippon',
  listening: 'Kuis Mendengar Hiragana — AwanNippon',
  matching: 'Cocokkan Bentuk & Bacaan — AwanNippon',
  shooter: 'Pesawat Auto-Lock Hiragana — AwanNippon',
  kotoblade: 'KotoBlade RPG: Tebas Monster Hiragana — AwanNippon',
  vocabulary: 'Pengulangan Kosakata — AwanNippon',
  'writing-quiz': 'Game Menulis Hiragana — AwanNippon',
  reading: 'Membaca Hiragana — AwanNippon',
  'topic-practice': 'Latihan Pembahasan — AwanNippon',
  'level-exam': 'Ujian Kelulusan Level — AwanNippon',
  quests: 'Misi & Hadiah — AwanNippon',
  remedial: 'Remedial & Evaluasi Kesalahan — AwanNippon',
  weak: 'Latih Huruf Lemah — AwanNippon',
  about: 'Tentang AwanNippon & Pengembang',
}

function App() {
  const [progress, setProgress] = useState(() => ({
    ...DEFAULT_PROGRESS,
    bestScores: { ...DEFAULT_PROGRESS.bestScores },
  }))
  const [playerKey, setPlayerKey] = useState('dojo-guest')
  const [authUser, setAuthUser] = useState<PublicAuthUser | null>(null)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false)
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0)
  const [stopwatchRunning, setStopwatchRunning] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileModalTab>('profile')
  const [showSupportModal, setShowSupportModal] = useState(false)
  const [supportModalSource, setSupportModalSource] = useState<'level-complete' | 'navbar'>(
    'level-complete',
  )
  const [donationInfo, setDonationInfo] = useState<PublicDonationInfo | null>(null)
  const [appDownload, setAppDownload] = useState<PublicAppDownloadInfo | null>(null)
  const [cloudStatus, setCloudStatus] = useState('idle') // 'idle' | 'syncing' | 'synced' | 'unconfigured' | 'error'
  const [gameDataState, setGameDataState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [gameDataError, setGameDataError] = useState('')
  const [activeLevel, setActiveLevel] = useState<string | number | null>(null)
  const [canvasInitialChar, setCanvasInitialChar] = useState<string | null>(null)
  const [languages, setLanguages] = useState<PublicLanguageOption[]>([
    {
      id: 'lang-ja',
      code: 'ja',
      name: 'Bahasa Jepang',
      nativeName: '日本語',
      flagEmoji: '🇯🇵',
      ttsLocale: 'ja-JP',
    },
  ])
  const [activeLangCode, setActiveLangCode] = useState<string>(() => getActiveLanguageCode())
  const [showLanguageModal, setShowLanguageModal] = useState(false)
  const [isLanguageOnboarding, setIsLanguageOnboarding] = useState(false)
  const [curriculumTree, setCurriculumTree] = useState<CurriculumTreeState>({
    languageLevels: [],
    curriculumUnits: [],
    levelExams: [],
  })
  const [levelExamSummary, setLevelExamSummary] = useState<LevelExamSummaryMap>({})
  const [activeTopicSession, setActiveTopicSession] = useState<{
    topic: SectionTopicConfig
    section: UnitSectionConfig
    unitSummary: UnitProgressSummary
  } | null>(null)
  const [returnToTopicAfterGojuon, setReturnToTopicAfterGojuon] = useState(false)
  const [activeExamSummary, setActiveExamSummary] = useState<LevelProgressSummary | null>(null)
  const [streakDays, setStreakDays] = useState(0)
  const [streakWeekDays, setStreakWeekDays] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
  const [freezeCount, setFreezeCount] = useState(0)
  const [energy, setEnergy] = useState(25)
  const [showStreakModal, setShowStreakModal] = useState(false)
  const [isOffline, setIsOffline] = useState(false)
  const [offlinePendingCount, setOfflinePendingCount] = useState(0)
  const [flushingQueue, setFlushingQueue] = useState(false)

  const activeLanguage =
    languages.find((l) => l.code === activeLangCode) ??
    languages[0] ?? {
      id: 'lang-ja',
      code: 'ja',
      name: 'Bahasa Jepang',
      nativeName: '日本語',
      flagEmoji: '🇯🇵',
      ttsLocale: 'ja-JP',
    }

  const activeUiConfig = resolveLanguageUiConfig(activeLanguage.uiConfig)

  const syncNow = useCallback(
    async (nextProgress, options = {}) => {
      setCloudStatus('syncing')
      const res = await syncProgressToCloud(nextProgress, playerKey, {
        ...options,
        lang: activeLangCode,
      })
      if (res?.ok) {
        setCloudStatus('synced')
      } else if (res?.unconfigured) {
        setCloudStatus('unconfigured')
      } else {
        setCloudStatus('error')
      }
    },
    [playerKey, activeLangCode],
  )

  const applyGameDataPayload = useCallback((data: Record<string, unknown>) => {
    applyRemoteGameData(data)
    setCurriculumTree({
      languageLevels: Array.isArray(data.languageLevels)
        ? (data.languageLevels as CurriculumTreeState['languageLevels'])
        : [],
      curriculumUnits: Array.isArray(data.curriculumUnits)
        ? (data.curriculumUnits as CurriculumTreeState['curriculumUnits'])
        : [],
      levelExams: Array.isArray(data.levelExams)
        ? (data.levelExams as CurriculumTreeState['levelExams'])
        : [],
    })
    if (data.mnemonics && typeof data.mnemonics === 'object') {
      Object.assign(HIRAGANA_MNEMONICS, data.mnemonics)
    }
    if (data.strokes && typeof data.strokes === 'object') {
      Object.assign(HIRAGANA_STROKES, data.strokes)
    }
    if (data.donationInfo && typeof data.donationInfo === 'object') {
      setDonationInfo(data.donationInfo as PublicDonationInfo)
    }
    if (data.appDownload && typeof data.appDownload === 'object') {
      setAppDownload(data.appDownload as PublicAppDownloadInfo)
    }
    setGameDataState('ready')
  }, [])

  const loadGameDataFromServer = useCallback(async (langOverride?: string) => {
    const targetLang = (langOverride || activeLangCode || 'ja').toLowerCase()
    setGameDataState('loading')
    setGameDataError('')
    try {
      const res = await fetch(`/api/game-data?lang=${encodeURIComponent(targetLang)}`)
      const gameRes = await res.json()
      if (gameRes?.ok && gameRes.data && (gameRes.seeded || targetLang !== 'ja')) {
        saveGameDataCache(targetLang, gameRes.data)
        applyGameDataPayload(gameRes.data)
      } else if (gameRes?.ok && !gameRes.seeded) {
        setGameDataError('Materi belajar sedang disiapkan. Silakan coba beberapa saat lagi.')
        setGameDataState('error')
      } else {
        const cached = loadGameDataCache(targetLang)
        if (cached) {
          applyGameDataPayload(cached)
        } else {
          setGameDataError(
            gameRes?.message || 'Gagal memuat materi belajar. Silakan coba lagi.',
          )
          setGameDataState('error')
        }
      }
    } catch {
      const cached = loadGameDataCache(targetLang)
      if (cached) {
        applyGameDataPayload(cached)
      } else {
        setGameDataError('Tidak dapat terhubung ke server. Periksa koneksi internetmu.')
        setGameDataState('error')
      }
    }
  }, [activeLangCode, applyGameDataPayload])

  const triggerFlushOfflineQueue = useCallback(async () => {
    setFlushingQueue(true)
    try {
      const { flushed, remaining } = await flushOfflineQueue()
      setOfflinePendingCount(remaining)
      if (flushed > 0 && remaining === 0) {
        setCloudStatus('synced')
      }
    } finally {
      setFlushingQueue(false)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    setIsOffline(!window.navigator.onLine)
    setOfflinePendingCount(getOfflineQueueCount())

    const handleOnline = () => {
      setIsOffline(false)
      triggerFlushOfflineQueue()
    }
    const handleOffline = () => {
      setIsOffline(true)
      setOfflinePendingCount(getOfflineQueueCount())
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [triggerFlushOfflineQueue])

  const handleSelectLanguage = useCallback(
    async (nextCode: string) => {
      const normalized = nextCode.trim().toLowerCase() || 'ja'
      setActiveLanguageCodeStorage(normalized)
      setActiveLangCode(normalized)
      setShowLanguageModal(false)
      setIsLanguageOnboarding(false)
      setActiveLevel(null)

      const matched = languages.find((l) => l.code === normalized)
      if (matched?.ttsLocale) {
        setSpeechLocale(matched.ttsLocale)
      } else {
        setSpeechLocale(normalized === 'ja' ? 'ja-JP' : 'en-US')
      }

      const local = loadProgress(normalized)
      setProgress(local)

      await loadGameDataFromServer(normalized)
      const cloudRes = await fetchProgressFromCloud(playerKey, normalized)
      if (cloudRes?.ok && cloudRes.data) {
        setProgress(cloudRes.data)
        saveProgressLocally(cloudRes.data, normalized)
        if (cloudRes.levelExamSummary) {
          setLevelExamSummary(cloudRes.levelExamSummary)
        }
        setCloudStatus('synced')
      }
    },
    [languages, loadGameDataFromServer, playerKey],
  )

  // Hydrate local storage, load languages & game data from Supabase, & check auth session on mount
  useEffect(() => {
    let cancelled = false
    const initialLang = getActiveLanguageCode()
    const local = loadProgress(initialLang)
    const key = getOrCreateGuestPlayerKey()
    setProgress(local)
    setPlayerKey(key)
    setCustomPlayerKey(key)

    if (!hasPickedLanguageWeb()) {
      setIsLanguageOnboarding(true)
      setShowLanguageModal(true)
    }

    fetch('/api/languages')
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.ok && Array.isArray(json.data) && json.data.length > 0) {
          saveLanguagesCache(json.data)
          setLanguages(json.data)
          const matched = json.data.find((l: PublicLanguageOption) => l.code === initialLang)
          if (matched?.ttsLocale) setSpeechLocale(matched.ttsLocale)
        }
      })
      .catch(() => {
        const cached = loadLanguagesCache<PublicLanguageOption>()
        if (!cancelled && cached && cached.length > 0) {
          setLanguages(cached)
        }
      })

    loadGameDataFromServer(initialLang)

    const loadPlayer = async () => {
      try {
        const response = await fetch('/api/auth/me')
        const authRes = await response.json()
        if (cancelled) return

        if (authRes?.ok && authRes.user) {
          setAuthUser(authRes.user)
          const userKey = `user-${authRes.user.email}`
          setPlayerKey(userKey)
          const result = await fetchProgressFromCloud(userKey, initialLang)
          if (cancelled) return
          if (result?.ok && result.data) {
            setProgress(result.data)
            if (result.levelExamSummary) setLevelExamSummary(result.levelExamSummary)
            setCloudStatus('synced')
          } else if (result?.unconfigured) {
            setCloudStatus('unconfigured')
          } else {
            setCloudStatus('error')
          }
          return
        }

        setAuthUser(null)
        const snapshot = restoreGuestProgressSnapshot(initialLang)
        if (snapshot) setProgress(snapshot.progress)
        const result = await fetchProgressFromCloud(key, initialLang)
        if (cancelled) return
        if (result?.ok && result.data) {
          setProgress(result.data)
          setCloudStatus('synced')
        } else if (result?.unconfigured) {
          setCloudStatus('unconfigured')
        } else {
          setCloudStatus('error')
        }
      } catch {
        if (!cancelled) setCloudStatus('error')
      }
    }

    loadPlayer()
    return () => {
      cancelled = true
    }
  }, [loadGameDataFromServer])

  useEffect(() => {
    document.title = PAGE_TITLES[String(activeLevel)] ?? PAGE_TITLES.null
  }, [activeLevel])

  // Fetch Streak, Freeze & Energy summary lightweightly
  useEffect(() => {
    if (!playerKey) return
    let cancelled = false
    fetch(
      `/api/quests?playerKey=${encodeURIComponent(playerKey)}&lang=${encodeURIComponent(activeLangCode)}`,
    )
      .then((r) => r.json())
      .then((json) => {
        if (cancelled || !json?.ok) return
        setStreakDays(Number(json.streak?.days ?? 0))
        if (Array.isArray(json.streak?.weekDays)) {
          setStreakWeekDays(json.streak.weekDays)
        }
        setFreezeCount(Number(json.streak?.freezeCount ?? 0))
        setEnergy(Number(json.energy ?? 25))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeLangCode, playerKey])

  const recordStudyLog = useCallback(
    (mode: string, score: number, accuracy = 100) => {
      fetch('/api/study-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerKey, lang: activeLangCode, mode, score, accuracy }),
      }).catch(() => {})
    },
    [playerKey, activeLangCode],
  )

  const handleLevelComplete = useCallback(
    (level, score, passed) => {
      const updated = saveLevelResult(level, score, passed)
      setProgress(updated)
      syncNow(updated)
      recordStudyLog(`Level ${level}`, score, passed ? 100 : 60)
    },
    [recordStudyLog, syncNow],
  )

  const handleStageComplete = useCallback(
    (stageId, totalStages, score, passed) => {
      const updated = saveStageResult(stageId, totalStages, score, passed)
      setProgress(updated)
      syncNow(updated)
      recordStudyLog(`Level 1 • Tahap ${stageId}`, score, passed ? 100 : 70)
      if (passed && stageId >= totalStages && updated.completedLevels.includes(1)) {
        setSupportModalSource('level-complete')
        setShowSupportModal(true)
      }
    },
    [recordStudyLog, syncNow],
  )

  const handleRecordMistake = useCallback(
    (char) => {
      const updated = recordCharMistake(char)
      setProgress(updated)
      syncNow(updated)
    },
    [syncNow],
  )

  const handleClearMistake = useCallback(
    (char) => {
      const updated = reduceCharMistake(char)
      setProgress(updated)
      syncNow(updated)
    },
    [syncNow],
  )

  const handleAddScore = useCallback(
    (points) => {
      const updated = addBonusScore(points)
      setProgress(updated)
      syncNow(updated)
    },
    [syncNow],
  )

  const handleCompleteSection = useCallback(
    (sectionId) => {
      const updated = markSectionCompleted(sectionId)
      setProgress(updated)
      syncNow(updated)
    },
    [syncNow],
  )

  const handleSwitchPlayerKey = async (newKey) => {
    const cleaned = setCustomPlayerKey(newKey)
    setPlayerKey(cleaned)
    setCloudStatus('syncing')
    const res = await fetchProgressFromCloud(cleaned)
    if (res?.ok && res.data) {
      setProgress(res.data)
      setCloudStatus('synced')
    } else if (res?.unconfigured) {
      setCloudStatus('unconfigured')
    } else {
      // Save current progress under the new key
      await syncNow(progress)
    }
  }

  const handleAuthSuccess = async (
    user: PublicAuthUser,
    remoteProgress: unknown,
    isNewAccount: boolean,
  ) => {
    const guestProgress = loadProgress()
    saveGuestProgressSnapshot(guestProgress, getWrittenChars())
    setAuthUser(user)
    setShowAuthModal(false)
    const userKey = `user-${user.email}`
    setPlayerKey(userKey)

    if (isNewAccount) {
      setProgress(guestProgress)
      setCloudStatus('syncing')
      const result = await syncProgressToCloud(guestProgress, userKey)
      setCloudStatus(
        result?.ok ? 'synced' : result?.unconfigured ? 'unconfigured' : 'error',
      )
      return
    }

    const result = await fetchProgressFromCloud(userKey)
    if (result?.ok && result.data) {
      setProgress(result.data)
      setCloudStatus('synced')
    } else {
      if (remoteProgress) {
        const fallbackProgress = normalizeProgress(remoteProgress)
        setProgress(fallbackProgress)
        saveProgressLocally(fallbackProgress)
      }
      setCloudStatus(result?.unconfigured ? 'unconfigured' : 'error')
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    setAuthUser(null)
    setShowProfileModal(false)
    const guestKey = getOrCreateGuestPlayerKey()
    setCustomPlayerKey(guestKey)
    setPlayerKey(guestKey)
    const snapshot = restoreGuestProgressSnapshot()
    if (snapshot) {
      setProgress(snapshot.progress)
      const result = await syncProgressToCloud(snapshot.progress, guestKey)
      setCloudStatus(result?.ok ? 'synced' : result?.unconfigured ? 'unconfigured' : 'error')
      return
    }

    const result = await fetchProgressFromCloud(guestKey)
    if (result?.ok && result.data) {
      setProgress(result.data)
      setCloudStatus('synced')
    } else {
      setCloudStatus(result?.unconfigured ? 'unconfigured' : 'error')
    }
  }

  const handleResetProgress = () => {
    const fresh = resetProgress(playerKey)
    setProgress(fresh)
    syncNow(fresh, { forceReset: true })
  }

  const weakCount = Object.keys(progress.weakChars || {}).length

  useEffect(() => {
    if (!stopwatchRunning) return
    const timer = window.setInterval(() => {
      setStopwatchSeconds((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [stopwatchRunning])

  const stopwatchLabel =
    stopwatchRunning || stopwatchSeconds > 0
      ? `${String(Math.floor(stopwatchSeconds / 60)).padStart(2, '0')}:${String(stopwatchSeconds % 60).padStart(2, '0')}`
      : ''

  return (
    <div
      className={`bg-washi ${
        activeLevel === 'shooter' ? 'h-dvh overflow-hidden' : 'min-h-screen pb-10'
      }`}
    >
      {activeLevel !== 'shooter' && (
        <>
          <Navbar
            activeLevel={activeLevel}
            xp={progress.xp}
            weakCount={weakCount}
            streakDays={streakDays}
            energy={energy}
            stopwatchLabel={stopwatchLabel}
            authUser={authUser}
            activeLanguage={activeLanguage}
            uiConfig={activeUiConfig}
            onOpenLanguagePicker={() => {
              setIsLanguageOnboarding(false)
              setShowLanguageModal(true)
            }}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenProfile={() => {
              setProfileInitialTab('profile')
              setShowProfileModal(true)
            }}
            onOpenIdCard={() => {
              setProfileInitialTab('id-card')
              setShowProfileModal(true)
            }}
            onOpenStreak={() => setShowStreakModal(true)}
            onOpenSupport={() => {
              setSupportModalSource('navbar')
              setShowSupportModal(true)
            }}
            onOpenLeaderboard={() => setShowLeaderboardModal(true)}
            onLogout={handleLogout}
            onNavigate={(target) => {
              if (target === 'canvas') setCanvasInitialChar(null)
              setActiveLevel(target)
            }}
          />
          <GlobalStopwatchBar
            playerKey={playerKey}
            languageCode={activeLangCode}
            onSavedXp={(xpBonus) => handleAddScore(xpBonus)}
          />
          <SakuraOfflineBanner
            isOffline={isOffline}
            pendingCount={offlinePendingCount}
            syncing={flushingQueue}
            onRetrySync={triggerFlushOfflineQueue}
          />
        </>
      )}

      <LanguagePickerModal
        open={showLanguageModal}
        isOnboarding={isLanguageOnboarding}
        languages={languages}
        activeCode={activeLangCode}
        onSelect={handleSelectLanguage}
        onClose={() => {
          markPickedLanguageWeb()
          setIsLanguageOnboarding(false)
          setShowLanguageModal(false)
        }}
      />

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {showLeaderboardModal && (
        <LeaderboardModal
          playerKey={playerKey}
          onClose={() => setShowLeaderboardModal(false)}
        />
      )}
      {showProfileModal && authUser && (
        <ProfileModal
          user={authUser}
          progress={progress}
          languages={languages}
          activeLanguage={activeLanguage}
          initialTab={profileInitialTab}
          onUserUpdated={(updated) => setAuthUser(updated)}
          onOpenStats={() => setActiveLevel('stats')}
          onOpenAbout={() => setActiveLevel('about')}
          onOpenLanguagePicker={() => {
            setIsLanguageOnboarding(false)
            setShowLanguageModal(true)
          }}
          onClose={() => setShowProfileModal(false)}
        />
      )}
      {showSupportModal && (
        <SupportDeveloperModal
          source={supportModalSource}
          donationInfo={donationInfo}
          onClose={() => setShowSupportModal(false)}
        />
      )}

      {showStreakModal && (
        <StreakCelebrationModal
          streakDays={streakDays}
          weekDays={streakWeekDays}
          freezeCount={freezeCount}
          onClose={() => setShowStreakModal(false)}
          onOpenQuests={
            activeUiConfig.enableQuests ? () => setActiveLevel('quests') : undefined
          }
        />
      )}

      <div
        className={
          activeLevel === 'shooter'
            ? 'h-full w-full'
            : 'mx-auto w-full max-w-7xl px-3 sm:px-6'
        }
      >
        {gameDataState === 'loading' && (
          <div className="max-w-2xl mx-auto bg-[#fffafb] rounded-3xl p-10 sm:p-12 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] text-center space-y-5">
            <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#9e2431] via-[#e89ca9] to-[#fdf4f5] animate-spin opacity-80" />
              <div className="relative w-16 h-16 rounded-full bg-[#fffafb] flex items-center justify-center shadow-inner">
                <span className="font-jp-serif text-2xl font-bold text-[#9e2431] animate-pulse">
                  桜
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="font-jp-serif text-base font-bold tracking-widest text-[#9e2431]">
                少々お待ちください
              </p>
              <p className="text-xs font-medium text-[#6f4e56]">
                Menyiapkan Dojo...
              </p>
            </div>
          </div>
        )}

        {gameDataState === 'error' && (
          <div className="max-w-lg mx-auto bg-[#fffafb] rounded-3xl p-8 shadow-[0_20px_50px_-15px_rgba(200,62,55,0.18)] text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#c83e37]/15 text-[#c83e37] font-jp-serif text-2xl font-bold flex items-center justify-center">
              !
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#2b171b]">
                Materi Belum Bisa Dimuat
              </h2>
              <p className="text-xs text-[#c83e37] font-semibold">{gameDataError}</p>
              <p className="text-xs text-[#6f4e56] pt-1">
                Pastikan koneksi internetmu aktif, lalu coba muat ulang beberapa saat lagi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadGameDataFromServer()}
              className="px-5 py-2.5 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-xs font-semibold transition cursor-pointer"
            >
              Coba Muat Ulang dari Server
            </button>
          </div>
        )}

        {gameDataState === 'ready' && (activeLevel === null || activeLevel === 'games') && (
          <LevelSelect
            progress={progress}
            playerKey={playerKey}
            viewMode={activeLevel === 'games' ? 'games' : 'learn'}
            uiConfig={activeUiConfig}
            curriculumTree={curriculumTree}
            levelExamSummary={levelExamSummary}
            activeLanguageId={activeLanguage.id}
            activeLanguageCode={activeLangCode}
            activeLanguageName={activeLanguage.name}
            canShowTeacherActions={Boolean(authUser && isPortalRole(authUser.role))}
            onOpenLanguagePicker={() => {
              setIsLanguageOnboarding(false)
              setShowLanguageModal(true)
            }}
            isAuthenticated={Boolean(authUser)}
            cloudStatus={cloudStatus}
            onSwitchPlayerKey={handleSwitchPlayerKey}
            onManualSync={() => syncNow(progress)}
            onSelectActiveLevel={(levelId) => {
              const updated = setActiveLevelIdLocally(levelId, activeLangCode)
              setProgress(updated)
              syncNow(updated)
            }}
            onStartTopic={(topic, section, unitSummary) => {
              setActiveTopicSession({ topic, section, unitSummary })
              setActiveLevel('topic-practice')
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }
            }}
            onOpenExam={(summary) => {
              setActiveExamSummary(summary)
              setActiveLevel('level-exam')
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }
            }}
            onSelectLevel={(lvl) => setActiveLevel(lvl)}
            onOpenCanvas={() => {
              setCanvasInitialChar(null)
              setActiveLevel('canvas')
            }}
            onOpenFlashcards={() => setActiveLevel('flashcards')}
            onOpenGojuon={() => setActiveLevel('gojuon')}
            onOpenListening={() => setActiveLevel('listening')}
            onOpenMatching={() => setActiveLevel('matching')}
            onOpenShooter={() => setActiveLevel('shooter')}
            onOpenKotoBlade={() => setActiveLevel('kotoblade')}
            onOpenVocabularyReview={() => setActiveLevel('vocabulary')}
            onOpenWritingQuiz={() => setActiveLevel('writing-quiz')}
            onOpenReading={() => setActiveLevel('reading')}
            onOpenRemedial={() => setActiveLevel('remedial')}
            onOpenWeakReview={() => setActiveLevel('weak')}
            onResetSection={(section) => {
              const updated = resetSectionProgress(section)
              setProgress(updated)
              syncNow(updated)
            }}
            onResetProgress={handleResetProgress}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'flashcards' && (
          <Flashcards
            enableSlowAudio={activeUiConfig.enableSlowAudio}
            enableWordShare={activeUiConfig.enableWordShare}
            onCompleteSection={() => handleCompleteSection('flashcards')}
            onBackHome={() => setActiveLevel(null)}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'quests' && (
          <QuestsView
            playerKey={playerKey}
            languageCode={activeLangCode}
            isAuthenticated={Boolean(authUser)}
            enableStreakFreeze={activeUiConfig.enableStreakFreeze}
            enableEnergySystem={activeUiConfig.enableEnergySystem}
            onOpenAuth={() => setShowAuthModal(true)}
            onSnapshotLoaded={(snap) => {
              setStreakDays(snap.streakDays)
              setStreakWeekDays(snap.weekDays)
              setFreezeCount(snap.freezeCount)
              setEnergy(snap.energy)
            }}
            onRewardClaimed={(rewardXp, rewardFreeze) => {
              setProgress((prev) => {
                const updated = {
                  ...prev,
                  xp: prev.xp + rewardXp,
                }
                saveProgressLocally(updated, activeLangCode)
                return updated
              })
              if (rewardFreeze > 0) {
                setFreezeCount((prev) => prev + rewardFreeze)
              }
            }}
            onBack={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'gojuon' && (
          <GojuonChart
            playerKey={playerKey}
            onCompleteSection={() => handleCompleteSection('gojuon')}
            onBackHome={() => {
              if (returnToTopicAfterGojuon && activeTopicSession) {
                setReturnToTopicAfterGojuon(false)
                setActiveLevel('topic-practice')
              } else {
                setActiveLevel(null)
              }
            }}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
            onStartCharacterLesson={() => setActiveLevel('char-lesson')}
          />
        )}

        {gameDataState === 'ready' &&
          activeLevel === 'topic-practice' &&
          activeTopicSession &&
          (() => {
            const unitReviewMaterials = activeTopicSession.unitSummary.unit.sections
              .flatMap((s) => s.topics || [])
              .flatMap((t) => t.materials || [])
            const sectionTopics = [...(activeTopicSession.section.topics || [])]
              .filter((t) => t.isActive !== false)
              .sort((a, b) => a.sortOrder - b.sortOrder)
            const currentIdx = sectionTopics.findIndex(
              (t) => t.id === activeTopicSession.topic.id,
            )
            const nextTopic =
              currentIdx >= 0 && currentIdx + 1 < sectionTopics.length
                ? sectionTopics[currentIdx + 1]
                : null

            return (
              <TopicPracticeView
                key={activeTopicSession.topic.id}
                playerKey={playerKey}
                unitTitle={activeTopicSession.unitSummary.unit.title}
                section={activeTopicSession.section}
                topic={activeTopicSession.topic}
                unitReviewMaterials={unitReviewMaterials}
                enableGojuon={activeUiConfig.enableGojuon}
                enableSlowAudio={activeUiConfig.enableSlowAudio}
                canShowTeacherActions={Boolean(authUser && isPortalRole(authUser.role))}
                languageId={activeLanguage.id}
                languageCode={activeLangCode}
                onBack={() => {
                  setReturnToTopicAfterGojuon(false)
                  setActiveLevel(null)
                }}
                onOpenGojuon={() => {
                  setReturnToTopicAfterGojuon(true)
                  setActiveLevel('gojuon')
                }}
                onRecordMistake={handleRecordMistake}
                onCompleted={(res) => {
                  setProgress((prev) => {
                    const mergedIds = Array.from(
                      new Set([...(prev.completedTopicIds || []), ...res.completedTopicIds]),
                    )
                    const updated = {
                      ...prev,
                      completedTopicIds: mergedIds,
                      xp: prev.xp + res.rewardXpGranted,
                      totalScore: prev.totalScore + res.accuracy,
                    }
                    saveProgressLocally(updated, activeLangCode)
                    return updated
                  })
                  setCloudStatus('synced')
                }}
                nextTopic={nextTopic}
                onStartNextTopic={(next) => {
                  setActiveTopicSession({
                    ...activeTopicSession,
                    topic: next,
                  })
                  if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }
                }}
              />
            )
          })()}

        {gameDataState === 'ready' && activeLevel === 'level-exam' && activeExamSummary && (
          <LevelExamView
            key={activeExamSummary.level.id}
            playerKey={playerKey}
            levelId={activeExamSummary.level.id}
            levelCode={activeExamSummary.level.code}
            levelName={activeExamSummary.level.name}
            levelUnits={activeExamSummary.unitSummaries.map((u) => u.unit)}
            fallbackExam={activeExamSummary.exam}
            enableSlowAudio={activeUiConfig.enableSlowAudio}
            onBack={() => setActiveLevel(null)}
            onExamSubmitted={(res) => {
              setLevelExamSummary((prev) => {
                const existing = prev[res.levelId]
                return {
                  ...prev,
                  [res.levelId]: {
                    levelId: res.levelId,
                    bestScore: Math.max(existing?.bestScore ?? 0, res.scorePercent),
                    passed: Boolean(existing?.passed || res.passed),
                    attemptsCount: (existing?.attemptsCount ?? 0) + 1,
                    attemptsToday: (existing?.attemptsToday ?? 0) + 1,
                    lastAttemptAt: new Date().toISOString(),
                  },
                }
              })
              if (res.rewardXpGranted > 0) {
                setProgress((prev) => {
                  const updated = {
                    ...prev,
                    xp: prev.xp + res.rewardXpGranted,
                    totalScore: prev.totalScore + res.scorePercent,
                  }
                  saveProgressLocally(updated, activeLangCode)
                  return updated
                })
              }
            }}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'char-lesson' && (
          <CharacterLessonPage
            playerKey={playerKey}
            onCompleteLesson={(score, xpEarned, updatedMastery) => {
              const base = loadProgress()
              const nextTotal = base.totalScore + score + xpEarned
              const nextProgress = {
                ...base,
                totalScore: nextTotal,
                xp: base.xp + score + xpEarned,
                charMastery: { ...(base.charMastery || {}), ...(updatedMastery || {}) },
              }
              saveProgressLocally(nextProgress)
              setProgress(nextProgress)
              syncNow(nextProgress)
            }}
            onBackToChart={() => setActiveLevel('gojuon')}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'listening' && (
          <ListeningQuiz
            onCompleteSection={() => handleCompleteSection('listening')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'matching' && (
          <MatchingGame
            onCompleteSection={() => handleCompleteSection('matching')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onAddScore={handleAddScore}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'shooter' && (
          <ShooterGame
            onCompleteSection={() => handleCompleteSection('shooter')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onAddScore={handleAddScore}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'kotoblade' && (
          <KotoBladeGame
            onBack={() => setActiveLevel(null)}
            onRecordMistake={handleRecordMistake}
            onReduceMistake={handleClearMistake}
            onEarnXp={(xpAmount) => handleAddScore(xpAmount)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'vocabulary' && (
          <VocabularyReview
            playerKey={playerKey}
            isJapanese={activeLangCode === 'ja'}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'writing-quiz' && (
          <WritingQuizGame
            onCompleteSection={() => handleCompleteSection('writing-quiz')}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onAddScore={handleAddScore}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'reading' && (
          <ReadingPractice
            onCompleteSection={() => handleCompleteSection('reading')}
            onAddScore={handleAddScore}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'remedial' && (
          <RemedialPage
            weakChars={(progress.weakChars || {}) as Record<string, number>}
            isJapanese={activeLangCode === 'ja'}
            languageName={activeLanguage.name}
            onStartRemedialQuiz={() => setActiveLevel('weak')}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
            onClearChar={handleClearMistake}
            onResetWeak={() => {
              const updated = resetSectionProgress('weak')
              setProgress(updated)
              syncNow(updated)
            }}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && (activeLevel === 1 || activeLevel === 'weak') && (
          <Level1Quiz
            progress={progress}
            initialWeakMode={activeLevel === 'weak'}
            onStageComplete={handleStageComplete}
            onRecordMistake={handleRecordMistake}
            onClearMistake={handleClearMistake}
            onNextLevel={() => setActiveLevel(2)}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 2 && (
          <Level2Arrange
            onComplete={handleLevelComplete}
            onNextLevel={() => setActiveLevel(3)}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 3 && (
          <Level3Type
            onComplete={handleLevelComplete}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'canvas' && (
          <WritingCanvas
            initialChar={canvasInitialChar}
            onBackHome={() => setActiveLevel(null)}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'about' && (
          <AboutPage
            onBackHome={() => setActiveLevel(null)}
            onStartPath={() => setActiveLevel('flashcards')}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'stats' && (
          <StudyStatsPage
            playerKey={playerKey}
            weakChars={(progress.weakChars || {}) as Record<string, number>}
            stopwatchSeconds={stopwatchSeconds}
            stopwatchRunning={stopwatchRunning}
            onToggleStopwatch={() => setStopwatchRunning((r) => !r)}
            onResetStopwatch={() => {
              setStopwatchRunning(false)
              setStopwatchSeconds(0)
            }}
            onStopwatchSaved={(xpBonus) => handleAddScore(xpBonus)}
            onBackHome={() => setActiveLevel(null)}
          />
        )}
      </div>

      {activeLevel !== 'shooter' && (
        <SiteFooter
          onNavigate={(lvl) => {
            setActiveLevel(lvl as typeof activeLevel)
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
          }}
          onOpenLeaderboard={() => setShowLeaderboardModal(true)}
          onOpenSupport={() => {
            setSupportModalSource('navbar')
            setShowSupportModal(true)
          }}
          appDownload={appDownload}
        />
      )}
    </div>
  )
}

export default App
