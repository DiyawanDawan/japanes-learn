import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  PenTool,
  Play,
  RotateCcw,
  Trash2,
  Undo2,
  Volume2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HIRAGANA_CHARS, type HiraganaCharItem, shuffleArray } from '../data/hiraganaData'
import {
  countMeaningfulStrokes,
  evaluateHandwriting,
  resolveStrokeGuides,
  type StrokeData,
} from '../utils/handwriting'
import { playFeedbackWithSpeech, speakJapanese } from '../utils/sound'
import TimerBar from './TimerBar'

const TIME_PER_QUESTION = 20

const GROUP_FILTERS = [
  { id: 'Semua', label: 'Semua' },
  { id: 'Vokal', label: 'Vokal' },
  { id: 'K', label: 'K' },
  { id: 'S', label: 'S' },
  { id: 'T', label: 'T' },
  { id: 'N', label: 'N' },
  { id: 'H', label: 'H' },
  { id: 'M', label: 'M' },
  { id: 'Y', label: 'Y' },
  { id: 'R', label: 'R' },
  { id: 'W', label: 'W' },
]

interface WritingQuizGameProps {
  onCompleteSection?: () => void
  onRecordMistake?: (char: string) => void
  onClearMistake?: (char: string) => void
  onAddScore?: (points: number) => void
  onBackHome: () => void
}

function WritingQuizGame({
  onCompleteSection,
  onRecordMistake,
  onClearMistake,
  onAddScore,
  onBackHome,
}: WritingQuizGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDrawingRef = useRef(false)
  const currentStrokeRef = useRef<{ x: number; y: number }[]>([])
  const autoCheckTimerRef = useRef<number | null>(null)
  const advanceTimerRef = useRef<number | null>(null)

  const [groupFilter, setGroupFilter] = useState('Semua')
  const [questions, setQuestions] = useState<HiraganaCharItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [strokes, setStrokes] = useState<StrokeData[]>([])
  const [showPeek, setShowPeek] = useState(false)
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; message: string } | null>(null)
  const [isFinished, setIsFinished] = useState(false)

  const pool = useMemo(() => {
    if (groupFilter === 'Semua') return HIRAGANA_CHARS
    return HIRAGANA_CHARS.filter((item) => item.group === groupFilter)
  }, [groupFilter])

  const startGame = useCallback(
    (customPool = pool) => {
      if (autoCheckTimerRef.current) window.clearTimeout(autoCheckTimerRef.current)
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current)
      const count = Math.min(8, customPool.length)
      const picked = shuffleArray(customPool).slice(0, count)
      setQuestions(picked)
      setCurrentIndex(0)
      setTimeLeft(TIME_PER_QUESTION)
      setScore(0)
      setCorrectCount(0)
      setMistakes(0)
      setStrokes([])
      setShowPeek(false)
      setFeedback(null)
      setIsFinished(false)
    },
    [pool],
  )

  const currentTarget = questions[currentIndex] ?? null

  const redrawCanvas = useCallback(
    (strokeList: StrokeData[]) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const { width, height } = canvas

      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#fffafb'
      ctx.fillRect(0, 0, width, height)

      // Japanese grid crosshair
      ctx.save()
      ctx.strokeStyle = 'rgba(158, 36, 49, 0.2)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([6, 6])
      ctx.beginPath()
      ctx.moveTo(width / 2, 14)
      ctx.lineTo(width / 2, height - 14)
      ctx.moveTo(14, height / 2)
      ctx.lineTo(width - 14, height / 2)
      ctx.stroke()

      ctx.strokeStyle = 'rgba(158, 36, 49, 0.1)'
      ctx.lineWidth = 1
      ctx.strokeRect(24, 24, width - 48, height - 48)
      ctx.restore()

      // Optional faint guide when user toggles "Intip Bentuk"
      if (showPeek && currentTarget) {
        ctx.save()
        ctx.fillStyle = 'rgba(158, 36, 49, 0.12)'
        ctx.font = '700 220px "Noto Serif JP", serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(currentTarget.char, width / 2, height / 2 + 8)
        ctx.restore()
      }

      // Draw user strokes
      strokeList.forEach((stroke) => {
        if (stroke.points.length === 0) return
        ctx.save()
        ctx.strokeStyle = stroke.color
        ctx.fillStyle = stroke.color
        ctx.lineWidth = stroke.size
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        if (stroke.points.length === 1) {
          ctx.beginPath()
          ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.moveTo(stroke.points[0].x, stroke.points[0].y)
          for (let i = 1; i < stroke.points.length; i += 1) {
            ctx.lineTo(stroke.points[i].x, stroke.points[i].y)
          }
          ctx.stroke()
        }
        ctx.restore()
      })
    },
    [currentTarget, showPeek],
  )

  useEffect(() => {
    redrawCanvas(strokes)
  }, [redrawCanvas, strokes])

  useEffect(() => {
    return () => {
      if (autoCheckTimerRef.current) window.clearTimeout(autoCheckTimerRef.current)
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current)
    }
  }, [])

  const advanceQuestion = useCallback(
    (nextScore: number, nextCorrect: number) => {
      if (currentIndex + 1 >= questions.length) {
        setIsFinished(true)
        if (nextScore > 0) {
          onAddScore?.(nextScore)
        }
        if (nextCorrect >= Math.ceil(questions.length * 0.6)) {
          onCompleteSection?.()
        }
      } else {
        setCurrentIndex((prev) => prev + 1)
        setTimeLeft(TIME_PER_QUESTION)
        setStrokes([])
        setShowPeek(false)
        setFeedback(null)
      }
    },
    [currentIndex, onAddScore, onCompleteSection, questions.length],
  )

  // Countdown timer per question
  useEffect(() => {
    if (!currentTarget || isFinished || feedback !== null) return undefined

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          playFeedbackWithSpeech(false, currentTarget.char)
          onRecordMistake?.(currentTarget.char)
          setMistakes((m) => m + 1)
          setFeedback({
            isCorrect: false,
            message: `Waktu habis! Bentuk huruf "${currentTarget.romaji}" adalah ${currentTarget.char}.`,
          })
          advanceTimerRef.current = window.setTimeout(() => {
            advanceQuestion(score, correctCount)
          }, 1600)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [advanceQuestion, correctCount, currentTarget, feedback, isFinished, onRecordMistake, score])

  const handleCheckDrawing = useCallback(
    (targetStrokes = strokes, isAuto = false) => {
      if (!currentTarget || feedback !== null || isFinished) return

      const result = evaluateHandwriting(currentTarget.char, targetStrokes)
      if (result.isCorrect) {
        playFeedbackWithSpeech(true, currentTarget.char)
        onClearMistake?.(currentTarget.char)
        const earned = (showPeek ? 60 : 100) + timeLeft * 10
        const nextScore = score + earned
        const nextCorrect = correctCount + 1
        setScore(nextScore)
        setCorrectCount(nextCorrect)
        setFeedback({
          isCorrect: true,
          message: `Benar! "${currentTarget.romaji}" = ${currentTarget.char} (+${earned} poin)`,
        })
        advanceTimerRef.current = window.setTimeout(() => {
          advanceQuestion(nextScore, nextCorrect)
        }, 1450)
      } else if (!isAuto) {
        playFeedbackWithSpeech(false, currentTarget.char)
        setFeedback({
          isCorrect: false,
          message: result.reason,
        })
        window.setTimeout(() => {
          setFeedback((prev) => (prev && !prev.isCorrect ? null : prev))
        }, 1200)
      }
    },
    [
      advanceQuestion,
      correctCount,
      currentTarget,
      feedback,
      isFinished,
      onClearMistake,
      score,
      showPeek,
      strokes,
      timeLeft,
    ],
  )

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (feedback !== null || isFinished) return
    e.preventDefault()
    if (autoCheckTimerRef.current) window.clearTimeout(autoCheckTimerRef.current)
    e.currentTarget.setPointerCapture(e.pointerId)
    isDrawingRef.current = true
    const pt = getCanvasPoint(e)
    currentStrokeRef.current = [pt]
    redrawCanvas([...strokes, { color: '#2b171b', size: 12, points: [pt] }])
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return
    const pt = getCanvasPoint(e)
    currentStrokeRef.current = [...currentStrokeRef.current, pt]
    redrawCanvas([
      ...strokes,
      { color: '#2b171b', size: 12, points: currentStrokeRef.current },
    ])
  }

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false
    if (currentStrokeRef.current.length > 0) {
      const nextStrokes = [
        ...strokes,
        { color: '#2b171b', size: 12, points: currentStrokeRef.current },
      ]
      setStrokes(nextStrokes)
      currentStrokeRef.current = []

      if (autoCheckTimerRef.current) window.clearTimeout(autoCheckTimerRef.current)
      const requiredStrokes = currentTarget
        ? (resolveStrokeGuides(currentTarget.char)?.length ?? 2)
        : 2
      if (countMeaningfulStrokes(nextStrokes, 360) >= requiredStrokes) {
        autoCheckTimerRef.current = window.setTimeout(() => {
          if (isDrawingRef.current) return
          handleCheckDrawing(nextStrokes, true)
        }, 1150)
      }
    }
  }

  if (questions.length === 0) {
    return (
      <div className="page-container space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-sm font-semibold text-[#2b171b] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dojo</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#fffafb] p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(43,23,27,0.12)] space-y-6 text-center">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              書取クイズ • Game Menulis Hiragana
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2b171b]">
              Tebak &amp; Tulis di Kanvas
            </h1>
            <p className="text-sm text-[#6f4e56] max-w-md mx-auto">
              Sistem menampilkan bacaan latin (misalnya <strong>sa</strong>), lalu Anda menulis bentuk huruf Hiragana-nya (<strong>さ</strong>) di kanvas sebelum waktu habis!
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9e2431]">
              Pilih Kelompok Huruf
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {GROUP_FILTERS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setGroupFilter(grp.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    groupFilter === grp.id
                      ? 'bg-[#c83e37] text-white shadow-sm'
                      : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                  }`}
                >
                  {grp.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => startGame(pool)}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Mulai Game Menulis ({Math.min(8, pool.length)} Soal)</span>
          </button>
        </div>
      </div>
    )
  }

  if (isFinished) {
    const accuracy = Math.round((correctCount / questions.length) * 100)
    return (
      <div className="page-container">
        <div className="rounded-3xl bg-[#fffafb] p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(43,23,27,0.14)] text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#b83b4a]/15 text-[#b83b4a] flex items-center justify-center mx-auto">
            <PenTool className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
              Selesai!
            </p>
            <h2 className="text-2xl font-bold text-[#2b171b]">Hasil Game Menulis</h2>
            <p className="text-sm text-[#6f4e56]">
              Benar <strong>{correctCount}/{questions.length}</strong> ({accuracy}%) • Skor:{' '}
              <strong className="text-[#9e2431]">{score}</strong>
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {questions.map((item) => (
              <div
                key={item.char}
                className="px-3 py-2 rounded-2xl bg-[#f9eaed] flex items-center gap-2"
              >
                <span className="font-jp-serif text-lg font-bold text-[#9e2431]">
                  {item.char}
                </span>
                <span className="text-xs font-semibold text-[#6f4e56]">{item.romaji}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame(pool)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Main Lagi</span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-sm transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Dojo</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container space-y-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setQuestions([])}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kelompok</span>
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          <span className="px-3 py-1 rounded-full bg-[#fffafb] text-[#9e2431] shadow-sm">
            Soal {currentIndex + 1}/{questions.length}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#9e2431] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      <div className="rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_20px_50px_-15px_rgba(43,23,27,0.14)] space-y-5">
        <TimerBar timeLeft={timeLeft} totalTime={TIME_PER_QUESTION} />

        {/* Prompt: Romaji to write on canvas */}
        <div className="rounded-2xl bg-[#f9eaed] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#c83e37]">
              Tulis Hiragana untuk (Kelompok {currentTarget?.group})
            </span>
            <p className="text-4xl sm:text-5xl font-black tracking-wide text-[#9e2431]">
              {currentTarget?.romaji}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => currentTarget && speakJapanese(currentTarget.char)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffafb] hover:bg-[#f2d6dc] text-[#2b171b] text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[#9e2431]" />
              <span>Dengar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPeek((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffafb] hover:bg-[#f2d6dc] text-[#2b171b] text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              {showPeek ? (
                <EyeOff className="w-4 h-4 text-[#c83e37]" />
              ) : (
                <Eye className="w-4 h-4 text-[#c83e37]" />
              )}
              <span>{showPeek ? 'Sembunyi' : 'Intip'}</span>
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div className="relative mx-auto w-full max-w-[460px] sm:max-w-[500px] aspect-square rounded-3xl overflow-hidden shadow-[inset_0_2px_16px_rgba(158,36,49,0.1)] bg-[#fffafb]">
          <canvas
            ref={canvasRef}
            width={360}
            height={360}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-full touch-none cursor-crosshair"
          />

          {feedback && (
            <div
              className={`absolute inset-x-3 bottom-3 rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 shadow-lg ${
                feedback.isCorrect
                  ? 'bg-[#b83b4a] text-white'
                  : 'bg-[#c83e37] text-white'
              }`}
            >
              {feedback.isCorrect ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <X className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}
        </div>

        {/* Canvas Action Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            disabled={strokes.length === 0 || feedback !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] disabled:opacity-40 text-xs font-semibold text-[#2b171b] transition cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={() => setStrokes([])}
            disabled={strokes.length === 0 || feedback !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] disabled:opacity-40 text-xs font-semibold text-[#2b171b] transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Hapus</span>
          </button>

          <button
            type="button"
            onClick={() => handleCheckDrawing(strokes, false)}
            disabled={strokes.length === 0 || feedback !== null}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#9e2431] hover:bg-[#821c27] disabled:opacity-40 text-xs font-semibold text-white shadow-md transition cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Periksa</span>
          </button>
        </div>

        <p className="text-center text-xs text-[#6f4e56]">
          Kesalahan sejauh ini: <strong>{mistakes}</strong> • Tulisan diperiksa otomatis saat pena diangkat.
        </p>
      </div>
    </div>
  )
}

export default WritingQuizGame
