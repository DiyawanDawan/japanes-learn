import {
  ArrowLeft,
  Check,
  Download,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  Trash2,
  Undo2,
  Volume2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HIRAGANA_CHARS, HIRAGANA_WORDS, romajiToHiragana } from '../data/hiraganaData'
import { HIRAGANA_STROKES } from '../data/hiraganaStrokes'
import { playCorrectSound, playWrongSound, speakJapanese } from '../utils/sound'

const INK_COLORS = [
  { name: 'Sumi (Hitam)', value: '#2b171b' },
  { name: 'Aizome (Indigo)', value: '#9e2431' },
  { name: 'Torii (Merah)', value: '#c83e37' },
]

const BRUSH_SIZES = [
  { label: 'Tipis', value: 6 },
  { label: 'Sedang', value: 12 },
  { label: 'Tebal', value: 18 },
]

const WRITTEN_STORAGE_KEY = 'hiragana_dojo_written_v1'

function loadWrittenChars() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(WRITTEN_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveWrittenChars(chars) {
  try {
    window.localStorage.setItem(WRITTEN_STORAGE_KEY, JSON.stringify(chars))
  } catch {
    // Ignore storage errors
  }
}

function getGuideFontSize(text) {
  const len = Array.from(text).length
  if (len <= 1) return 220
  if (len === 2) return 150
  if (len === 3) return 110
  return 82
}

/**
 * Evaluates user strokes against the rendered target Hiragana character/word
 * by comparing coverage and off-target ink ratio on an offscreen grid.
 */
function evaluateHandwriting(char, strokes) {
  const totalPoints = strokes.reduce((sum, s) => sum + s.points.length, 0)
  if (strokes.length === 0 || totalPoints < 6) {
    return {
      isCorrect: false,
      reason: 'Goresan masih terlalu sedikit. Tulis hurufnya terlebih dahulu.',
    }
  }

  const size = 120
  const scale = size / 360
  const fontSize = getGuideFontSize(char) * scale

  const targetCanvas = document.createElement('canvas')
  targetCanvas.width = size
  targetCanvas.height = size
  const tCtx = targetCanvas.getContext('2d')

  // Render exact target character
  tCtx.fillStyle = '#000000'
  tCtx.font = `700 ${fontSize}px "Noto Serif JP", serif`
  tCtx.textAlign = 'center'
  tCtx.textBaseline = 'middle'
  tCtx.fillText(char, size / 2, size / 2 + 8 * scale)
  const exactData = tCtx.getImageData(0, 0, size, size).data

  // Render dilated tolerance zone around target character
  const zoneCanvas = document.createElement('canvas')
  zoneCanvas.width = size
  zoneCanvas.height = size
  const zCtx = zoneCanvas.getContext('2d')
  zCtx.strokeStyle = '#000000'
  zCtx.fillStyle = '#000000'
  zCtx.lineWidth = 14
  zCtx.lineJoin = 'round'
  zCtx.font = `700 ${fontSize}px "Noto Serif JP", serif`
  zCtx.textAlign = 'center'
  zCtx.textBaseline = 'middle'
  zCtx.strokeText(char, size / 2, size / 2 + 8 * scale)
  zCtx.fillText(char, size / 2, size / 2 + 8 * scale)
  const zoneData = zCtx.getImageData(0, 0, size, size).data

  // Render user strokes
  const userCanvas = document.createElement('canvas')
  userCanvas.width = size
  userCanvas.height = size
  const uCtx = userCanvas.getContext('2d')
  uCtx.strokeStyle = '#000000'
  uCtx.fillStyle = '#000000'
  uCtx.lineCap = 'round'
  uCtx.lineJoin = 'round'

  strokes.forEach((stroke) => {
    if (stroke.points.length === 0) return
    const scaledSize = Math.max(7, stroke.size * scale * 1.5)
    uCtx.lineWidth = scaledSize
    if (stroke.points.length === 1) {
      uCtx.beginPath()
      uCtx.arc(stroke.points[0].x * scale, stroke.points[0].y * scale, scaledSize / 2, 0, Math.PI * 2)
      uCtx.fill()
    } else {
      uCtx.beginPath()
      uCtx.moveTo(stroke.points[0].x * scale, stroke.points[0].y * scale)
      for (let i = 1; i < stroke.points.length; i += 1) {
        uCtx.lineTo(stroke.points[i].x * scale, stroke.points[i].y * scale)
      }
      uCtx.stroke()
    }
  })
  const userData = uCtx.getImageData(0, 0, size, size).data

  let exactPixels = 0
  let coveredExactPixels = 0
  let userPixels = 0
  let userInZonePixels = 0

  for (let i = 3; i < exactData.length; i += 4) {
    const isExact = exactData[i] > 60
    const isZone = zoneData[i] > 60
    const isUser = userData[i] > 60

    if (isExact) {
      exactPixels += 1
      if (isUser) coveredExactPixels += 1
    }
    if (isUser) {
      userPixels += 1
      if (isZone) userInZonePixels += 1
    }
  }

  const coverage = exactPixels > 0 ? coveredExactPixels / exactPixels : 0
  const precision = userPixels > 0 ? userInZonePixels / userPixels : 0

  if (exactPixels > 0 && userPixels > exactPixels * 2.4) {
    return {
      isCorrect: false,
      reason: 'Terlalu banyak coretan. Hapus dan tulis ulang sesuai bentuk huruf.',
    }
  }

  if (precision < 0.55) {
    return {
      isCorrect: false,
      reason: 'Banyak goresan keluar dari bentuk huruf. Coba ikuti garis panduan.',
    }
  }

  if (coverage < 0.48) {
    return {
      isCorrect: false,
      reason: 'Bentuk huruf belum lengkap. Lengkapi semua goresan huruf.',
    }
  }

  return {
    isCorrect: true,
    reason: 'Tulisanmu sudah sesuai dengan bentuk huruf Hiragana!',
  }
}

function WritingCanvas({ initialChar = null, onBackHome }) {
  const canvasRef = useRef(null)
  const isDrawingRef = useRef(false)
  const currentStrokeRef = useRef([])
  const autoCheckTimerRef = useRef(null)
  const autoAdvanceTimerRef = useRef(null)

  const [selectedIndex, setSelectedIndex] = useState(() => {
    if (!initialChar) return 0
    const idx = HIRAGANA_CHARS.findIndex((item) => item.char === initialChar)
    return idx !== -1 ? idx : 0
  })
  const [customTarget, setCustomTarget] = useState(null)
  const [customInput, setCustomInput] = useState('')
  const [strokes, setStrokes] = useState([])
  const [inkColor, setInkColor] = useState(INK_COLORS[0].value)
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].value)
  const [showGuide, setShowGuide] = useState(true)
  const [showDirection, setShowDirection] = useState(true)
  const [rememberMode, setRememberMode] = useState(false)
  const [autoAdvance, setAutoAdvance] = useState(true)
  const [animatingStep, setAnimatingStep] = useState(null)
  const [showHint, setShowHint] = useState(false)
  const [checkResult, setCheckResult] = useState(null)
  const [celebrationOverlay, setCelebrationOverlay] = useState(null)
  const [masteredChars, setMasteredChars] = useState(() => loadWrittenChars())

  const currentChar = customTarget ?? HIRAGANA_CHARS[selectedIndex]

  const sampleWord = useMemo(
    () => HIRAGANA_WORDS.find((w) => w.chars.includes(currentChar.char)),
    [currentChar.char],
  )

  const redrawCanvas = useCallback(
    (strokeList) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      const { width, height } = canvas

      ctx.clearRect(0, 0, width, height)

      // Washi paper base
      ctx.fillStyle = '#fffafb'
      ctx.fillRect(0, 0, width, height)

      // Japanese writing grid lines (vertical/horizontal crosshair + inner alignment frame)
      ctx.save()
      ctx.strokeStyle = rememberMode ? 'rgba(158, 36, 49, 0.24)' : 'rgba(158, 36, 49, 0.16)'
      ctx.lineWidth = rememberMode ? 2 : 1.5
      ctx.setLineDash([6, 6])

      ctx.beginPath()
      ctx.moveTo(width / 2, 14)
      ctx.lineTo(width / 2, height - 14)
      ctx.moveTo(14, height / 2)
      ctx.lineTo(width - 14, height / 2)
      ctx.stroke()

      // Subtle inner square guide lines to help align strokes on the grid
      ctx.strokeStyle = rememberMode ? 'rgba(158, 36, 49, 0.14)' : 'rgba(158, 36, 49, 0.08)'
      ctx.lineWidth = 1
      ctx.strokeRect(24, 24, width - 48, height - 48)
      ctx.restore()

      // Faint Hiragana tracing guide (hidden in Remember mode)
      if (!rememberMode && showGuide) {
        ctx.save()
        ctx.fillStyle = 'rgba(158, 36, 49, 0.1)'
        ctx.font = `700 ${getGuideFontSize(currentChar.char)}px "Noto Serif JP", serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(currentChar.char, width / 2, height / 2 + 8)
        ctx.restore()
      }

      // Numbered stroke direction arrows (hidden in Remember mode)
      const guideStrokes = HIRAGANA_STROKES[currentChar.char] || []
      if (!rememberMode && showDirection && guideStrokes.length > 0) {
        guideStrokes.forEach((points, idx) => {
          if (points.length < 2) return
          const isHighlighted = animatingStep === idx
          const strokeAlpha = animatingStep === null || isHighlighted ? 0.72 : 0.2

          ctx.save()
          ctx.strokeStyle = isHighlighted
            ? 'rgba(200, 62, 55, 0.95)'
            : `rgba(200, 62, 55, ${strokeAlpha})`
          ctx.lineWidth = isHighlighted ? 4 : 2.2
          ctx.setLineDash(isHighlighted ? [] : [5, 5])
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'

          ctx.beginPath()
          ctx.moveTo((points[0][0] / 100) * width, (points[0][1] / 100) * height)
          for (let p = 1; p < points.length; p += 1) {
            ctx.lineTo((points[p][0] / 100) * width, (points[p][1] / 100) * height)
          }
          ctx.stroke()

          // Arrowhead at the end of the stroke
          const prevPt = points[points.length - 2]
          const lastPt = points[points.length - 1]
          const x1 = (prevPt[0] / 100) * width
          const y1 = (prevPt[1] / 100) * height
          const x2 = (lastPt[0] / 100) * width
          const y2 = (lastPt[1] / 100) * height
          const angle = Math.atan2(y2 - y1, x2 - x1)
          const arrowLen = isHighlighted ? 12 : 9

          ctx.setLineDash([])
          ctx.fillStyle = isHighlighted
            ? 'rgba(200, 62, 55, 0.95)'
            : `rgba(200, 62, 55, ${strokeAlpha})`
          ctx.beginPath()
          ctx.moveTo(x2, y2)
          ctx.lineTo(
            x2 - arrowLen * Math.cos(angle - Math.PI / 6),
            y2 - arrowLen * Math.sin(angle - Math.PI / 6),
          )
          ctx.lineTo(
            x2 - arrowLen * Math.cos(angle + Math.PI / 6),
            y2 - arrowLen * Math.sin(angle + Math.PI / 6),
          )
          ctx.closePath()
          ctx.fill()

          // Numbered starting circle
          const sx = (points[0][0] / 100) * width
          const sy = (points[0][1] / 100) * height
          ctx.beginPath()
          ctx.arc(sx, sy, 10, 0, Math.PI * 2)
          ctx.fillStyle = isHighlighted ? '#c83e37' : '#9e2431'
          ctx.fill()

          ctx.fillStyle = '#ffffff'
          ctx.font = '700 11px "Plus Jakarta Sans", sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(String(idx + 1), sx, sy + 0.5)
          ctx.restore()
        })
      }

      // Draw all saved strokes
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
    [animatingStep, currentChar.char, rememberMode, showDirection, showGuide],
  )

  useEffect(() => {
    redrawCanvas(strokes)
  }, [redrawCanvas, strokes])

  useEffect(() => {
    return () => {
      if (autoCheckTimerRef.current) {
        window.clearTimeout(autoCheckTimerRef.current)
      }
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current)
      }
    }
  }, [])

  const getPointerPos = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const handlePointerDown = (e) => {
    e.preventDefault()
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current)
      autoCheckTimerRef.current = null
    }
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)

    setCheckResult(null)
    const point = getPointerPos(e)
    isDrawingRef.current = true
    currentStrokeRef.current = [point]

    const liveStroke = {
      color: inkColor,
      size: brushSize,
      points: currentStrokeRef.current,
    }
    redrawCanvas([...strokes, liveStroke])
  }

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current) return
    const point = getPointerPos(e)
    currentStrokeRef.current.push(point)

    const liveStroke = {
      color: inkColor,
      size: brushSize,
      points: currentStrokeRef.current,
    }
    redrawCanvas([...strokes, liveStroke])
  }

  const finishStroke = () => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false
    if (currentStrokeRef.current.length > 0) {
      const completed = {
        color: inkColor,
        size: brushSize,
        points: [...currentStrokeRef.current],
      }
      const nextStrokes = [...strokes, completed]
      setStrokes(nextStrokes)

      // Wait 1.5s after user stops writing before auto-checking, so multi-stroke characters aren't interrupted
      autoCheckTimerRef.current = window.setTimeout(() => {
        const delayedResult = evaluateHandwriting(currentChar.char, nextStrokes)
        triggerResultFeedback(delayedResult)
      }, 1500)
    }
    currentStrokeRef.current = []
  }

  const triggerResultFeedback = (result) => {
    setCheckResult(result)

    if (result.isCorrect) {
      playCorrectSound()
      window.setTimeout(() => {
        speakJapanese(currentChar.char)
      }, 180)
      const overlayKey = Date.now()
      setCelebrationOverlay({
        char: currentChar.char,
        romaji: currentChar.romaji.toUpperCase(),
        key: overlayKey,
      })

      if (!masteredChars.includes(currentChar.char)) {
        const updated = [...masteredChars, currentChar.char]
        setMasteredChars(updated)
        saveWrittenChars(updated)
      }

      // Automatically move to the next Hiragana character when correct
      if (autoAdvance) {
        if (autoAdvanceTimerRef.current) {
          window.clearTimeout(autoAdvanceTimerRef.current)
        }
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          setCelebrationOverlay(null)
          setCustomTarget(null)
          setSelectedIndex((prev) => (prev + 1) % HIRAGANA_CHARS.length)
          setStrokes([])
          setCheckResult(null)
          setAnimatingStep(null)
        }, 1400)
      } else {
        window.setTimeout(() => {
          setCelebrationOverlay((prev) => (prev?.key === overlayKey ? null : prev))
        }, 2600)
      }
    } else {
      playWrongSound()
    }
  }

  const handleUndo = () => {
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current)
      autoCheckTimerRef.current = null
    }
    setCheckResult(null)
    setStrokes((prev) => prev.slice(0, -1))
  }

  const handleClear = () => {
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current)
      autoCheckTimerRef.current = null
    }
    setCheckResult(null)
    setStrokes([])
  }

  const handleSelectChar = (index) => {
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current)
      autoCheckTimerRef.current = null
    }
    if (autoAdvanceTimerRef.current) {
      window.clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
    setCustomTarget(null)
    setSelectedIndex(index)
    setStrokes([])
    setCheckResult(null)
    setAnimatingStep(null)
  }

  const handleApplyCustomInput = (e) => {
    e.preventDefault()
    const raw = customInput.trim()
    if (!raw) return
    const converted = romajiToHiragana(raw)
    const matchedIdx = HIRAGANA_CHARS.findIndex((item) => item.char === converted)
    if (matchedIdx !== -1) {
      handleSelectChar(matchedIdx)
      setCustomInput('')
      return
    }
    setCustomTarget({
      char: converted,
      romaji: raw.toLowerCase(),
      group: 'Kustom',
    })
    setStrokes([])
    setCheckResult(null)
    setAnimatingStep(null)
    setCustomInput('')
  }

  const handlePlayDirection = () => {
    const guideStrokes = HIRAGANA_STROKES[currentChar.char] || []
    if (guideStrokes.length === 0) return
    setShowDirection(true)
    setAnimatingStep(0)

    guideStrokes.forEach((_, idx) => {
      if (idx === 0) return
      window.setTimeout(() => {
        setAnimatingStep(idx)
      }, idx * 750)
    })

    window.setTimeout(() => {
      setAnimatingStep(null)
    }, guideStrokes.length * 750 + 400)
  }

  const handleRandomChar = () => {
    const randomIdx = Math.floor(Math.random() * HIRAGANA_CHARS.length)
    handleSelectChar(randomIdx)
  }

  const handleCheckWriting = () => {
    if (autoCheckTimerRef.current) {
      window.clearTimeout(autoCheckTimerRef.current)
      autoCheckTimerRef.current = null
    }
    const result = evaluateHandwriting(currentChar.char, strokes)
    triggerResultFeedback(result)
  }

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `hiragana-${currentChar.romaji}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs sm:text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
          <span className="hidden sm:inline">ke Dojo</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRememberMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              rememberMode
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'bg-[#fffafb] text-[#9e2431] shadow-sm hover:bg-[#f5e2e6]'
            }`}
          >
            <span>{rememberMode ? 'Mode: Mengingat' : 'Mode: Belajar'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHint((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              showHint
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'bg-[#fffafb] text-[#9e2431] shadow-sm hover:bg-[#f5e2e6]'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            <span>{showHint ? 'Tutup' : 'Petunjuk'}</span>
          </button>

          <button
            type="button"
            onClick={handleRandomChar}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-xs sm:text-sm font-semibold text-white shadow-sm transition cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>Acak</span>
            <span className="hidden sm:inline">Huruf</span>
          </button>
        </div>
      </div>

      {/* Petunjuk / Hint Panel */}
      {showHint && (
        <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(158,36,49,0.16)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
              ヒント • Petunjuk Menulis
            </span>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#f9eaed] text-[#9e2431]">
              Kelompok: {currentChar.group}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#6f4e56]">
            <div className="bg-[#f9eaed] rounded-2xl p-4 space-y-1.5">
              <p className="font-bold text-[#2b171b]">Cara Menulis &amp; Aturan Dasar</p>
              <ul className="space-y-1 text-xs leading-relaxed">
                <li>1. Tulis goresan dari <strong>atas ke bawah</strong> dan <strong>kiri ke kanan</strong>.</li>
                <li>2. Manfaatkan garis silang tengah untuk menjaga proporsi huruf.</li>
                <li>3. Setelah selesai menulis, klik <strong>Periksa Tulisan</strong> untuk mendapat tanda centang (✓).</li>
              </ul>
            </div>
            <div className="bg-[#f9eaed] rounded-2xl p-4 space-y-1.5">
              <p className="font-bold text-[#2b171b]">
                Contoh Huruf <span className="font-jp-serif text-[#c83e37]">{currentChar.char}</span> ({currentChar.romaji})
              </p>
              {sampleWord ? (
                <p className="text-xs leading-relaxed">
                  Dipakai dalam kata{' '}
                  <strong className="font-jp-serif text-base text-[#9e2431]">{sampleWord.word}</strong>{' '}
                  ({sampleWord.romaji}) yang berarti <strong>{sampleWord.meaningId}</strong>.
                </p>
              ) : (
                <p className="text-xs leading-relaxed">
                  Dibaca <strong>&ldquo;{currentChar.romaji}&rdquo;</strong>. Ikuti bayangan huruf di kanvas agar bentuk lengkungannya rapi.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Canvas Area */}
        <div className="lg:col-span-7 bg-[#fffafb] rounded-3xl p-4 sm:p-6 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
                書き方道場 • Latihan Menulis
              </p>
              <h2 className="text-xl font-bold text-[#2b171b] flex items-center gap-2">
                <span>
                  {rememberMode && !checkResult?.isCorrect ? (
                    <>
                      Ingat &amp; Tulis:{' '}
                      <span className="text-[#c83e37] font-extrabold uppercase">
                        {currentChar.romaji}
                      </span>
                    </>
                  ) : (
                    <>
                      Huruf:{' '}
                      <span className="font-jp-serif text-2xl text-[#9e2431]">
                        {currentChar.char}
                      </span>{' '}
                      <span className="text-sm font-medium text-[#6f4e56]">
                        ({currentChar.romaji})
                      </span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  title="Dengar pelafalan"
                  onClick={() => speakJapanese(currentChar.char)}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#b83b4a]/15 hover:bg-[#b83b4a]/25 text-[#b83b4a] transition cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                {masteredChars.includes(currentChar.char) && (
                  <span
                    title="Sudah berhasil ditulis"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#b83b4a] text-white"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoAdvance((prev) => !prev)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  autoAdvance
                    ? 'bg-[#b83b4a] text-white'
                    : 'bg-[#f2d6dc] text-[#6f4e56]'
                }`}
              >
                {autoAdvance ? 'Auto-Lanjut: Aktif' : 'Auto-Lanjut: Mati'}
              </button>
              {!rememberMode && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowDirection((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      showDirection
                        ? 'bg-[#c83e37] text-white'
                        : 'bg-[#f2d6dc] text-[#6f4e56]'
                    }`}
                  >
                    {showDirection ? 'Arah: Aktif' : 'Arah: Mati'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGuide((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      showGuide
                        ? 'bg-[#9e2431] text-white'
                        : 'bg-[#f2d6dc] text-[#6f4e56]'
                    }`}
                  >
                    {showGuide ? 'Bayangan: Aktif' : 'Bayangan: Mati'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="relative flex justify-center">
            <canvas
              ref={canvasRef}
              width={360}
              height={360}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className="w-full max-w-[360px] aspect-square rounded-3xl shadow-[inset_0_2px_12px_rgba(43,23,27,0.08)] touch-none cursor-crosshair"
            />

            {/* Animated Pop-Shrink-Fade Character & Romaji on Correct Writing */}
            {celebrationOverlay && (
              <div
                key={celebrationOverlay.key}
                className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none animate-pop-shrink-fade"
              >
                <span className="font-jp-serif text-8xl sm:text-9xl font-black text-[#b83b4a] drop-shadow-lg leading-none">
                  {celebrationOverlay.char}
                </span>
                <span className="mt-2 px-6 py-1.5 rounded-full bg-[#b83b4a] text-white text-2xl sm:text-3xl font-extrabold tracking-widest shadow-lg">
                  {celebrationOverlay.romaji}
                </span>
              </div>
            )}

            {/* Floating Checkmark Badge on Canvas when Verified Correct */}
            {checkResult?.isCorrect && (
              <div className="absolute top-3 right-3 sm:right-8 w-12 h-12 rounded-full bg-[#b83b4a] text-white flex items-center justify-center shadow-lg pointer-events-none">
                <Check className="w-7 h-7" />
              </div>
            )}
          </div>

          {/* Check Result Feedback */}
          {checkResult && (
            <div
              className={`rounded-2xl px-4 py-3 flex items-center justify-center gap-2.5 text-sm font-semibold ${
                checkResult.isCorrect
                  ? 'bg-[#b83b4a]/15 text-[#b83b4a]'
                  : 'bg-[#c83e37]/15 text-[#c83e37]'
              }`}
            >
              {checkResult.isCorrect ? (
                <Check className="w-5 h-5 shrink-0" />
              ) : (
                <X className="w-5 h-5 shrink-0" />
              )}
              <span>
                {checkResult.isCorrect ? 'Benar! (正解) — ' : 'Belum Tepat (不正解) — '}
                {checkResult.reason}
              </span>
            </div>
          )}

          {/* Brush & Ink Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#f9eaed] rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#6f4e56]">Tinta:</span>
              {INK_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.name}
                  onClick={() => setInkColor(c.value)}
                  className={`w-7 h-7 rounded-full transition cursor-pointer ${
                    inkColor === c.value ? 'ring-2 ring-offset-2 ring-[#9e2431] scale-110' : ''
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#6f4e56] mr-1">Kuas:</span>
              {BRUSH_SIZES.map((b) => (
                <button
                  key={b.value}
                  type="button"
                  onClick={() => setBrushSize(b.value)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    brushSize === b.value
                      ? 'bg-[#9e2431] text-white'
                      : 'bg-[#fffafb] text-[#6f4e56] hover:bg-[#f2d6dc]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Canvas Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={handleCheckWriting}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] disabled:opacity-50 text-sm font-semibold text-white shadow-sm transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Periksa</span>
            </button>
            <button
              type="button"
              onClick={handlePlayDirection}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-sm font-semibold text-white transition cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Arah</span>
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] disabled:opacity-50 text-sm font-semibold text-[#2b171b] transition cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={handleClear}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#c83e37]/15 hover:bg-[#c83e37]/25 disabled:opacity-50 text-sm font-semibold text-[#c83e37] transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-sm font-semibold text-white transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>PNG</span>
            </button>
          </div>
        </div>

        {/* Hiragana Character Picker & Custom Input */}
        <div className="lg:col-span-5 bg-[#fffafb] rounded-3xl p-6 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-5">
          {/* Custom Input Form */}
          <form onSubmit={handleApplyCustomInput} className="bg-[#f9eaed] rounded-2xl p-4 space-y-2.5">
            <label htmlFor="custom-hiragana-input" className="block text-xs font-bold text-[#9e2431]">
              Masukkan Tulisan Sendiri (mis: su, sa, si, neko)
            </label>
            <div className="flex gap-2">
              <input
                id="custom-hiragana-input"
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="Ketik romaji / hiragana..."
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#fffafb] text-sm text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
              />
              <button
                type="submit"
                disabled={!customInput.trim()}
                className="px-4 py-2 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] disabled:opacity-50 text-xs font-semibold text-white transition cursor-pointer shrink-0"
              >
                Pakai
              </button>
            </div>
            {customInput.trim() && (
              <p className="text-xs text-[#6f4e56]">
                Pratinjau:{' '}
                <strong className="font-jp-serif text-base text-[#9e2431]">
                  {romajiToHiragana(customInput.trim())}
                </strong>
              </p>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#2b171b]">Pilih Huruf Hiragana</h3>
              <p className="text-xs text-[#6f4e56]">
                Huruf bertanda centang sudah berhasil kamu tulis.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-xs font-bold">
                <span>{masteredChars.length}/{HIRAGANA_CHARS.length}</span>
                <Check className="w-3.5 h-3.5" />
              </span>
              {masteredChars.length > 0 && (
                <button
                  type="button"
                  title="Reset progres menulis saja"
                  onClick={() => {
                    setMasteredChars([])
                    saveWrittenChars([])
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c83e37]/15 hover:bg-[#c83e37]/25 text-[#c83e37] text-xs font-semibold transition cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {HIRAGANA_CHARS.map((item, idx) => {
              const isSelected = !customTarget && idx === selectedIndex
              const isMastered = masteredChars.includes(item.char)
              return (
                <button
                  key={item.char}
                  type="button"
                  onClick={() => handleSelectChar(idx)}
                  className={`relative py-2.5 rounded-xl flex flex-col items-center justify-center transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#c83e37] text-white shadow-md'
                      : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                  }`}
                >
                  {isMastered && (
                    <span
                      className={`absolute top-1 right-1.5 ${
                        isSelected ? 'text-white' : 'text-[#b83b4a]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                  <span className="font-jp-serif text-xl font-bold leading-none">
                    {item.char}
                  </span>
                  <span
                    className={`text-[10px] mt-1 font-medium ${
                      isSelected ? 'text-white/90' : 'text-[#6f4e56]'
                    }`}
                  >
                    {item.romaji}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default WritingCanvas
