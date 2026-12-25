'use client'

import { getActiveLanguageCode } from '../utils/storage'

import { ArrowLeft, Trash2, Volume2, Zap } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { DAKUTEN_CHARS, HIRAGANA_CHARS } from '../data/hiraganaData'
import { HIRAGANA_STROKES } from '../data/hiraganaStrokes'
import { incrementCharMastery, loadCharMastery } from '../utils/charMastery'
import {
  countMeaningfulStrokes,
  evaluateHandwriting,
  resolveStrokeGuides,
  type StrokeData,
} from '../utils/handwriting'
import { playFeedbackWithSpeech, playWrongSound, speakJapanese } from '../utils/sound'

interface CharItem {
  char: string
  romaji: string
  group: string
}

type StepType = 'choose' | 'match' | 'draw'

interface LessonStep {
  type: StepType
  target: CharItem
  options?: CharItem[]
  pairItems?: CharItem[]
}

interface CharacterLessonPageProps {
  playerKey: string
  useDakuten?: boolean
  onCompleteLesson: (
    score: number,
    xpEarned: number,
    updatedMastery?: Record<string, number>,
  ) => void
  onBackToChart: () => void
}

function buildLessonSteps(
  playerKey: string,
  useDakuten = false,
): {
  steps: LessonStep[]
  practicedChars: string[]
} {
  const mastery = loadCharMastery(playerKey)
  const sourceChars = useDakuten && DAKUTEN_CHARS.length > 0 ? DAKUTEN_CHARS : HIRAGANA_CHARS
  const pool = [...sourceChars].sort(
    (a, b) => (mastery[a.char] ?? 0) - (mastery[b.char] ?? 0),
  )
  const focus = pool.slice(0, 8).sort(() => Math.random() - 0.5).slice(0, 5)
  const practicedChars = focus.map((c) => c.char)
  const steps: LessonStep[] = []

  focus.forEach((target, i) => {
    const others = sourceChars
      .filter((c) => c.char !== target.char)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
    steps.push({
      type: 'choose',
      target,
      options: [target, ...others].sort(() => Math.random() - 0.5),
    })

    if (i === 1 || i === 3) {
      steps.push({
        type: 'match',
        target,
        pairItems: [...focus].sort(() => Math.random() - 0.5).slice(0, 5),
      })
    }

    steps.push({ type: 'draw', target })
  })

  return { steps, practicedChars }
}

function CharacterLessonPage({
  playerKey,
  useDakuten = false,
  onCompleteLesson,
  onBackToChart,
}: CharacterLessonPageProps) {
  const [dakutenMode, setDakutenMode] = useState(useDakuten)
  const [lesson, setLesson] = useState(() => buildLessonSteps(playerKey, useDakuten))
  const [idx, setIdx] = useState(0)
  const [combo, setCombo] = useState(0)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [finished, setFinished] = useState(false)

  // Choose state
  const [selectedChar, setSelectedChar] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [isRight, setIsRight] = useState(false)

  // Match state
  const [leftItems, setLeftItems] = useState<CharItem[]>([])
  const [rightItems, setRightItems] = useState<CharItem[]>([])
  const [matchedChars, setMatchedChars] = useState<string[]>([])
  const [pairLeft, setPairLeft] = useState<string | null>(null)
  const [pairRight, setPairRight] = useState<string | null>(null)

  // Draw state
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [strokes, setStrokes] = useState<StrokeData[]>([])
  const [activePoints, setActivePoints] = useState<{ x: number; y: number }[]>([])
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawFeedback, setDrawFeedback] = useState('')

  const currentStep = lesson.steps[idx]

  const initStep = useCallback(
    (stepIdx: number) => {
      const step = lesson.steps[stepIdx]
      if (!step) return
      setSelectedChar(null)
      setChecked(false)
      setIsRight(false)
      setStrokes([])
      setActivePoints([])
      setDrawFeedback('')
      setMatchedChars([])
      setPairLeft(null)
      setPairRight(null)
      if (step.type === 'match' && step.pairItems) {
        setLeftItems([...step.pairItems].sort(() => Math.random() - 0.5))
        setRightItems([...step.pairItems].sort(() => Math.random() - 0.5))
      }
    },
    [lesson.steps],
  )

  useEffect(() => {
    initStep(0)
  }, [initStep])

  // Render drawing canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || currentStep?.type !== 'draw') return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const size = canvas.width
    ctx.clearRect(0, 0, size, size)

    // Crosshair dashed grid
    ctx.save()
    ctx.strokeStyle = '#e8ccd2'
    ctx.lineWidth = 1.5
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.moveTo(size / 2, 0)
    ctx.lineTo(size / 2, size)
    ctx.moveTo(0, size / 2)
    ctx.lineTo(size, size / 2)
    ctx.stroke()
    ctx.restore()

    // Ghost character + stroke arrow
    ctx.save()
    ctx.fillStyle = 'rgba(43, 23, 27, 0.12)'
    ctx.font = '700 210px "Noto Serif JP", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(currentStep.target.char, size / 2, size / 2 + 8)
    ctx.restore()

    const guides = HIRAGANA_STROKES[currentStep.target.char]
    if (Array.isArray(guides)) {
      guides.forEach((pts, i) => {
        if (!pts.length) return
        ctx.save()
        ctx.strokeStyle = 'rgba(184, 59, 74, 0.32)'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        pts.forEach((pt, j) => {
          const x = (pt[0] / 100) * size
          const y = (pt[1] / 100) * size
          if (j === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.stroke()

        const sx = (pts[0][0] / 100) * size
        const sy = (pts[0][1] / 100) * size
        ctx.fillStyle = 'rgba(158, 36, 49, 0.8)'
        ctx.beginPath()
        ctx.arc(sx, sy, 10, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 10px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(i + 1), sx, sy)
        ctx.restore()
      })
    }

    const drawStroke = (pts: { x: number; y: number }[]) => {
      if (!pts.length) return
      ctx.save()
      ctx.strokeStyle = '#2b171b'
      ctx.fillStyle = '#2b171b'
      ctx.lineWidth = 12
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (pts.length === 1) {
        ctx.beginPath()
        ctx.arc(pts[0].x, pts[0].y, 6, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y)
        }
        ctx.stroke()
      }
      ctx.restore()
    }

    strokes.forEach((s) => drawStroke(s.points))
    if (activePoints.length) drawStroke(activePoints)
  }, [currentStep, strokes, activePoints])

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const handleCheckChoose = (pickOverride?: string) => {
    const pick = pickOverride ?? selectedChar
    if (!pick || !currentStep || checked) return
    const ok = pick === currentStep.target.char
    setSelectedChar(pick)
    setChecked(true)
    setIsRight(ok)
    if (ok) {
      setCorrectCount((c) => c + 1)
      setCombo((c) => c + 1)
      setScore((s) => s + 15)
    } else {
      setCombo(0)
    }
    playFeedbackWithSpeech(ok, currentStep.target.char)
  }

  const handleCheckDraw = (
    strokesOverride?: { color: string; size: number; points: { x: number; y: number }[] }[],
    isAuto = false,
  ) => {
    if (!currentStep || checked) return
    const res = evaluateHandwriting(currentStep.target.char, strokesOverride ?? strokes, 320)
    if (!res.isCorrect && isAuto) return
    setDrawFeedback(res.reason)
    if (res.isCorrect) {
      setChecked(true)
      setIsRight(true)
      setCorrectCount((c) => c + 1)
      setCombo((c) => c + 1)
      setScore((s) => s + 20)
      playFeedbackWithSpeech(true, currentStep.target.char)
    } else if (!strokesOverride) {
      setCombo(0)
      playWrongSound()
    }
  }

  const tryPairMatch = (nextLeft: string | null, nextRight: string | null) => {
    if (!nextLeft || !nextRight) return
    const left = leftItems.find((e) => e.char === nextLeft)
    const right = rightItems.find((e) => e.romaji === nextRight)
    if (!left || !right) return

    if (left.char === right.char) {
      const updated = [...matchedChars, left.char]
      setMatchedChars(updated)
      setPairLeft(null)
      setPairRight(null)
      playFeedbackWithSpeech(true, left.char)
      if (updated.length === leftItems.length) {
        setChecked(true)
        setIsRight(true)
        setCorrectCount((c) => c + 1)
        setCombo((c) => c + 1)
        setScore((s) => s + 25)
      }
    } else {
      setCombo(0)
      playWrongSound()
      window.setTimeout(() => {
        setPairLeft(null)
        setPairRight(null)
      }, 260)
    }
  }

  const handleNext = async () => {
    const nextIdx = idx + 1
    if (nextIdx >= lesson.steps.length) {
      const updatedMastery = incrementCharMastery(playerKey, lesson.practicedChars, 35)
      const xpEarned = 30
      onCompleteLesson(score, xpEarned, updatedMastery)
      try {
        await fetch('/api/study-logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerKey,
            lang: getActiveLanguageCode(),
            mode: 'Pelajari Karakternya',
            score,
            accuracy: Math.min(
              100,
              Math.round((correctCount / lesson.steps.length) * 100),
            ),
          }),
        })
      } catch {
        // Ignore network error
      }
      setFinished(true)
      return
    }
    setIdx(nextIdx)
    initStep(nextIdx)
  }

  if (finished) {
    return (
      <div className="page-container">
        <div className="bg-[#fffafb] rounded-3xl p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] text-center space-y-5">
        <h2 className="text-2xl font-extrabold text-[#2b171b]">
          Latihan Karakter Selesai!
        </h2>
        <p className="text-sm text-[#6f4e56]">
          Penguasaan {lesson.practicedChars.length} huruf di peta Gojūon naik.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#f9eaed] p-4">
            <p className="text-xs font-semibold text-[#6f4e56]">Skor</p>
            <p className="text-2xl font-extrabold text-[#9e2431]">{score}</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4">
            <p className="text-xs font-semibold text-emerald-700">Bonus XP</p>
            <p className="text-2xl font-extrabold text-emerald-700">+30 XP</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToChart}
          className="w-full py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-bold transition cursor-pointer"
        >
          Lihat Peta Huruf
        </button>
        </div>
      </div>
    )
  }

  if (!currentStep) return null
  const progressPct = Math.round(((idx + (checked ? 1 : 0)) / lesson.steps.length) * 100)

  return (
    <div className="page-container space-y-5">
      {/* Top Progress Bar */}
      <div className="flex items-center gap-3 bg-[#fffafb] rounded-2xl px-4 py-3 shadow-sm">
        <button
          type="button"
          onClick={onBackToChart}
          className="p-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] cursor-pointer"
          aria-label="Kembali"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 h-3 rounded-full bg-[#f9eaed] overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.max(6, progressPct)}%` }}
          />
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-extrabold">
          <Zap className="w-3.5 h-3.5" />
          {combo}
        </span>
      </div>

      {/* Mode Switch: Gojūon vs Dakuten */}
      {DAKUTEN_CHARS.length > 0 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!dakutenMode) return
              setDakutenMode(false)
              setLesson(buildLessonSteps(playerKey, false))
              setIdx(0)
              setCombo(0)
              setScore(0)
              setChecked(false)
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              !dakutenMode
                ? 'bg-[#9e2431] text-white'
                : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f2d6dc]'
            }`}
          >
            Gojūon ({HIRAGANA_CHARS.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (dakutenMode) return
              setDakutenMode(true)
              setLesson(buildLessonSteps(playerKey, true))
              setIdx(0)
              setCombo(0)
              setScore(0)
              setChecked(false)
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              dakutenMode
                ? 'bg-[#9e2431] text-white'
                : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f2d6dc]'
            }`}
          >
            Dakuten ({DAKUTEN_CHARS.length})
          </button>
        </div>
      )}

      {/* Exercise Card */}
      <div className="bg-[#fffafb] rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-6">
        {currentStep.type === 'choose' && (
          <>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2b171b]">
              Pilih karakter yang tepat untuk &ldquo;{currentStep.target.romaji}&rdquo;
            </h2>
            <div className="grid grid-cols-2 gap-3.5">
              {currentStep.options?.map((opt) => {
                const isSelected = selectedChar === opt.char
                const isTarget = opt.char === currentStep.target.char
                let cls = 'bg-white hover:bg-[#f9eaed] text-[#2b171b] shadow-sm'
                if (checked) {
                  if (isTarget) cls = 'bg-emerald-600 text-white shadow-md'
                  else if (isSelected) cls = 'bg-[#c83e37] text-white shadow-md'
                } else if (isSelected) {
                  cls = 'bg-[#9e2431] text-white shadow-md'
                }
                return (
                  <button
                    key={opt.char}
                    type="button"
                    disabled={checked}
                    onClick={() => handleCheckChoose(opt.char)}
                    className={`py-8 rounded-2xl font-jp-serif text-5xl font-bold transition cursor-pointer ${cls}`}
                  >
                    {opt.char}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {currentStep.type === 'match' && (
          <>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2b171b]">
              Ketuk pasangan yang cocok
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2.5">
                {leftItems.map((item) => {
                  const matched = matchedChars.includes(item.char)
                  const selected = pairLeft === item.char
                  return (
                    <button
                      key={item.char}
                      type="button"
                      disabled={matched}
                      onClick={() => {
                        setPairLeft(item.char)
                        tryPairMatch(item.char, pairRight)
                      }}
                      className={`w-full py-3.5 rounded-2xl font-jp-serif text-2xl font-bold transition cursor-pointer ${
                        matched
                          ? 'opacity-25 bg-emerald-50'
                          : selected
                            ? 'bg-[#c83e37] text-white'
                            : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                      }`}
                    >
                      {item.char}
                    </button>
                  )
                })}
              </div>
              <div className="space-y-2.5">
                {rightItems.map((item) => {
                  const matched = matchedChars.includes(item.char)
                  const selected = pairRight === item.romaji
                  return (
                    <button
                      key={item.romaji}
                      type="button"
                      disabled={matched}
                      onClick={() => {
                        setPairRight(item.romaji)
                        tryPairMatch(pairLeft, item.romaji)
                      }}
                      className={`w-full py-3.5 rounded-2xl text-lg font-extrabold transition cursor-pointer ${
                        matched
                          ? 'opacity-25 bg-emerald-50'
                          : selected
                            ? 'bg-[#c83e37] text-white'
                            : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431]'
                      }`}
                    >
                      {item.romaji}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {currentStep.type === 'draw' && (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2b171b]">
              Gambarkan huruf &ldquo;{currentStep.target.romaji}&rdquo;
            </h2>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => speakJapanese(currentStep.target.char)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431] text-sm font-extrabold cursor-pointer transition"
              >
                <Volume2 className="w-4 h-4" />
                {currentStep.target.romaji}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStrokes([])
                  setDrawFeedback('')
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#fff9fa] shadow-sm text-xs font-semibold text-[#6f4e56] cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hapus
              </button>
            </div>
            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                width={320}
                height={320}
                onPointerDown={(e) => {
                  setIsDrawing(true)
                  setActivePoints([getPointerPos(e)])
                }}
                onPointerMove={(e) => {
                  if (!isDrawing) return
                  setActivePoints((pts) => [...pts, getPointerPos(e)])
                }}
                onPointerUp={() => {
                  if (!isDrawing) return
                  setIsDrawing(false)
                  if (activePoints.length) {
                    const nextStrokes = [
                      ...strokes,
                      { color: '#2b171b', size: 12, points: activePoints },
                    ]
                    setStrokes(nextStrokes)
                    setActivePoints([])
                    const guideCount =
                      resolveStrokeGuides(currentStep.target.char)?.length ?? 2
                    if (countMeaningfulStrokes(nextStrokes, 320) >= guideCount) {
                      window.setTimeout(() => {
                        handleCheckDraw(nextStrokes, true)
                      }, 1100)
                    }
                  }
                }}
                className="w-full max-w-[420px] sm:max-w-[460px] aspect-square rounded-3xl bg-white shadow-inner touch-none cursor-crosshair"
              />
            </div>
            {drawFeedback && (
              <p
                className={`text-center text-xs font-bold ${
                  isRight ? 'text-[#b83b4a]' : 'text-[#c83e37]'
                }`}
              >
                {drawFeedback}
              </p>
            )}
          </div>
        )}

        {/* Bottom Action */}
        <div className="pt-2">
          {checked ? (
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3.5 rounded-2xl bg-[#9e2431] hover:bg-[#821c27] text-white font-bold transition cursor-pointer"
            >
              Lanjut
            </button>
          ) : currentStep.type === 'draw' ? (
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => handleCheckDraw()}
              className="w-full py-3.5 rounded-2xl bg-[#9e2431] hover:bg-[#821c27] disabled:opacity-40 text-white font-bold transition cursor-pointer"
            >
              Periksa
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default CharacterLessonPage
