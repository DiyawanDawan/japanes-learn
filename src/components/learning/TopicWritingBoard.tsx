'use client'

import { Eye, EyeOff, Trash2, Undo2, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getGuideFontSize,
  resolveStrokeGuides,
  type StrokeData,
  type StrokePoint,
} from '@/utils/handwriting'

interface TopicWritingBoardProps {
  targetText: string
  reading?: string | null
  meaning?: string | null
  strokes: StrokeData[]
  disabled?: boolean
  onStrokesChange: (next: StrokeData[]) => void
  onSpeak?: () => void
}

const CANVAS_SIZE = 360
const STROKE_COLOR = '#2b171b'
const STROKE_WIDTH = 14

export default function TopicWritingBoard({
  targetText,
  reading,
  meaning,
  strokes,
  disabled = false,
  onStrokesChange,
  onSpeak,
}: TopicWritingBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const activeStrokeRef = useRef<StrokePoint[]>([])
  const [showGuide, setShowGuide] = useState(true)

  const guideStrokes = useMemo(() => resolveStrokeGuides(targetText), [targetText])

  const redraw = useCallback(
    (strokeList: StrokeData[], livePoints?: StrokePoint[]) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)

      // Washi paper background
      ctx.fillStyle = '#fffafb'
      ctx.fillRect(0, 0, width, height)

      // Writing crosshair & alignment frame
      ctx.save()
      ctx.strokeStyle = 'rgba(125, 6, 29, 0.16)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([6, 6])
      ctx.beginPath()
      ctx.moveTo(width / 2, 14)
      ctx.lineTo(width / 2, height - 14)
      ctx.moveTo(14, height / 2)
      ctx.lineTo(width - 14, height / 2)
      ctx.stroke()

      ctx.strokeStyle = 'rgba(125, 6, 29, 0.08)'
      ctx.lineWidth = 1
      ctx.setLineDash([])
      ctx.strokeRect(22, 22, width - 44, height - 44)
      ctx.restore()

      // Faint tracing character guide
      if (showGuide) {
        ctx.save()
        ctx.fillStyle = 'rgba(125, 6, 29, 0.12)'
        ctx.font = `700 ${getGuideFontSize(targetText)}px "Noto Serif JP", serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(targetText, width / 2, height / 2 + 8)
        ctx.restore()

        // Numbered stroke direction guides when available
        if (guideStrokes && guideStrokes.length > 0) {
          guideStrokes.forEach((points, idx) => {
            if (points.length < 2) return
            ctx.save()
            ctx.strokeStyle = 'rgba(200, 62, 55, 0.55)'
            ctx.lineWidth = 2.2
            ctx.setLineDash([5, 5])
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
            ctx.fillStyle = '#7d061d'
            ctx.beginPath()
            ctx.arc(sx, sy, 9, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ffffff'
            ctx.font = '700 10px sans-serif'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(String(idx + 1), sx, sy + 0.5)
            ctx.restore()
          })
        }
      }

      // Draw saved strokes + active stroke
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
        renderStroke(livePoints, STROKE_COLOR, STROKE_WIDTH)
      }
    },
    [guideStrokes, showGuide, targetText],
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
      onStrokesChange([
        ...strokes,
        { color: STROKE_COLOR, size: STROKE_WIDTH, points: pts },
      ])
    }
  }

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="text-center space-y-1">
        <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
          Tulis bentuk yang tepat di kanvas
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {reading && (
            <span className="rounded-full bg-[#f9eaed] px-3 py-0.5 text-xs font-extrabold text-[#7d061d]">
              {reading}
            </span>
          )}
          {meaning && (
            <span className="text-xs sm:text-sm font-semibold text-[#584141]">
              {meaning}
            </span>
          )}
        </div>
      </div>

      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[320px]">
        {onSpeak && (
          <button
            type="button"
            onClick={onSpeak}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f9eaed] px-3 py-1.5 text-xs font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer transition"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Dengar</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#faf3f4] px-3 py-1.5 text-xs font-bold text-[#584141] hover:bg-[#f0dce0] cursor-pointer transition"
        >
          {showGuide ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span>{showGuide ? 'Sembunyi Panduan' : 'Panduan'}</span>
        </button>
        <button
          type="button"
          disabled={disabled || strokes.length === 0}
          onClick={() => onStrokesChange(strokes.slice(0, -1))}
          title="Urungkan goresan terakhir"
          className="inline-flex items-center gap-1 rounded-full bg-[#faf3f4] px-3 py-1.5 text-xs font-bold text-[#584141] hover:bg-[#f0dce0] disabled:opacity-40 cursor-pointer transition"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled || strokes.length === 0}
          onClick={() => onStrokesChange([])}
          className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer transition"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Hapus</span>
        </button>
      </div>

      {/* Drawing Canvas */}
      <div className="relative w-full max-w-[320px] aspect-square rounded-3xl overflow-hidden border-2 border-[#e2c8ce] shadow-inner bg-[#fffafb]">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`w-full h-full touch-none select-none ${
            disabled ? 'cursor-default opacity-90' : 'cursor-crosshair'
          }`}
        />
      </div>
    </div>
  )
}
