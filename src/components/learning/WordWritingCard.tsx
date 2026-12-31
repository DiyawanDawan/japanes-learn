'use client'

import { Check, Eraser, Eye, EyeOff, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getGuideFontSize,
  resolveCharRomaji,
  resolveStrokeGuides,
  resolveWordScriptVariants,
  splitWordForWriting,
  type StrokeData,
  type StrokePoint,
  type WordCellEvaluation,
} from '@/utils/handwriting'
import { speakJapanese } from '@/utils/sound'

export type WordScriptMode = 'kana' | 'kanji'

export interface WordWritingCardProps {
  /** Primary expression (e.g. "あめ", "さくら", "雨", "ありがとう") */
  expression: string
  /** Optional explicit kanji variant (auto-resolved if omitted) */
  kanjiVariant?: string | null
  /** Reading / romaji (e.g. "ame", "あめ (ame)") */
  reading?: string | null
  /** Indonesian meaning (e.g. "Hujan", "Bunga Sakura") */
  meaning?: string | null
  /** Secondary meta line right after meaning (e.g. "Level 1", "Alam") */
  metaLabel?: string | null
  /** Controlled strokes per character cell (optional: if omitted, manages own state) */
  cellStrokes?: StrokeData[][]
  /** Callback when any cell's strokes change */
  onCellStrokesChange?: (next: StrokeData[][]) => void
  /** Callback when active target characters change (e.g. switching かな <-> 漢字) */
  onActiveCharsChange?: (chars: string[], mode: WordScriptMode) => void
  /** External override for showing guides (e.g. global Panduan toggle in header) */
  globalShowGuide?: boolean
  /** Disable drawing (e.g. after answer is checked in TopicPracticeView) */
  disabled?: boolean
  /** Hide target heading & faint guides for Exam / Recall mode */
  examMode?: boolean
  /** Per-cell evaluation feedback after checking */
  cellResults?: WordCellEvaluation[] | null
  /** Whether the whole word has been verified / mastered */
  isMastered?: boolean
  /** Optional verify callback (shows compact Periksa button in toolbar for worksheet mode) */
  onVerifyWord?: (chars: string[], strokes: StrokeData[][]) => void
  /** Optional custom speak handler */
  onSpeak?: (text: string) => void
  /** Optional ink color override (defaults to Awan Crimson #7d061d matching Stitch design) */
  inkColor?: string
}

const LOGICAL_SIZE = 360
const DEFAULT_INK = '#7d061d'
const STROKE_WIDTH = 14

function SoundWaveIcon({ bars = 4, compact = false }: { bars?: 3 | 4; compact?: boolean }) {
  const heights =
    bars === 3
      ? ['h-2', 'h-3.5', 'h-2.5']
      : ['h-2', 'h-4', 'h-2.5', 'h-3.5']
  return (
    <span
      className={`flex items-center justify-center ${compact ? 'gap-[2px] h-3.5' : 'gap-[3px] h-5'}`}
      aria-hidden="true"
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className={`sound-wave-bar ${compact ? 'w-[3px]' : 'w-1'} ${h} rounded-full bg-current`}
        />
      ))}
    </span>
  )
}

function WordIllustration({
  meaning,
}: {
  meaning?: string | null
}) {
  const key = (meaning || '').toLowerCase()

  if (key.includes('hujan') || key.includes('rain')) {
    return (
      <svg width="58" height="50" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <path
          d="M18 32H47C51.4 32 55 28.4 55 24C55 19.9 51.9 16.5 47.9 16.1C46.5 10.9 41.7 7 36 7C29.7 7 24.5 11.7 23.8 17.8C22.8 17.3 21.6 17 20.4 17C15.8 17 12 20.8 12 25.5C12 29.2 14.7 32 18 32Z"
          fill="rgba(0, 94, 90, 0.22)"
          stroke="#004441"
          strokeWidth="2.2"
        />
        <line x1="22" y1="38" x2="19" y2="46" stroke="#004441" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="33" y1="38" x2="30" y2="48" stroke="#004441" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="44" y1="38" x2="41" y2="46" stroke="#004441" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    )
  }

  if (key.includes('sakura') || key.includes('bunga') || key.includes('flower')) {
    return (
      <svg width="52" height="52" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <circle cx="28" cy="16" r="8" fill="#fda8a8" stroke="#7d061d" strokeWidth="1.6" />
        <circle cx="39" cy="24" r="8" fill="#fda8a8" stroke="#7d061d" strokeWidth="1.6" />
        <circle cx="35" cy="36" r="8" fill="#fda8a8" stroke="#7d061d" strokeWidth="1.6" />
        <circle cx="21" cy="36" r="8" fill="#fda8a8" stroke="#7d061d" strokeWidth="1.6" />
        <circle cx="17" cy="24" r="8" fill="#fda8a8" stroke="#7d061d" strokeWidth="1.6" />
        <circle cx="28" cy="28" r="5" fill="#7d061d" />
      </svg>
    )
  }

  if (key.includes('gunung') || key.includes('mountain')) {
    return (
      <svg width="58" height="48" viewBox="0 0 64 52" fill="none" aria-hidden="true">
        <path
          d="M8 44L26 14L38 32L44 23L56 44H8Z"
          fill="rgba(0, 94, 90, 0.2)"
          stroke="#004441"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M21 22L26 14L31 22L26 20L21 22Z" fill="#ffffff" stroke="#004441" strokeWidth="1.4" />
      </svg>
    )
  }

  if (key.includes('air') || key.includes('sungai') || key.includes('laut') || key.includes('water')) {
    return (
      <svg width="52" height="52" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <path
          d="M28 10C28 10 14 25 14 34C14 41.7 20.3 48 28 48C35.7 48 42 41.7 42 34C42 25 28 10 28 10Z"
          fill="rgba(0, 94, 90, 0.2)"
          stroke="#004441"
          strokeWidth="2.2"
        />
        <path d="M22 35C22 38.5 24.5 41 28 41" stroke="#004441" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }

  if (key.includes('matahari') || key.includes('pagi') || key.includes('morning')) {
    return (
      <svg width="52" height="52" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <circle cx="28" cy="28" r="11" fill="#fda8a8" stroke="#7d061d" strokeWidth="2" />
        <path
          d="M28 8V13M28 43V48M8 28H13M43 28H48M14 14L17.5 17.5M38.5 38.5L42 42M42 14L38.5 17.5M17.5 38.5L14 42"
          stroke="#7d061d"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (key.includes('bulan') || key.includes('malam') || key.includes('moon')) {
    return (
      <svg width="50" height="50" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <path
          d="M36 39C26.6 39 19 31.4 19 22C19 17.2 21 12.9 24.2 9.8C16.2 11.4 10 18.5 10 27C10 36.9 18.1 45 28 45C35.8 45 42.4 40 44.9 33C42.3 36.6 39.4 39 36 39Z"
          fill="#fda8a8"
          stroke="#7d061d"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  if (key.includes('kucing') || key.includes('cat')) {
    return (
      <svg width="52" height="50" viewBox="0 0 56 52" fill="none" aria-hidden="true">
        <path
          d="M14 22L16 10L24 17H32L40 10L42 22C45 26 45 36 39 41C35 44 21 44 17 41C11 36 11 26 14 22Z"
          fill="#ffe9e8"
          stroke="#7d061d"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="28" r="2" fill="#251818" />
        <circle cx="34" cy="28" r="2" fill="#251818" />
        <path d="M26 33L28 35L30 33" stroke="#7d061d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  if (key.includes('buku') || key.includes('book')) {
    return (
      <svg width="52" height="48" viewBox="0 0 56 52" fill="none" aria-hidden="true">
        <path
          d="M10 14C16 12 23 13 28 17C33 13 40 12 46 14V40C40 38 33 39 28 43C23 39 16 38 10 40V14Z"
          fill="#ffe9e8"
          stroke="#7d061d"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="28" y1="17" x2="28" y2="43" stroke="#7d061d" strokeWidth="2" />
      </svg>
    )
  }

  // Default warm Dojo Hanko / Torii emblem
  return (
    <svg width="50" height="48" viewBox="0 0 56 52" fill="none" aria-hidden="true">
      <path d="M10 14H46" stroke="#7d061d" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M14 22H42" stroke="#7d061d" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M19 15V43M37 15V43" stroke="#7d061d" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="28" cy="31" r="6" fill="rgba(253, 168, 168, 0.55)" stroke="#004441" strokeWidth="1.6" />
    </svg>
  )
}

interface CharCanvasCellProps {
  char: string
  romajiLabel: string
  strokes: StrokeData[]
  showGuide: boolean
  disabled: boolean
  inkColor: string
  playingKey: string | null
  cellKey: string
  evaluation?: WordCellEvaluation | null
  className?: string
  onSpeakChar: (char: string, key: string) => void
  onStrokeComplete: (stroke: StrokeData) => void
}

function CharCanvasCell({
  char,
  romajiLabel,
  strokes,
  showGuide,
  disabled,
  inkColor,
  playingKey,
  cellKey,
  evaluation,
  className = '',
  onSpeakChar,
  onStrokeComplete,
}: CharCanvasCellProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const activeStrokeRef = useRef<StrokePoint[]>([])

  const guideStrokes = useMemo(() => resolveStrokeGuides(char), [char])

  const redraw = useCallback(
    (strokeList: StrokeData[], livePoints?: StrokePoint[]) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)

      // Faint tracing character guide drawn directly on canvas for 1:1 evaluation alignment
      if (showGuide && char) {
        ctx.save()
        ctx.fillStyle = 'rgba(158, 36, 49, 0.14)'
        ctx.font = `700 ${getGuideFontSize(char)}px "Noto Serif JP", "Noto Sans JP", serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(char, width / 2, height / 2 + 8)
        ctx.restore()

        // Subtle numbered stroke direction guides when available
        if (guideStrokes && guideStrokes.length > 0) {
          guideStrokes.forEach((points, idx) => {
            if (points.length < 2) return
            ctx.save()
            ctx.strokeStyle = 'rgba(200, 62, 55, 0.34)'
            ctx.lineWidth = 2.4
            ctx.setLineDash([6, 6])
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            ctx.beginPath()
            ctx.moveTo((points[0][0] / 100) * width, (points[0][1] / 100) * height)
            for (let p = 1; p < points.length; p += 1) {
              ctx.lineTo((points[p][0] / 100) * width, (points[p][1] / 100) * height)
            }
            ctx.stroke()

            const sx = (points[0][0] / 100) * width
            const sy = (points[0][1] / 100) * height
            ctx.setLineDash([])
            ctx.fillStyle = 'rgba(125, 6, 29, 0.72)'
            ctx.beginPath()
            ctx.arc(sx, sy, 10, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ffffff'
            ctx.font = '700 11px sans-serif'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(String(idx + 1), sx, sy + 0.5)
            ctx.restore()
          })
        }
      }

      const renderStroke = (pts: StrokePoint[], color: string, size: number) => {
        if (pts.length === 0) return
        ctx.save()
        ctx.strokeStyle = color
        ctx.fillStyle = color
        ctx.lineWidth = size
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        if (pts.length === 1) {
          ctx.beginPath()
          ctx.arc(pts[0].x, pts[0].y, size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.moveTo(pts[0].x, pts[0].y)
          for (let i = 1; i < pts.length; i += 1) {
            ctx.lineTo(pts[i].x, pts[i].y)
          }
          ctx.stroke()
        }
        ctx.restore()
      }

      for (const s of strokeList) {
        renderStroke(s.points, s.color, s.size)
      }
      if (livePoints && livePoints.length > 0) {
        renderStroke(livePoints, inkColor, STROKE_WIDTH)
      }
    },
    [char, guideStrokes, inkColor, showGuide],
  )

  useEffect(() => {
    redraw(strokes)
  }, [strokes, redraw])

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = true
    const pt = getCanvasPoint(e)
    activeStrokeRef.current = [pt]
    redraw(strokes, activeStrokeRef.current)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || !drawingRef.current) return
    const pt = getCanvasPoint(e)
    activeStrokeRef.current.push(pt)
    redraw(strokes, activeStrokeRef.current)
  }

  const finishStroke = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const pts = activeStrokeRef.current
    activeStrokeRef.current = []
    if (pts.length > 0) {
      onStrokeComplete({
        color: inkColor,
        size: STROKE_WIDTH,
        points: pts,
      })
    }
  }

  const isPlaying = playingKey === cellKey
  const evalRing = evaluation
    ? evaluation.isCorrect
      ? 'ring-2 ring-inset ring-[#005e5a]/60 bg-[#005e5a]/[0.04]'
      : 'ring-2 ring-inset ring-[#c83e37]/70 bg-[#c83e37]/[0.04]'
    : 'bg-white'

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${evalRing} ${className}`}
    >
      {/* Dashed Crosshair Guide Lines (exact Stitch grid style) */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
        <div className="w-full h-px border-t border-dashed border-[#dfbfbe]/60" />
      </div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
        <div className="h-full w-px border-l border-dashed border-[#dfbfbe]/60" />
      </div>

      {/* Interactive Drawing Canvas */}
      <canvas
        ref={canvasRef}
        width={LOGICAL_SIZE}
        height={LOGICAL_SIZE}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className={`relative z-[1] w-full h-full touch-none select-none ${
          disabled ? 'cursor-default opacity-95' : 'cursor-crosshair'
        }`}
      />

      {/* Top-Left Compact Jade 3-Bar Waveform Speak Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onSpeakChar(char, cellKey)
        }}
        aria-label={`Dengar huruf ${romajiLabel || char}`}
        className={`absolute top-1.5 left-1.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#004441] border-b-2 border-[#251818]/30 text-white shadow-xs hover:bg-[#005e5a] active:translate-y-[1px] transition cursor-pointer ${
          isPlaying ? 'is-playing' : ''
        }`}
      >
        <SoundWaveIcon bars={3} compact />
      </button>

      {/* Top-Right Per-Cell Verification Badge */}
      {evaluation?.isCorrect && (
        <span
          title="Tepat!"
          className="pointer-events-none absolute top-1.5 right-1.5 z-10 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#005e5a] text-white shadow-xs"
        >
          <Check className="h-3 w-3 stroke-[3]" />
        </span>
      )}

      {/* Bottom-Right Romaji Reading Label */}
      {romajiLabel && (
        <span className="pointer-events-none absolute bottom-1 right-1.5 z-10 text-[11px] font-bold text-[#584141] leading-none">
          {romajiLabel}
        </span>
      )}
    </div>
  )
}

export default function WordWritingCard({
  expression,
  kanjiVariant,
  reading,
  meaning,
  metaLabel,
  cellStrokes: controlledStrokes,
  onCellStrokesChange,
  onActiveCharsChange,
  globalShowGuide,
  disabled = false,
  examMode = false,
  cellResults = null,
  isMastered = false,
  onVerifyWord,
  onSpeak,
  inkColor = DEFAULT_INK,
}: WordWritingCardProps) {
  const variants = useMemo(
    () => resolveWordScriptVariants(expression, reading, kanjiVariant),
    [expression, kanjiVariant, reading],
  )

  const [scriptMode, setScriptMode] = useState<WordScriptMode>('kana')
  const [localShowGuide, setLocalShowGuide] = useState(!examMode)
  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const waveTimerRef = useRef<number | null>(null)

  // Reset scriptMode when word changes
  useEffect(() => {
    setScriptMode('kana')
  }, [expression])

  // Sync with global Panduan toggle when provided
  useEffect(() => {
    if (typeof globalShowGuide === 'boolean') {
      setLocalShowGuide(globalShowGuide)
    }
  }, [globalShowGuide])

  useEffect(() => {
    if (examMode) setLocalShowGuide(false)
  }, [examMode])

  const activeText =
    scriptMode === 'kanji' && variants.kanji ? variants.kanji : variants.kana
  const activeChars = useMemo(() => splitWordForWriting(activeText, 8), [activeText])

  // Notify parent whenever activeChars change
  useEffect(() => {
    onActiveCharsChange?.(activeChars, scriptMode)
  }, [activeChars, onActiveCharsChange, scriptMode])

  // Uncontrolled internal strokes + cross-cell undo history stack
  const [internalStrokes, setInternalStrokes] = useState<StrokeData[][]>(() =>
    activeChars.map(() => []),
  )
  const historyStackRef = useRef<number[]>([])

  // Ensure stroke arrays match activeChars length when word or script switches
  useEffect(() => {
    historyStackRef.current = []
    const empty = activeChars.map(() => [])
    setInternalStrokes(empty)
    if (controlledStrokes && controlledStrokes.length !== activeChars.length) {
      onCellStrokesChange?.(empty)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeText])

  const strokesByCell: StrokeData[][] = useMemo(() => {
    const src = controlledStrokes ?? internalStrokes
    return activeChars.map((_, idx) => src[idx] ?? [])
  }, [activeChars, controlledStrokes, internalStrokes])

  const hasAnyStrokes = strokesByCell.some((list) => list.length > 0)

  const commitStrokes = useCallback(
    (next: StrokeData[][]) => {
      if (controlledStrokes === undefined) {
        setInternalStrokes(next)
      }
      onCellStrokesChange?.(next)
    },
    [controlledStrokes, onCellStrokesChange],
  )

  const handleStrokeComplete = (cellIdx: number, stroke: StrokeData) => {
    historyStackRef.current.push(cellIdx)
    const next = strokesByCell.map((list, idx) =>
      idx === cellIdx ? [...list, stroke] : list,
    )
    commitStrokes(next)
  }

  const handleUndo = () => {
    if (disabled || !hasAnyStrokes) return
    let targetIdx = historyStackRef.current.pop()
    while (
      targetIdx !== undefined &&
      (!strokesByCell[targetIdx] || strokesByCell[targetIdx].length === 0)
    ) {
      targetIdx = historyStackRef.current.pop()
    }
    // Fallback: pop from last non-empty cell
    if (targetIdx === undefined) {
      for (let i = strokesByCell.length - 1; i >= 0; i -= 1) {
        if (strokesByCell[i].length > 0) {
          targetIdx = i
          break
        }
      }
    }
    if (targetIdx === undefined) return
    const next = strokesByCell.map((list, idx) =>
      idx === targetIdx ? list.slice(0, -1) : list,
    )
    commitStrokes(next)
  }

  const handleClear = () => {
    if (disabled || !hasAnyStrokes) return
    historyStackRef.current = []
    commitStrokes(activeChars.map(() => []))
  }

  const handleSwitchScript = (mode: WordScriptMode) => {
    if (mode === scriptMode) return
    setScriptMode(mode)
    historyStackRef.current = []
    const nextText = mode === 'kanji' && variants.kanji ? variants.kanji : variants.kana
    const nextChars = splitWordForWriting(nextText, 8)
    const empty = nextChars.map(() => [])
    setInternalStrokes(empty)
    onCellStrokesChange?.(empty)
  }

  const triggerSpeak = (text: string, key: string) => {
    if (waveTimerRef.current) {
      window.clearTimeout(waveTimerRef.current)
      waveTimerRef.current = null
    }
    setPlayingKey(key)
    waveTimerRef.current = window.setTimeout(() => {
      setPlayingKey(null)
    }, 1100)
    if (onSpeak) {
      onSpeak(text)
    } else {
      speakJapanese(text, 0.85)
    }
  }

  useEffect(() => {
    return () => {
      if (waveTimerRef.current) window.clearTimeout(waveTimerRef.current)
    }
  }, [])

  const showGuideEffective = !examMode && localShowGuide
  const charCount = activeChars.length

  // Determine per-cell reading label
  const getCellReading = (ch: string, idx: number): string => {
    if (examMode && !disabled) return ''
    if (scriptMode === 'kanji' && variants.kanji && charCount === 1) {
      return variants.kana
    }
    const rom = resolveCharRomaji(ch)
    if (rom) return rom
    if (idx === 0 && charCount === 1) return variants.romaji || variants.kana
    return ''
  }

  // Decide table grid structure matching the Stitch design:
  // - 1 char: 2-col [Illustration] | [Char 1]
  // - 2 chars (e.g. あめ): 3-col [Illustration] | [Char 1] | [Char 2]
  // - 3 chars (e.g. さくら): 2x2 [Illustration] | [Char 1] / [Char 2] | [Char 3]
  // - 4-5 chars: 3-col grid with [Illustration] in cell 0 + all char cells
  // - 6-8 chars: compact meaning strip on top + 3/4-col char grid so cells stay spacious
  const useTopMeaningStrip = charCount >= 6
  const gridColsClass = useTopMeaningStrip
    ? 'grid-cols-3 sm:grid-cols-4'
    : charCount === 2
      ? 'grid-cols-3'
      : charCount === 1
        ? 'grid-cols-2'
        : charCount === 3
          ? 'grid-cols-2 md:grid-cols-4'
          : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'

  const meaningShort = meaning ? meaning.split(/[•,/]/)[0].trim() : ''

  return (
    <section className="rounded-2xl bg-white border-2 border-[#dfbfbe] border-b-[5px] shadow-xs overflow-hidden flex flex-col">
      {/* Word Header */}
      <div className="px-3.5 pt-3.5 pb-2.5 flex items-start justify-between gap-2.5 border-b border-[#dfbfbe]/45 bg-[#fffafb]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => triggerSpeak(variants.kana || activeText, 'word')}
            aria-label={`Putar suara kata ${variants.romaji || activeText}`}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7d061d] border-b-[3px] border-[#251818]/30 text-white shadow-xs hover:bg-[#9e2431] active:translate-y-[1px] transition cursor-pointer ${
              playingKey === 'word' ? 'is-playing' : ''
            }`}
          >
            <SoundWaveIcon bars={4} />
          </button>

          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <h3 className="font-jp-sans text-base sm:text-lg font-bold text-[#251818] leading-snug">
                {examMode && !disabled
                  ? variants.romaji || 'Dengarkan & Tulis'
                  : activeText}
              </h3>
              {(!examMode || disabled) && variants.romaji && (
                <span className="text-xs font-semibold text-[#7d061d]">
                  {variants.romaji}
                </span>
              )}
              {isMastered && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#005e5a]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#005e5a]">
                  <Check className="h-3 w-3 stroke-[3]" />
                  <span>Tepat</span>
                </span>
              )}
            </div>
            {(meaning || metaLabel) && (
              <span className="text-xs font-medium text-[#584141] truncate">
                {[meaning, metaLabel].filter(Boolean).join(' • ')}
              </span>
            )}
          </div>
        </div>

        {/* Script Mode Toggle: かな | 漢字 (shown whenever Kanji variant exists) */}
        {variants.kanji && !examMode && (
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-[#ffe9e8] border border-[#dfbfbe] border-b-[3px] shrink-0"
            role="group"
            aria-label="Pilih aksara"
          >
            <button
              type="button"
              onClick={() => handleSwitchScript('kana')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                scriptMode === 'kana'
                  ? 'bg-[#7d061d] text-white'
                  : 'text-[#584141] hover:text-[#251818]'
              }`}
            >
              かな
            </button>
            <button
              type="button"
              onClick={() => handleSwitchScript('kanji')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                scriptMode === 'kanji'
                  ? 'bg-[#7d061d] text-white'
                  : 'text-[#584141] hover:text-[#251818]'
              }`}
            >
              漢字
            </button>
          </div>
        )}
      </div>

      {/* Per-Word Compact Action Toolbar */}
      <div className="px-3.5 py-1.5 bg-[#fff0ef]/70 border-b border-[#dfbfbe]/45 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          {!examMode && (
            <button
              type="button"
              onClick={() => setLocalShowGuide((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#dfbfbe] border-b-[3px] text-xs font-semibold active:translate-y-[1px] transition cursor-pointer ${
                showGuideEffective
                  ? 'bg-white text-[#251818] hover:bg-[#ffe9e8]'
                  : 'bg-[#ffe9e8] text-[#7d061d]'
              }`}
            >
              {showGuideEffective ? (
                <Eye className="h-3.5 w-3.5 text-[#004441]" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-[#7d061d]" />
              )}
              <span>Panduan</span>
            </button>
          )}

          <button
            type="button"
            disabled={disabled || !hasAnyStrokes}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#dfbfbe] border-b-[3px] text-xs font-semibold text-[#251818] hover:bg-[#ffe9e8] active:translate-y-[1px] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>Urungkan</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {onVerifyWord && (
            <button
              type="button"
              disabled={disabled || !hasAnyStrokes}
              onClick={() => onVerifyWord(activeChars, strokesByCell)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#005e5a] border border-[#004441] border-b-[3px] text-xs font-bold text-white hover:bg-[#004441] active:translate-y-[1px] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Periksa</span>
            </button>
          )}

          <button
            type="button"
            disabled={disabled || !hasAnyStrokes}
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#dfbfbe] border-b-[3px] text-xs font-semibold text-[#7d061d] hover:bg-[#ffe9e8] active:translate-y-[1px] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Hapus</span>
          </button>
        </div>
      </div>

      {/* Compact Meaning Strip for Long Words (6+ chars) */}
      {useTopMeaningStrip && (
        <div className="px-3.5 py-2 bg-[#fff0ef]/45 border-b border-[#dfbfbe]/60 flex items-center gap-3">
          <div className="shrink-0 scale-75 origin-left -my-2">
            <WordIllustration meaning={meaning} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#251818] truncate">
              {meaning || activeText}
            </p>
            <p className="text-[11px] text-[#584141]">
              Tulis {charCount} huruf berurutan di kotak bawah
            </p>
          </div>
        </div>
      )}

      {/* Table-Based Multi-Character Writing Grid */}
      <div className={`grid ${gridColsClass} bg-[#dfbfbe]/70 gap-[1px]`}>
        {/* Cell 0: Visual Illustration & Meaning Cell (for 1-5 character words) */}
        {!useTopMeaningStrip && (
          <div
            className={`bg-[#fff0ef]/45 p-2 flex flex-col items-center justify-center gap-1 text-center ${
              charCount === 3 ? 'min-h-[124px] sm:min-h-[144px]' : 'aspect-square'
            }`}
          >
            <WordIllustration meaning={meaning} />
            {meaningShort && (
              <span className="text-[11px] sm:text-xs font-bold text-[#584141] line-clamp-2 px-1">
                {meaningShort}
              </span>
            )}
          </div>
        )}

        {/* Character Writing Cells (1 cell per character!) */}
        {activeChars.map((ch, idx) => (
          <CharCanvasCell
            key={`${activeText}-${idx}-${ch}`}
            char={ch}
            romajiLabel={getCellReading(ch, idx)}
            strokes={strokesByCell[idx] ?? []}
            showGuide={showGuideEffective}
            disabled={disabled}
            inkColor={inkColor}
            playingKey={playingKey}
            cellKey={`cell-${idx}`}
            evaluation={cellResults?.[idx] ?? null}
            className={
              charCount === 3
                ? 'min-h-[124px] sm:min-h-[144px] aspect-square'
                : 'aspect-square'
            }
            onSpeakChar={(c, key) => triggerSpeak(c, key)}
            onStrokeComplete={(stroke) => handleStrokeComplete(idx, stroke)}
          />
        ))}
      </div>
    </section>
  )
}
