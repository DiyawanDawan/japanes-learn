'use client'

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  RotateCcw,
  Snail,
  Volume2,
  X,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DAKUTEN_CHARS,
  HIRAGANA_CHARS,
  HIRAGANA_WORDS,
} from '@/data/hiraganaData'
import type {
  CurriculumUnitConfig,
  LevelExamConfig,
  LevelExamSummaryItem,
} from '@/types/curriculum'
import { playCorrectSound, playWrongSound, speakJapanese } from '@/utils/sound'

interface ExamQuestion {
  id: string
  kind: 'choice' | 'listening'
  promptLabel: string
  promptText: string
  speakText?: string
  answer: string
  options: string[]
  keyForWeak: string
}

interface ExamMetaResponse {
  ok: boolean
  message?: string
  level?: { id: string; code: string; name: string; requireExam: boolean }
  exam?: LevelExamConfig | null
  summary?: LevelExamSummaryItem
  attemptsToday?: number
  attemptsRemainingToday?: number | null
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function buildExamQuestions(
  exam: LevelExamConfig | null,
  levelUnits: CurriculumUnitConfig[],
): ExamQuestion[] {
  const targetCount = Math.max(5, Math.min(40, exam?.questionCount ?? 15))
  const includeChars = exam ? exam.includeChars : true
  const includeWords = exam ? exam.includeWords : true
  const includeListening = exam ? exam.includeListening : true

  const pool: ExamQuestion[] = []

  // 1. Level-specific curriculum materials
  const levelMaterials = levelUnits
    .flatMap((u) => u.sections || [])
    .flatMap((s) => s.topics || [])
    .flatMap((t) => t.materials || [])
    .filter((m) => m.isActive !== false && m.expression?.trim() && m.meaning?.trim())

  if (levelMaterials.length >= 2) {
    const meanings = Array.from(new Set(levelMaterials.map((m) => m.meaning.trim())))
    const expressions = Array.from(new Set(levelMaterials.map((m) => m.expression.trim())))
    for (const mat of shuffle(levelMaterials)) {
      const distractors = shuffle(meanings.filter((x) => x !== mat.meaning.trim())).slice(0, 3)
      if (distractors.length >= 1) {
        pool.push({
          id: `mat-c-${mat.id}`,
          kind: 'choice',
          promptLabel: 'Pilih arti yang tepat',
          promptText: mat.expression.trim(),
          speakText: mat.expression.trim(),
          answer: mat.meaning.trim(),
          options: shuffle([mat.meaning.trim(), ...distractors]),
          keyForWeak: mat.expression.trim(),
        })
      }
      if (includeListening && expressions.length >= 2) {
        const exprDistractors = shuffle(expressions.filter((x) => x !== mat.expression.trim())).slice(
          0,
          3,
        )
        pool.push({
          id: `mat-l-${mat.id}`,
          kind: 'listening',
          promptLabel: 'Dengarkan audio lalu pilih ungkapan yang benar',
          promptText: mat.expression.trim(),
          speakText: mat.expression.trim(),
          answer: mat.expression.trim(),
          options: shuffle([mat.expression.trim(), ...exprDistractors]),
          keyForWeak: mat.expression.trim(),
        })
      }
    }
  }

  // 2. Words from game data
  if (includeWords && HIRAGANA_WORDS.length >= 2) {
    const selectedSet = new Set(exam?.selectedWordIds || [])
    const sourceWords =
      selectedSet.size > 0
        ? HIRAGANA_WORDS.filter((w) => w.id && selectedSet.has(w.id))
        : HIRAGANA_WORDS
    const effectiveWords = sourceWords.length >= 2 ? sourceWords : HIRAGANA_WORDS
    const meanings = Array.from(new Set(effectiveWords.map((w) => w.meaningId.trim())))

    for (const w of shuffle(effectiveWords).slice(0, 20)) {
      const distractors = shuffle(meanings.filter((m) => m !== w.meaningId.trim())).slice(0, 3)
      if (distractors.length >= 1) {
        pool.push({
          id: `word-${w.word}-${w.romaji}`,
          kind: 'choice',
          promptLabel: 'Apa arti kosakata berikut?',
          promptText: w.word,
          speakText: w.word,
          answer: w.meaningId.trim(),
          options: shuffle([w.meaningId.trim(), ...distractors]),
          keyForWeak: w.word,
        })
      }
    }
  }

  // 3. Characters from game data
  if (includeChars && HIRAGANA_CHARS.length >= 2) {
    const allChars = [...HIRAGANA_CHARS, ...DAKUTEN_CHARS]
    const romajis = Array.from(new Set(allChars.map((c) => c.romaji.trim())))
    const charSymbols = Array.from(new Set(allChars.map((c) => c.char.trim())))
    for (const c of shuffle(allChars).slice(0, 20)) {
      const distractors = shuffle(romajis.filter((r) => r !== c.romaji.trim())).slice(0, 3)
      pool.push({
        id: `char-c-${c.char}`,
        kind: 'choice',
        promptLabel: 'Pilih cara baca huruf berikut',
        promptText: c.char,
        speakText: c.char,
        answer: c.romaji.trim(),
        options: shuffle([c.romaji.trim(), ...distractors]),
        keyForWeak: c.char,
      })
      if (includeListening) {
        const symDistractors = shuffle(charSymbols.filter((s) => s !== c.char.trim())).slice(0, 3)
        pool.push({
          id: `char-l-${c.char}`,
          kind: 'listening',
          promptLabel: 'Dengarkan suara lalu pilih huruf yang tepat',
          promptText: c.char,
          speakText: c.char,
          answer: c.char,
          options: shuffle([c.char, ...symDistractors]),
          keyForWeak: c.char,
        })
      }
    }
  }

  return shuffle(pool).slice(0, targetCount)
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds)
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export interface ExamSubmitResult {
  levelId: string
  passed: boolean
  scorePercent: number
  minPassScore: number
  rewardXpGranted: number
}

interface LevelExamViewProps {
  playerKey: string
  levelId: string
  levelCode: string
  levelName: string
  levelUnits: CurriculumUnitConfig[]
  fallbackExam: LevelExamConfig | null
  enableSlowAudio: boolean
  onBack: () => void
  onExamSubmitted: (result: ExamSubmitResult) => void
}

export default function LevelExamView({
  playerKey,
  levelId,
  levelCode,
  levelName,
  levelUnits,
  fallbackExam,
  enableSlowAudio,
  onBack,
  onExamSubmitted,
}: LevelExamViewProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exam, setExam] = useState<LevelExamConfig | null>(fallbackExam)
  const [summary, setSummary] = useState<LevelExamSummaryItem | null>(null)
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null)

  // Phases: intro -> running -> result
  const [phase, setPhase] = useState<'intro' | 'running' | 'result'>('intro')
  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const [weakCounts, setWeakCounts] = useState<Record<string, number>>({})
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ExamSubmitResult | null>(null)

  const startedAtRef = useRef<number>(0)
  const submittedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetch(
      `/api/curriculum/exam?levelId=${encodeURIComponent(levelId)}&playerKey=${encodeURIComponent(playerKey)}`,
    )
      .then((r) => r.json())
      .then((json: ExamMetaResponse) => {
        if (cancelled) return
        if (!json?.ok) {
          setError(json?.message || 'Gagal memuat info ujian.')
        } else {
          if (json.exam) setExam(json.exam)
          if (json.summary) setSummary(json.summary)
          setAttemptsRemaining(
            typeof json.attemptsRemainingToday === 'number'
              ? json.attemptsRemainingToday
              : null,
          )
        }
      })
      .catch(() => {
        if (!cancelled) setError('Tidak dapat terhubung ke server ujian.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [levelId, playerKey])

  const submitExam = useCallback(
    async (finalCorrect: number, finalTotal: number, finalWeak: Record<string, number>) => {
      if (submittedRef.current) return
      submittedRef.current = true
      setPhase('result')
      setSubmitting(true)
      setError('')

      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      )
      const clientEventId = `web-exam-${levelId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

      try {
        const res = await fetch('/api/curriculum/exam/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerKey,
            levelId,
            totalQuestions: Math.max(1, finalTotal),
            correctCount: finalCorrect,
            durationSeconds,
            weakSummary: finalWeak,
            clientEventId,
          }),
        })
        const json = await res.json()
        if (!json?.ok) {
          setError(json?.message || 'Gagal menyimpan hasil ujian.')
          const fallbackScore = Math.round((finalCorrect / Math.max(1, finalTotal)) * 100)
          const minPass = exam?.minPassScore ?? 80
          setResult({
            levelId,
            passed: fallbackScore >= minPass,
            scorePercent: fallbackScore,
            minPassScore: minPass,
            rewardXpGranted: 0,
          })
          return
        }

        const examResult: ExamSubmitResult = {
          levelId,
          passed: Boolean(json.passed),
          scorePercent: Number(json.scorePercent ?? 0),
          minPassScore: Number(json.minPassScore ?? exam?.minPassScore ?? 80),
          rewardXpGranted: Number(json.rewardXpGranted ?? 0),
        }
        setResult(examResult)
        setAttemptsRemaining((prev) => (prev === null ? null : Math.max(0, prev - 1)))
        onExamSubmitted(examResult)
      } catch {
        setError('Tidak dapat terhubung ke server untuk menyimpan hasil ujian.')
      } finally {
        setSubmitting(false)
      }
    },
    [exam?.minPassScore, levelId, onExamSubmitted, playerKey],
  )

  // Countdown timer while running
  useEffect(() => {
    if (phase !== 'running' || secondsLeft <= 0) return
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase, secondsLeft])

  // Auto-submit when timer expires
  useEffect(() => {
    if (phase === 'running' && exam && exam.timeLimitSeconds > 0 && secondsLeft === 0) {
      submitExam(correctCount, questions.length, weakCounts)
    }
  }, [correctCount, exam, phase, questions.length, secondsLeft, submitExam, weakCounts])

  const startExam = () => {
    const built = buildExamQuestions(exam, levelUnits)
    if (built.length === 0) {
      setError('Belum cukup soal untuk memulai ujian level ini.')
      return
    }
    submittedRef.current = false
    startedAtRef.current = Date.now()
    setQuestions(built)
    setIndex(0)
    setSelected(null)
    setChecked(false)
    setCorrectCount(0)
    setWeakCounts({})
    setResult(null)
    setError('')
    setSecondsLeft(exam?.timeLimitSeconds && exam.timeLimitSeconds > 0 ? exam.timeLimitSeconds : 0)
    setPhase('running')
    if (built[0]?.kind === 'listening' && built[0].speakText) {
      window.setTimeout(() => speakJapanese(built[0].speakText!, 0.9), 250)
    }
  }

  const currentQuestion = questions[index]
  const weakList = useMemo(
    () => Object.entries(weakCounts).sort((a, b) => b[1] - a[1]),
    [weakCounts],
  )

  const handleCheck = () => {
    if (!currentQuestion || !selected || checked) return
    const isCorrect = selected === currentQuestion.answer
    setChecked(true)
    if (isCorrect) {
      playCorrectSound()
      setCorrectCount((c) => c + 1)
    } else {
      playWrongSound()
      setWeakCounts((prev) => ({
        ...prev,
        [currentQuestion.keyForWeak]: (prev[currentQuestion.keyForWeak] ?? 0) + 1,
      }))
    }
  }

  const handleNext = () => {
    const nextIdx = index + 1
    if (nextIdx >= questions.length) {
      submitExam(correctCount, questions.length, weakCounts)
      return
    }
    setIndex(nextIdx)
    setSelected(null)
    setChecked(false)
    const nextQ = questions[nextIdx]
    if (nextQ?.kind === 'listening' && nextQ.speakText) {
      window.setTimeout(() => speakJapanese(nextQ.speakText!, 0.9), 220)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-[#fffafb] p-10 text-center shadow-sm ring-1 ring-[#f0dce0] space-y-3">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#f0dce0] border-t-[#7d061d]" />
        <p className="text-xs font-semibold text-[#6f4e56]">Menyiapkan ujian {levelCode}...</p>
      </div>
    )
  }

  // INTRO SCREEN
  if (phase === 'intro') {
    const limitReached = attemptsRemaining !== null && attemptsRemaining <= 0
    return (
      <div className="mx-auto max-w-xl rounded-3xl bg-[#fffafb] p-6 sm:p-8 shadow-[0_18px_45px_-16px_rgba(125,6,29,0.22)] ring-1 ring-[#f0dce0] space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#7d061d] text-white shadow-sm">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#9e2431]">
                Ujian Kelulusan • {levelCode}
              </p>
              <h2 className="text-xl font-extrabold text-[#2b171b]">
                {exam?.title || `Ujian Kelulusan ${levelCode} — ${levelName}`}
              </h2>
              {exam?.description && (
                <p className="text-xs text-[#6f4e56] mt-0.5">{exam.description}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl bg-[#f9eaed] p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Jumlah Soal</p>
            <p className="text-lg font-extrabold text-[#2b171b]">{exam?.questionCount ?? 15}</p>
          </div>
          <div className="rounded-2xl bg-[#f9eaed] p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Nilai Lulus</p>
            <p className="text-lg font-extrabold text-[#7d061d]">{exam?.minPassScore ?? 80}%</p>
          </div>
          <div className="rounded-2xl bg-[#f9eaed] p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Waktu</p>
            <p className="text-lg font-extrabold text-[#2b171b]">
              {exam?.timeLimitSeconds && exam.timeLimitSeconds > 0
                ? formatTimer(exam.timeLimitSeconds)
                : 'Bebas'}
            </p>
          </div>
          <div className="rounded-2xl bg-[#005e5a]/10 p-3 text-center">
            <p className="text-[10px] font-bold uppercase text-[#005e5a]">Hadiah XP</p>
            <p className="text-lg font-extrabold text-[#005e5a]">+{exam?.rewardXp ?? 100}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#fdf4f5] px-4 py-3 text-xs text-[#6f4e56] space-y-1">
          <p>
            Skor terbaik:{' '}
            <strong className="text-[#2b171b]">{summary?.bestScore ?? 0}%</strong>
            {summary?.passed && (
              <span className="ml-2 rounded-full bg-[#005e5a]/15 px-2 py-0.5 text-[10px] font-bold text-[#005e5a]">
                Sudah Lulus
              </span>
            )}
          </p>
          {attemptsRemaining !== null && (
            <p>
              Sisa percobaan hari ini:{' '}
              <strong className={limitReached ? 'text-[#c83e37]' : 'text-[#2b171b]'}>
                {attemptsRemaining} / {exam?.maxAttemptsPerDay}
              </strong>
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-2xl bg-[#c83e37]/10 px-4 py-3 text-xs font-semibold text-[#c83e37] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="rounded-2xl bg-[#f9eaed] px-5 py-3 text-xs font-bold text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
          >
            Kembali
          </button>
          <button
            type="button"
            disabled={limitReached || !exam}
            onClick={startExam}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#c83e37] px-6 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#b0342e] disabled:bg-[#e5cfd4] disabled:text-[#6f4e56] disabled:cursor-not-allowed cursor-pointer"
          >
            {limitReached ? <Lock className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{limitReached ? 'Batas Harian Tercapai' : 'Mulai Ujian Sekarang'}</span>
          </button>
        </div>
      </div>
    )
  }

  // RESULT SCREEN
  if (phase === 'result') {
    const passed = result?.passed ?? false
    const score = result?.scorePercent ?? Math.round((correctCount / Math.max(1, questions.length)) * 100)
    const minPass = result?.minPassScore ?? exam?.minPassScore ?? 80
    const canRetry = attemptsRemaining === null || attemptsRemaining > 0

    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-[#fffafb] p-7 sm:p-9 text-center shadow-[0_20px_50px_-15px_rgba(125,6,29,0.22)] ring-1 ring-[#f0dce0] space-y-5">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white shadow-md ${
            passed ? 'bg-[#005e5a]' : 'bg-[#c83e37]'
          }`}
        >
          {passed ? <Award className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
        </div>

        <div className="space-y-1">
          <p
            className={`text-[11px] font-bold uppercase tracking-widest ${
              passed ? 'text-[#005e5a]' : 'text-[#c83e37]'
            }`}
          >
            {submitting
              ? 'Memeriksa Hasil Ujian...'
              : passed
                ? `Selamat! Lulus ${levelCode}`
                : 'Belum Mencapai Nilai Lulus'}
          </p>
          <h2 className="text-2xl font-extrabold text-[#2b171b]">Skor: {score}%</h2>
          <p className="text-xs text-[#6f4e56]">
            {correctCount}/{questions.length} benar • Syarat lulus: {minPass}%
            {passed ? ' • Level berikutnya kini terbuka!' : ''}
          </p>
        </div>

        {(result?.rewardXpGranted ?? 0) > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a]/12 px-4 py-1.5 text-xs font-extrabold text-[#005e5a]">
            <span>Hadiah Kelulusan: +{result?.rewardXpGranted} XP</span>
          </div>
        )}

        {weakList.length > 0 && (
          <div className="rounded-2xl bg-[#f9eaed] p-4 text-left space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7d061d]">
              Perlu Dipelajari Lagi ({weakList.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {weakList.slice(0, 10).map(([key, count]) => (
                <span
                  key={key}
                  className="rounded-full bg-[#fffafb] px-2.5 py-1 text-xs font-bold text-[#c83e37] ring-1 ring-[#e8cdd3]"
                >
                  {key} ×{count}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-[#c83e37]/10 px-3 py-2 text-[11px] font-semibold text-[#c83e37]">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row justify-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="rounded-2xl bg-[#7d061d] px-6 py-3 text-xs font-bold text-white hover:bg-[#610516] cursor-pointer"
          >
            Kembali ke Peta Belajar
          </button>
          {!passed && canRetry && (
            <button
              type="button"
              onClick={startExam}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#f9eaed] px-5 py-3 text-xs font-bold text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Coba Lagi</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  // RUNNING EXAM
  const pct = Math.round(((index + (checked ? 1 : 0)) / Math.max(1, questions.length)) * 100)
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3 rounded-2xl bg-[#fffafb] px-4 py-3 ring-1 ring-[#f0dce0] shadow-xs">
        <button
          type="button"
          onClick={onBack}
          aria-label="Batalkan ujian"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f0dce0]">
            <div
              className="h-full rounded-full bg-[#c83e37] transition-all duration-300"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          <p className="text-[10px] font-bold text-[#6f4e56]">
            Ujian {levelCode} • Soal {index + 1}/{questions.length} • Benar: {correctCount}
          </p>
        </div>

        {exam && exam.timeLimitSeconds > 0 && (
          <div
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-extrabold tabular-nums ${
              secondsLeft <= 30
                ? 'bg-[#c83e37] text-white'
                : 'bg-[#f9eaed] text-[#7d061d]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>
        )}
      </div>

      {currentQuestion && (
        <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-6">
          <div className="text-center space-y-3">
            <p className="text-xs sm:text-sm font-extrabold text-[#6f4e56]">
              {currentQuestion.promptLabel}
            </p>

            {currentQuestion.kind === 'choice' ? (
              <div className="inline-flex flex-col items-center gap-2 rounded-2xl bg-[#f9eaed] px-7 py-4">
                <span className="text-3xl sm:text-4xl font-extrabold font-jp-sans text-[#2b171b]">
                  {currentQuestion.promptText}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    currentQuestion.speakText && speakJapanese(currentQuestion.speakText, 0.9)
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#7d061d] px-6 py-3.5 text-sm font-extrabold text-white hover:bg-[#610516] cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" />
                  <span>Putar Audio</span>
                </button>
                {enableSlowAudio && (
                  <button
                    type="button"
                    onClick={() =>
                      currentQuestion.speakText && speakJapanese(currentQuestion.speakText, 0.6)
                    }
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-[#f9eaed] px-4 py-3.5 text-xs font-extrabold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                  >
                    <Snail className="h-4 w-4" />
                    <span>Pelan</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQuestion.options.map((opt) => {
              const isPicked = selected === opt
              const isRight = opt === currentQuestion.answer
              let cls =
                'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed]'
              if (checked) {
                if (isRight) cls = 'bg-[#005e5a] text-white ring-2 ring-[#005e5a]'
                else if (isPicked) cls = 'bg-[#c83e37] text-white ring-2 ring-[#c83e37]'
                else cls = 'bg-[#f4e6e9] text-[#8a6a72] opacity-70'
              } else if (isPicked) {
                cls = 'bg-[#7d061d] text-white ring-2 ring-[#7d061d]'
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={checked}
                  onClick={() => setSelected(opt)}
                  className={`rounded-2xl px-4 py-3.5 text-sm font-bold text-center transition cursor-pointer disabled:cursor-default ${cls}`}
                >
                  {opt}
                </button>
              )
            })}
          </div>

          {checked && (
            <div
              className={`rounded-2xl p-3.5 flex items-center gap-2.5 text-xs font-bold ${
                selected === currentQuestion.answer
                  ? 'bg-[#005e5a]/10 text-[#005e5a]'
                  : 'bg-[#c83e37]/10 text-[#c83e37]'
              }`}
            >
              {selected === currentQuestion.answer ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <XCircle className="h-5 w-5 shrink-0" />
              )}
              <span>
                {selected === currentQuestion.answer
                  ? 'Benar!'
                  : `Jawaban tepat: ${currentQuestion.answer}`}
              </span>
            </div>
          )}

          <div className="flex justify-end">
            {checked ? (
              <button
                type="button"
                onClick={handleNext}
                className="w-full sm:w-auto rounded-2xl bg-[#7d061d] px-7 py-3 text-sm font-extrabold text-white hover:bg-[#610516] cursor-pointer"
              >
                {index + 1 >= questions.length ? 'Selesai & Kirim Ujian' : 'Soal Berikutnya'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!selected}
                onClick={handleCheck}
                className="w-full sm:w-auto rounded-2xl bg-[#7d061d] px-7 py-3 text-sm font-extrabold text-white hover:bg-[#610516] disabled:bg-[#e5cfd4] disabled:text-[#6f4e56] disabled:cursor-not-allowed cursor-pointer"
              >
                Periksa Jawaban
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
