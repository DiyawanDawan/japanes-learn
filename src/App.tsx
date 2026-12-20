'use client'

import { useCallback, useEffect, useState } from 'react'
import AboutPage from './components/AboutPage'
import AuthModal from './components/AuthModal'
import Flashcards from './components/Flashcards'
import GojuonChart from './components/GojuonChart'
import Level1Quiz from './components/Level1Quiz'
import Level2Arrange from './components/Level2Arrange'
import Level3Type from './components/Level3Type'
import LevelSelect from './components/LevelSelect'
import ListeningQuiz from './components/ListeningQuiz'
import MatchingGame from './components/MatchingGame'
import Navbar from './components/Navbar'
import ProfileModal from './components/ProfileModal'
import ShooterGame from './components/ShooterGame'
import SupportDeveloperModal from './components/SupportDeveloperModal'
import VocabularyReview from './components/VocabularyReview'
import WritingCanvas from './components/WritingCanvas'
import { applyRemoteGameData } from './data/hiraganaData'
import { HIRAGANA_MNEMONICS } from './data/hiraganaMnemonics'
import { HIRAGANA_STROKES } from './data/hiraganaStrokes'
import {
  addBonusScore,
  DEFAULT_PROGRESS,
  fetchProgressFromCloud,
  getOrCreateGuestPlayerKey,
  getWrittenChars,
  loadProgress,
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
  setCustomPlayerKey,
  syncProgressToCloud,
} from './utils/storage'

const PAGE_TITLES = {
  null: 'ひらがな道場 (Hiragana Dojo) — Belajar Bahasa Jepang & Game Hiragana',
  1: 'Level 1: Tebak Huruf Bertahap — ひらがな道場',
  2: 'Level 2: Susun Kata Hiragana — ひらがな道場',
  3: 'Level 3: Tulis Kata Hiragana — ひらがな道場',
  canvas: 'Kanvas Menulis Hiragana — ひらがな道場',
  flashcards: 'Flashcard & Mnemonic Hiragana — ひらがな道場',
  gojuon: 'Tabel Gojūon & Dakuten — ひらがな道場',
  listening: 'Kuis Mendengar Hiragana — ひらがな道場',
  matching: 'Cocokkan Bentuk & Bacaan — ひらがな道場',
  shooter: 'Pesawat Mimis Hiragana — ひらがな道場',
  vocabulary: 'Pengulangan Kosakata — ひらがな道場',
  weak: 'Latih Huruf Lemah — ひらがな道場',
  about: 'Tentang Aplikasi — ひらがな道場 (Hiragana Dojo)',
}

function App() {
  const [progress, setProgress] = useState(() => ({
    ...DEFAULT_PROGRESS,
    bestScores: { ...DEFAULT_PROGRESS.bestScores },
  }))
  const [playerKey, setPlayerKey] = useState('dojo-guest')
  const [authUser, setAuthUser] = useState<{ id: string; name: string; email: string } | null>(null)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [showSupportModal, setShowSupportModal] = useState(false)
  const [supportModalSource, setSupportModalSource] = useState<'level-complete' | 'navbar'>(
    'level-complete',
  )
  const [cloudStatus, setCloudStatus] = useState('idle') // 'idle' | 'syncing' | 'synced' | 'unconfigured' | 'error'
  const [gameDataState, setGameDataState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [gameDataError, setGameDataError] = useState('')
  const [activeLevel, setActiveLevel] = useState<string | number | null>(null)
  const [canvasInitialChar, setCanvasInitialChar] = useState<string | null>(null)

  const syncNow = useCallback(async (nextProgress) => {
    setCloudStatus('syncing')
    const res = await syncProgressToCloud(nextProgress, playerKey)
    if (res?.ok) {
      setCloudStatus('synced')
    } else if (res?.unconfigured) {
      setCloudStatus('unconfigured')
    } else {
      setCloudStatus('error')
    }
  }, [playerKey])

  const loadGameDataFromServer = useCallback(async () => {
    setGameDataState('loading')
    setGameDataError('')
    try {
      const res = await fetch('/api/game-data')
      const gameRes = await res.json()
      if (gameRes?.ok && gameRes.seeded && gameRes.data) {
        applyRemoteGameData(gameRes.data)
        if (gameRes.data.mnemonics) {
          Object.assign(HIRAGANA_MNEMONICS, gameRes.data.mnemonics)
        }
        if (gameRes.data.strokes) {
          Object.assign(HIRAGANA_STROKES, gameRes.data.strokes)
        }
        setGameDataState('ready')
      } else if (gameRes?.ok && !gameRes.seeded) {
        setGameDataError('Database Supabase belum di-seed. Jalankan: npm run db:seed')
        setGameDataState('error')
      } else {
        setGameDataError(
          gameRes?.message || 'Gagal memuat data game dari server Supabase.',
        )
        setGameDataState('error')
      }
    } catch {
      setGameDataError('Tidak dapat terhubung ke server API /api/game-data.')
      setGameDataState('error')
    }
  }, [])

  // Hydrate local storage, load game data from Supabase, & check auth session on mount
  useEffect(() => {
    let cancelled = false
    const local = loadProgress()
    const key = getOrCreateGuestPlayerKey()
    setProgress(local)
    setPlayerKey(key)
    setCustomPlayerKey(key)

    loadGameDataFromServer()

    const loadPlayer = async () => {
      try {
        const response = await fetch('/api/auth/me')
        const authRes = await response.json()
        if (cancelled) return

        if (authRes?.ok && authRes.user) {
          setAuthUser(authRes.user)
          const userKey = `user-${authRes.user.email}`
          setPlayerKey(userKey)
          const result = await fetchProgressFromCloud(userKey)
          if (cancelled) return
          if (result?.ok && result.data) {
            setProgress(result.data)
            setCloudStatus('synced')
          } else if (result?.unconfigured) {
            setCloudStatus('unconfigured')
          } else {
            setCloudStatus('error')
          }
          return
        }

        setAuthUser(null)
        const snapshot = restoreGuestProgressSnapshot()
        if (snapshot) setProgress(snapshot.progress)
        const result = await fetchProgressFromCloud(key)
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

  const handleLevelComplete = useCallback(
    (level, score, passed) => {
      const updated = saveLevelResult(level, score, passed)
      setProgress(updated)
      syncNow(updated)
    },
    [syncNow],
  )

  const handleStageComplete = useCallback(
    (stageId, totalStages, score, passed) => {
      const updated = saveStageResult(stageId, totalStages, score, passed)
      setProgress(updated)
      syncNow(updated)
      if (passed && stageId >= totalStages && updated.completedLevels.includes(1)) {
        setSupportModalSource('level-complete')
        setShowSupportModal(true)
      }
    },
    [syncNow],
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
    user: { id: string; name: string; email: string },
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
    const fresh = resetProgress()
    setProgress(fresh)
    syncNow(fresh)
  }

  return (
    <div className="min-h-screen bg-washi pb-10">
      <Navbar
        activeLevel={activeLevel}
        xp={progress.xp}
        authUser={authUser}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenSupport={() => {
          setSupportModalSource('navbar')
          setShowSupportModal(true)
        }}
        onLogout={handleLogout}
        onNavigate={(target) => {
          if (target === 'canvas') setCanvasInitialChar(null)
          setActiveLevel(target)
        }}
      />

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}
      {showProfileModal && authUser && (
        <ProfileModal
          user={authUser}
          progress={progress}
          onClose={() => setShowProfileModal(false)}
        />
      )}
      {showSupportModal && (
        <SupportDeveloperModal
          source={supportModalSource}
          onClose={() => setShowSupportModal(false)}
        />
      )}

      <div className="px-4 sm:px-6 lg:px-8">
        {gameDataState === 'loading' && (
          <div className="max-w-lg mx-auto bg-[#fffdf8] rounded-3xl p-8 shadow-[0_20px_50px_-15px_rgba(29,53,87,0.16)] text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#1d3557]/10 text-[#1d3557] font-jp-serif text-2xl font-bold flex items-center justify-center animate-pulse">
              あ
            </div>
            <h2 className="text-lg font-bold text-[#1f2430]">
              Memuat Data Hiragana dari Server...
            </h2>
            <p className="text-xs text-[#5d6473]">
              Mengambil huruf, kosakata, tahap, dan level dari database Supabase.
            </p>
          </div>
        )}

        {gameDataState === 'error' && (
          <div className="max-w-lg mx-auto bg-[#fffdf8] rounded-3xl p-8 shadow-[0_20px_50px_-15px_rgba(200,62,55,0.18)] text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#c83e37]/15 text-[#c83e37] font-jp-serif text-2xl font-bold flex items-center justify-center">
              !
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#1f2430]">
                Database Supabase Belum Terhubung / Terisi
              </h2>
              <p className="text-xs text-[#c83e37] font-semibold">{gameDataError}</p>
              <p className="text-xs text-[#5d6473] pt-1">
                Pastikan password di <code className="font-mono">.env.local</code> sudah diisi, lalu jalankan{' '}
                <code className="font-mono">npm run db:push</code> dan{' '}
                <code className="font-mono">npm run db:seed</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={loadGameDataFromServer}
              className="px-5 py-2.5 rounded-xl bg-[#1d3557] hover:bg-[#162842] text-white text-xs font-semibold transition cursor-pointer"
            >
              Coba Muat Ulang dari Server
            </button>
          </div>
        )}

        {gameDataState === 'ready' && activeLevel === null && (
          <LevelSelect
            progress={progress}
            playerKey={playerKey}
            isAuthenticated={Boolean(authUser)}
            cloudStatus={cloudStatus}
            onSwitchPlayerKey={handleSwitchPlayerKey}
            onManualSync={() => syncNow(progress)}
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
            onOpenVocabularyReview={() => setActiveLevel('vocabulary')}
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
            onCompleteSection={() => handleCompleteSection('flashcards')}
            onBackHome={() => setActiveLevel(null)}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
          />
        )}

        {gameDataState === 'ready' && activeLevel === 'gojuon' && (
          <GojuonChart
            onCompleteSection={() => handleCompleteSection('gojuon')}
            onBackHome={() => setActiveLevel(null)}
            onPracticeWrite={(char) => {
              setCanvasInitialChar(char)
              setActiveLevel('canvas')
            }}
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

        {gameDataState === 'ready' && activeLevel === 'vocabulary' && (
          <VocabularyReview
            playerKey={playerKey}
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
      </div>
    </div>
  )
}

export default App
