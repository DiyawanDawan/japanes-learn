'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Bug,
  Coins,
  Crown,
  Flame,
  Ghost,
  Gift,
  Heart,
  HeartCrack,
  RefreshCw,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react'
import { HIRAGANA_CHARS } from '../data/hiraganaData'
import {
  KOTOBLADE_LOOT_POOL,
  MAX_HEARTS,
  buildKotoBladeStages,
  loadKotoBladeState,
  pickNextSrsQuestion,
  recordDailyActivity,
  rollMysteryChestReward,
  saveKotoBladeState,
  updateCharMastery,
  type KotoBladeLootItem,
  type KotoBladeQuestion,
  type KotoBladeStage,
  type KotoBladeState,
} from '../utils/kotoblade'
import {
  playChestSound,
  playSlashSound,
  playWrongSound,
  speakJapanese,
} from '../utils/sound'
import TimerBar from './TimerBar'

interface KotoBladeGameProps {
  onBack: () => void
  onRecordMistake?: (char: string) => void
  onReduceMistake?: (char: string) => void
  onEarnXp?: (xpAmount: number) => void
}

type ScreenPhase = 'map' | 'battle' | 'summary'

interface SessionStats {
  won: boolean
  score: number
  coinsEarned: number
  maxCombo: number
  correctChars: Record<string, number>
  wrongChars: Record<string, number>
  chestOpened: boolean
  chestReward: { bonusCoins: number; unlockedItem: KotoBladeLootItem | null } | null
}

function renderMonsterIcon(stageId: number, isBoss: boolean, className = 'w-6 h-6') {
  if (isBoss) {
    const bossIcons = [Crown, Skull, Swords]
    const Icon = bossIcons[stageId % bossIcons.length]
    return <Icon className={className} />
  }
  const regularIcons = [Bug, Ghost, Flame, Shield, Zap]
  const Icon = regularIcons[stageId % regularIcons.length]
  return <Icon className={className} />
}

function renderLootIcon(id: string, className = 'w-4 h-4') {
  switch (id) {
    case 'katana-bambu':
    case 'pedang-sakura':
      return <Sword className={className} />
    case 'mahkota-shogun':
      return <Crown className={className} />
    case 'lentera-kuil':
      return <Flame className={className} />
    case 'topeng-kitsune':
      return <Sparkles className={className} />
    default:
      return <Award className={className} />
  }
}

function KotoBladeGame({
  onBack,
  onRecordMistake,
  onReduceMistake,
  onEarnXp,
}: KotoBladeGameProps) {
  const stages = useMemo(() => buildKotoBladeStages(), [])
  const [rpgState, setRpgState] = useState<KotoBladeState>(() => loadKotoBladeState())
  const [phase, setPhase] = useState<ScreenPhase>('map')
  const [activeStage, setActiveStage] = useState<KotoBladeStage | null>(() => stages[0] ?? null)

  // Battle state
  const [monsterHp, setMonsterHp] = useState(6)
  const [playerHearts, setPlayerHearts] = useState(MAX_HEARTS)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [score, setScore] = useState(0)
  const [question, setQuestion] = useState<KotoBladeQuestion | null>(null)
  const [timeLeft, setTimeLeft] = useState(5)
  const [feedback, setFeedback] = useState<{
    type: 'correct' | 'wrong' | 'timeout'
    selected?: string
    correctRomaji: string
    damage?: number
    isFever?: boolean
  } | null>(null)
  const [isShaking, setIsShaking] = useState(false)
  const [slashEffect, setSlashEffect] = useState(false)

  // Session summary
  const [summary, setSummary] = useState<SessionStats | null>(null)
  const correctCharsRef = useRef<Record<string, number>>({})
  const wrongCharsRef = useRef<Record<string, number>>({})
  const feedbackTimerRef = useRef<number | null>(null)

  const persistState = useCallback((updater: (prev: KotoBladeState) => KotoBladeState) => {
    setRpgState((prev) => {
      const next = saveKotoBladeState(updater(prev))
      return next
    })
  }, [])

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
    }
  }, [])

  const isFever = combo >= 5

  const startStage = useCallback(
    (stage: KotoBladeStage) => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
        feedbackTimerRef.current = null
      }

      const fresh = loadKotoBladeState()
      const usableHearts = fresh.hearts > 0 ? fresh.hearts : 1
      const updated = saveKotoBladeState(recordDailyActivity({ ...fresh, hearts: usableHearts }))
      setRpgState(updated)

      const firstQ = pickNextSrsQuestion(stage, updated.masteryScores, null)
      correctCharsRef.current = {}
      wrongCharsRef.current = {}

      setActiveStage(stage)
      setMonsterHp(stage.monsterMaxHp)
      setPlayerHearts(usableHearts)
      setCombo(0)
      setMaxCombo(0)
      setScore(0)
      setQuestion(firstQ)
      setTimeLeft(stage.timePerQuestion)
      setFeedback(null)
      setSummary(null)
      setPhase('battle')
    },
    [],
  )

  const finishBattle = useCallback(
    (won: boolean, finalScore: number, finalMaxCombo: number, remainingHearts: number) => {
      if (!activeStage) return
      const coinsEarned = won
        ? activeStage.rewardCoins + finalMaxCombo * 2
        : Math.max(5, Math.floor(finalScore / 20))

      persistState((prev) => {
        const cleared =
          won && !prev.clearedStages.includes(activeStage.id)
            ? [...prev.clearedStages, activeStage.id]
            : prev.clearedStages
        return {
          ...prev,
          coins: prev.coins + coinsEarned,
          hearts: Math.max(0, Math.min(MAX_HEARTS, remainingHearts)),
          lastHeartAt: remainingHearts < MAX_HEARTS ? Date.now() : prev.lastHeartAt,
          clearedStages: cleared,
        }
      })

      if (finalScore > 0) {
        onEarnXp?.(Math.max(10, Math.floor(finalScore / 4)))
      }

      setSummary({
        won,
        score: finalScore,
        coinsEarned,
        maxCombo: finalMaxCombo,
        correctChars: { ...correctCharsRef.current },
        wrongChars: { ...wrongCharsRef.current },
        chestOpened: false,
        chestReward: null,
      })
      setPhase('summary')
    },
    [activeStage, onEarnXp, persistState],
  )

  const advanceQuestion = useCallback(
    (nextMonsterHp: number, nextHearts: number, nextScore: number, nextMaxCombo: number, currentChar: string) => {
      if (!activeStage) return
      if (nextMonsterHp <= 0) {
        finishBattle(true, nextScore, nextMaxCombo, nextHearts)
        return
      }
      if (nextHearts <= 0) {
        finishBattle(false, nextScore, nextMaxCombo, 0)
        return
      }

      setRpgState((latest) => {
        const nextQ = pickNextSrsQuestion(activeStage, latest.masteryScores, currentChar)
        setQuestion(nextQ)
        setTimeLeft(activeStage.timePerQuestion)
        setFeedback(null)
        return latest
      })
    },
    [activeStage, finishBattle],
  )

  const handleAnswer = useCallback(
    (choiceRomaji: string | null) => {
      if (!question || feedback !== null || phase !== 'battle') return

      const isTimeout = choiceRomaji === null
      const isCorrect = !isTimeout && choiceRomaji === question.target.romaji
      const char = question.target.char

      // Update SRS mastery
      persistState((prev) => ({
        ...prev,
        masteryScores: updateCharMastery(prev.masteryScores, char, isCorrect),
      }))

      if (isCorrect) {
        const nextCombo = combo + 1
        const nextMaxCombo = Math.max(maxCombo, nextCombo)
        const feverActive = nextCombo >= 5
        const damage = feverActive ? 2 : 1
        const nextMonsterHp = Math.max(0, monsterHp - damage)
        const gained = (feverActive ? 30 : 15) + nextCombo * 3
        const nextScore = score + gained

        correctCharsRef.current[char] = (correctCharsRef.current[char] ?? 0) + 1
        onReduceMistake?.(char)

        setCombo(nextCombo)
        setMaxCombo(nextMaxCombo)
        setMonsterHp(nextMonsterHp)
        setScore(nextScore)
        setSlashEffect(true)
        playSlashSound(feverActive)
        window.setTimeout(() => speakJapanese(char), 260)
        setFeedback({
          type: 'correct',
          selected: choiceRomaji ?? undefined,
          correctRomaji: question.target.romaji,
          damage,
          isFever: feverActive,
        })

        window.setTimeout(() => setSlashEffect(false), 1300)
        feedbackTimerRef.current = window.setTimeout(() => {
          advanceQuestion(nextMonsterHp, playerHearts, nextScore, nextMaxCombo, char)
        }, 1350)
      } else {
        const nextHearts = Math.max(0, playerHearts - 1)
        wrongCharsRef.current[char] = (wrongCharsRef.current[char] ?? 0) + 1
        onRecordMistake?.(char)

        setCombo(0)
        setPlayerHearts(nextHearts)
        setIsShaking(true)
        playWrongSound()
        window.setTimeout(() => speakJapanese(char), 260)

        setFeedback({
          type: isTimeout ? 'timeout' : 'wrong',
          selected: choiceRomaji ?? undefined,
          correctRomaji: question.target.romaji,
        })

        window.setTimeout(() => setIsShaking(false), 420)
        feedbackTimerRef.current = window.setTimeout(() => {
          advanceQuestion(monsterHp, nextHearts, score, maxCombo, char)
        }, 1500)
      }
    },
    [
      advanceQuestion,
      combo,
      feedback,
      maxCombo,
      monsterHp,
      onRecordMistake,
      onReduceMistake,
      persistState,
      phase,
      playerHearts,
      question,
      score,
    ],
  )

  // Countdown timer
  useEffect(() => {
    if (phase !== 'battle' || feedback !== null || !question) return
    if (timeLeft <= 0) {
      handleAnswer(null)
      return
    }
    const timer = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, t - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [feedback, handleAnswer, phase, question, timeLeft])

  // Keyboard shortcuts 1-4 during battle
  useEffect(() => {
    if (phase !== 'battle' || !question) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (feedback !== null) return
      const idx = ['1', '2', '3', '4'].indexOf(e.key)
      if (idx !== -1 && question.choices[idx]) {
        handleAnswer(question.choices[idx])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [feedback, handleAnswer, phase, question])

  const handleOpenChest = () => {
    if (!summary || summary.chestOpened) return
    const reward = rollMysteryChestReward(rpgState.unlockedItems)
    playChestSound()

    persistState((prev) => ({
      ...prev,
      coins: prev.coins + reward.bonusCoins,
      unlockedItems:
        reward.unlockedItem && !prev.unlockedItems.includes(reward.unlockedItem.id)
          ? [...prev.unlockedItems, reward.unlockedItem.id]
          : prev.unlockedItems,
      equippedItem: reward.unlockedItem?.id ?? prev.equippedItem,
    }))

    setSummary((prev) =>
      prev
        ? {
          ...prev,
          chestOpened: true,
          chestReward: reward,
        }
        : null,
    )
  }

  const weakCharacters = useMemo(() => {
    return HIRAGANA_CHARS.filter((c) => (rpgState.masteryScores[c.char] ?? 100) < 50)
      .sort((a, b) => (rpgState.masteryScores[a.char] ?? 40) - (rpgState.masteryScores[b.char] ?? 40))
      .slice(0, 6)
  }, [rpgState.masteryScores])

  const equippedLoot = KOTOBLADE_LOOT_POOL.find((i) => i.id === rpgState.equippedItem)

  // --- RENDER: STAGE MAP ---
  if (phase === 'map') {
    return (
      <div className="page-container space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#fffafb] shadow-sm text-[#3f1b24] text-sm font-semibold hover:bg-[#f9eaed] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#fffafb] shadow-sm text-xs sm:text-sm font-bold text-[#c83e37]">
              <Heart className="w-4 h-4 fill-[#c83e37]" />
              <span>{rpgState.hearts}/{MAX_HEARTS}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#fffafb] shadow-sm text-xs sm:text-sm font-bold text-[#d97706]">
              <Flame className="w-4 h-4 fill-[#f59e0b]" />
              <span>{rpgState.dailyStreak} Hari</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#fffafb] shadow-sm text-xs sm:text-sm font-bold text-[#9e2431]">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>{rpgState.coins}</span>
            </div>
            {equippedLoot && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#f9eaed] text-xs sm:text-sm font-semibold text-[#3f1b24]">
                {renderLootIcon(equippedLoot.id, 'w-4 h-4 text-[#9e2431]')}
                <span className="hidden sm:inline">{equippedLoot.name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Hero Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-[#9e2431] via-[#861d28] to-[#5a141c] text-white p-5 sm:p-7 shadow-[0_18px_40px_-15px_rgba(158,36,49,0.45)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold tracking-wide uppercase">
                <Sword className="w-3.5 h-3.5" />
                KotoBlade • 言刃
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Tebas Monster Aksara Hiragana
              </h1>
              <p className="text-xs sm:text-sm text-white/85 max-w-2xl">
                Jawab cepat sebelum timer 5 detik habis! Raih 5x kombo beruntun untuk mengaktifkan{' '}
                <strong className="text-amber-300">Fever Mode (2x Damage)</strong>. Huruf lemah akan muncul kembali sebagai{' '}
                <strong className="text-rose-200">Monster Bangkit</strong>.
              </p>
            </div>
            <div className="flex items-center gap-3 self-start sm:self-center bg-white/12 rounded-2xl px-4 py-3">
              <Swords className="w-7 h-7 text-amber-300" />
              <div className="text-xs">
                <div className="text-white/75">Stage Selesai</div>
                <div className="text-lg font-extrabold">
                  {rpgState.clearedStages.length}/{stages.length}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Weak / Revive Monster Preview */}
        {weakCharacters.length > 0 && (
          <div className="rounded-2xl bg-amber-50/90 p-4 shadow-[0_8px_24px_-12px_rgba(217,119,6,0.16)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <div className="text-sm font-bold text-amber-900">
                  Monster Siap Bangkit
                </div>
                <p className="text-xs text-amber-800">
                  Huruf yang masih lemah akan diprioritaskan di pertarungan berikutnya.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {weakCharacters.map((item) => (
                <span
                  key={item.char}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 text-xs font-bold text-[#3f1b24] shadow-xs"
                >
                  <span className="font-jp-serif text-sm">{item.char}</span>
                  <span className="text-amber-700">{rpgState.masteryScores[item.char] ?? 40}%</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Responsive Stage Map Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stages.map((stage) => {
            const isCleared = rpgState.clearedStages.includes(stage.id)
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => startStage(stage)}
                className={`text-left rounded-3xl p-4 sm:p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 shadow-[0_10px_28px_-14px_rgba(158,36,49,0.14)] hover:shadow-[0_16px_34px_-14px_rgba(158,36,49,0.22)] hover:-translate-y-0.5 ${
                  stage.isBoss
                    ? 'bg-gradient-to-br from-[#fff7f8] to-[#fce7ea]'
                    : 'bg-[#fffafb]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                        stage.isBoss
                          ? 'bg-[#9e2431] text-white'
                          : 'bg-[#f9eaed] text-[#9e2431]'
                      }`}
                    >
                      {renderMonsterIcon(stage.id, stage.isBoss, 'w-6 h-6')}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9e2431]">
                          {stage.isBoss ? 'BOSS STAGE' : `STAGE ${stage.id}`}
                        </span>
                        {isCleared && (
                          <span className="px-2 py-0.5 rounded-full bg-[#fce7ea] text-[#9e2431] text-[10px] font-bold">
                            Selesai
                          </span>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#3f1b24]">
                        {stage.title}
                      </h3>
                      <p className="text-xs text-[#6f4e56]">{stage.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 text-xs font-semibold text-[#6f4e56]">
                  <span>HP Monster: {stage.monsterMaxHp}</span>
                  <span className="inline-flex items-center gap-1 text-[#9e2431] font-bold">
                    +{stage.rewardCoins}
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Loot Collection */}
        {rpgState.unlockedItems.length > 0 && (
          <div className="rounded-3xl bg-[#fffafb] p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(158,36,49,0.14)] space-y-3">
            <h2 className="text-sm font-bold text-[#3f1b24] uppercase tracking-wider">
              Koleksi Peti Misteri ({rpgState.unlockedItems.length}/{KOTOBLADE_LOOT_POOL.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {KOTOBLADE_LOOT_POOL.filter((item) => rpgState.unlockedItems.includes(item.id)).map(
                (item) => {
                  const active = rpgState.equippedItem === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => persistState((p) => ({ ...p, equippedItem: item.id }))}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#9e2431] text-white shadow-sm'
                          : 'bg-[#f9eaed] text-[#3f1b24] hover:bg-[#f2d6dc]'
                      }`}
                    >
                      {renderLootIcon(item.id)}
                      <span>{item.name}</span>
                    </button>
                  )
                },
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  // --- RENDER: SUMMARY & MYSTERY CHEST ---
  if (phase === 'summary' && summary) {
    const masteredList = Object.keys(summary.correctChars)
    const weakList = Object.keys(summary.wrongChars)

    return (
      <div className="page-container">
        <div className="rounded-3xl bg-[#fffafb] shadow-[0_20px_50px_-15px_rgba(158,36,49,0.18)] p-6 sm:p-8 space-y-6 text-center">
          <div className="space-y-2">
            <div
              className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center ${
                summary.won ? 'bg-amber-50 text-amber-500' : 'bg-[#f9eaed] text-[#c83e37]'
              }`}
            >
              {summary.won ? <Trophy className="w-9 h-9" /> : <HeartCrack className="w-9 h-9" />}
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#3f1b24]">
              {summary.won ? 'Stage Ditaklukkan!' : 'Tumbang di Pertarungan'}
            </h2>
            <p className="text-sm text-[#6f4e56]">
              {activeStage?.title} • {activeStage?.monsterName}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#f9eaed] p-3.5">
              <div className="text-xs text-[#6f4e56]">Skor</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#3f1b24]">{summary.score}</div>
            </div>
            <div className="rounded-2xl bg-[#f9eaed] p-3.5">
              <div className="text-xs text-[#6f4e56]">Max Kombo</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#9e2431]">
                {summary.maxCombo}x
              </div>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3.5">
              <div className="text-xs text-amber-700">Koin</div>
              <div className="inline-flex items-center justify-center gap-1 text-lg sm:text-xl font-extrabold text-amber-600">
                +{summary.coinsEarned}
                <Coins className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Mystery Chest (Variable Reward) */}
          {summary.won && (
            <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 p-4 sm:p-5 space-y-3">
              {!summary.chestOpened ? (
                <>
                  <div className="text-sm font-bold text-amber-900">
                    Peti Harta Karun Misteri Siap Dibuka!
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenChest}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-md transition-transform active:scale-95 cursor-pointer"
                  >
                    <Gift className="w-5 h-5" />
                    Buka Peti Misteri
                  </button>
                </>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
                    Hadiah Peti Misteri!
                  </div>
                  <div className="inline-flex items-center justify-center gap-1.5 text-lg font-extrabold text-amber-950">
                    +{summary.chestReward?.bonusCoins ?? 0} Koin Bonus
                    <Coins className="w-4 h-4 text-amber-600" />
                  </div>
                  {summary.chestReward?.unlockedItem && (
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white text-sm font-bold text-[#3f1b24] shadow-xs">
                      {renderLootIcon(summary.chestReward.unlockedItem.id, 'w-4 h-4 text-[#9e2431]')}
                      <span>
                        Item Baru: {summary.chestReward.unlockedItem.name} (
                        {summary.chestReward.unlockedItem.rarity})
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SRS Character Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <div className="rounded-2xl bg-[#fff4f5] p-3.5 space-y-2">
              <div className="text-xs font-bold text-[#9e2431] uppercase">
                Dikuasai ({masteredList.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {masteredList.length > 0 ? (
                  masteredList.map((ch) => (
                    <span
                      key={ch}
                      className="px-2.5 py-1 rounded-lg bg-white text-sm font-bold text-[#3f1b24] shadow-xs"
                    >
                      {ch}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[#6f4e56]">Belum ada</span>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-rose-50/70 p-3.5 space-y-2">
              <div className="text-xs font-bold text-rose-800 uppercase">
                Perlu Diulang ({weakList.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {weakList.length > 0 ? (
                  weakList.map((ch) => (
                    <span
                      key={ch}
                      className="px-2.5 py-1 rounded-lg bg-white text-sm font-bold text-rose-900 shadow-xs"
                    >
                      {ch}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-rose-700">Tidak ada kesalahan!</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPhase('map')}
              className="flex-1 px-4 py-3 rounded-2xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#3f1b24] font-bold text-sm cursor-pointer"
            >
              Kembali ke Peta
            </button>
            <button
              type="button"
              onClick={() => activeStage && startStage(activeStage)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#9e2431] hover:bg-[#821b26] text-white font-bold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Main Lagi
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --- RENDER: BATTLE SCREEN ---
  if (!activeStage) return null
  const monsterHpPct = Math.max(0, Math.min(100, (monsterHp / activeStage.monsterMaxHp) * 100))

  return (
    <div className="page-container flex flex-col gap-4">
      {/* Top HUD */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPhase('map')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffafb] shadow-sm text-xs sm:text-sm font-semibold text-[#3f1b24] hover:bg-[#f9eaed] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Peta
          </button>

          {/* Player Hearts */}
          <div className="flex items-center gap-1 bg-[#fffafb] px-3.5 py-2 rounded-xl shadow-sm">
            {Array.from({ length: MAX_HEARTS }).map((_, idx) => (
              <Heart
                key={idx}
                className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform ${
                  idx < playerHearts
                    ? 'fill-[#c83e37] text-[#c83e37] scale-100'
                    : 'text-[#efd5db] scale-90'
                }`}
              />
            ))}
          </div>

          {/* Score & Combo */}
          <div className="flex items-center gap-2">
            {isFever && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                FEVER 2x
              </span>
            )}
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffafb] shadow-sm text-xs sm:text-sm font-extrabold text-[#3f1b24]">
              <Trophy className="w-4 h-4 text-[#9e2431]" />
              <span>{score}</span>
              {combo > 1 && <span className="text-[#9e2431]">({combo}x)</span>}
            </div>
          </div>
        </div>

        {/* Countdown Timer Bar */}
        <div className="bg-[#fffafb] rounded-2xl px-4 py-3 shadow-sm">
          <TimerBar timeLeft={timeLeft} totalTime={activeStage.timePerQuestion} />
        </div>
      </div>

      {/* Middle Arena: Monster + Hiragana Card */}
      <div
        className={`relative rounded-3xl p-5 sm:p-8 flex flex-col items-center justify-center gap-4 transition-all ${
          isFever
            ? 'bg-gradient-to-b from-amber-50 via-white to-[#fff4f5] shadow-[0_0_28px_rgba(245,158,11,0.25)]'
            : 'bg-[#fffafb] shadow-[0_14px_38px_-15px_rgba(158,36,49,0.16)]'
        } ${isShaking ? 'animate-[shake_0.35s_ease-in-out]' : ''}`}
      >
        {/* Monster Header & HP */}
        <div className="w-full max-w-md space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#3f1b24] flex items-center gap-1.5">
              {renderMonsterIcon(activeStage.id, activeStage.isBoss, 'w-4 h-4 text-[#9e2431]')}
              <span>{activeStage.monsterName}</span>
            </span>
            <span className="text-[#9e2431]">
              HP {monsterHp}/{activeStage.monsterMaxHp}
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-[#f2d6dc] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#c83e37] to-[#9e2431] transition-all duration-300"
              style={{ width: `${monsterHpPct}%` }}
            />
          </div>
        </div>

        {/* Revive Badge */}
        {question?.isRevived && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
            <RefreshCw className="w-3.5 h-3.5" />
            Monster Bangkit ({question.mastery}%)
          </div>
        )}

        {/* Hiragana Character Display */}
        <div className="relative flex flex-col items-center justify-center py-2 sm:py-4">
          <div className="font-jp-serif text-7xl sm:text-8xl font-black text-[#3f1b24] select-none leading-none">
            {question?.target.char}
          </div>

          {slashEffect && question && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none animate-pop-shrink-fade">
              <span className="font-jp-serif text-8xl sm:text-9xl font-black text-[#b83b4a] drop-shadow-lg leading-none">
                {question.target.char}
              </span>
              <span className="mt-2 px-6 py-1.5 rounded-full bg-[#b83b4a] text-white font-extrabold text-xl sm:text-2xl tracking-widest shadow-lg">
                {question.target.romaji} • -{feedback?.damage ?? 1} {feedback?.isFever ? 'FEVER!' : ''}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => question && speakJapanese(question.target.char)}
            className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431] text-xs font-bold cursor-pointer transition"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Dengar Suara
          </button>
        </div>

        {/* Instant Feedback Banner on Wrong/Timeout */}
        {feedback && feedback.type !== 'correct' && (
          <div className="w-full max-w-md rounded-2xl bg-rose-50 px-4 py-2.5 text-center text-sm font-bold text-rose-800">
            {feedback.type === 'timeout' ? 'Waktu habis! ' : 'Salah! '}
            Bacaan benar: <span className="text-base underline">{feedback.correctRomaji}</span>
          </div>
        )}
      </div>

      {/* Bottom Controls: 4 Thumb-Friendly Romaji Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {question?.choices.map((choice, idx) => {
          const isSelected = feedback?.selected === choice
          const isCorrectChoice = feedback?.correctRomaji === choice

          let btnStyle =
            'bg-[#fffafb] text-[#3f1b24] hover:bg-[#f9eaed] shadow-[0_8px_22px_-12px_rgba(158,36,49,0.2)]'
          if (feedback) {
            if (isCorrectChoice) {
              btnStyle = 'bg-[#b83b4a] text-white shadow-md'
            } else if (isSelected) {
              btnStyle = 'bg-[#7a1c24] text-white shadow-md'
            } else {
              btnStyle = 'bg-white/60 text-[#6f4e56] opacity-55'
            }
          }

          return (
            <button
              key={choice}
              type="button"
              disabled={feedback !== null}
              onClick={() => handleAnswer(choice)}
              className={`relative py-4 sm:py-5 px-4 rounded-2xl text-xl sm:text-2xl font-extrabold transition-all active:scale-95 cursor-pointer ${btnStyle}`}
            >
              <span className="hidden sm:inline-block absolute top-2 left-3 text-[10px] font-bold opacity-45">
                {idx + 1}
              </span>
              {choice}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default KotoBladeGame
