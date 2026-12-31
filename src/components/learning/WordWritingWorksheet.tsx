'use client'

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trophy,
  X,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  HIRAGANA_WORDS,
  romajiToHiragana,
} from '@/data/hiraganaData'
import {
  evaluateWordHandwriting,
  resolveWordScriptVariants,
  splitWordForWriting,
  type StrokeData,
  type WordCellEvaluation,
} from '@/utils/handwriting'
import { playCorrectSound, playWrongSound, speakJapanese } from '@/utils/sound'
import WordWritingCard from './WordWritingCard'

interface WordPracticeEntry {
  id: string
  expression: string
  kanjiVariant?: string | null
  reading: string
  meaning: string
  metaLabel: string
  category: string
}

const MASTERED_WORDS_KEY = 'hiragana_dojo_written_words_v1'
const WORDS_PER_PAGE = 2

function loadMasteredWords(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(MASTERED_WORDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveMasteredWords(words: string[]) {
  try {
    window.localStorage.setItem(MASTERED_WORDS_KEY, JSON.stringify(words))
  } catch {
    // Ignore storage errors
  }
}

interface WordWritingWorksheetProps {
  onBackHome: () => void
  onSwitchToCharMode?: () => void
}

export default function WordWritingWorksheet({
  onBackHome,
  onSwitchToCharMode,
}: WordWritingWorksheetProps) {
  const [globalShowGuide, setGlobalShowGuide] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState('Semua')
  const [pageIndex, setPageIndex] = useState(0)
  const [customInput, setCustomInput] = useState('')
  const [customMeaning, setCustomMeaning] = useState('')
  const [customWords, setCustomWords] = useState<WordPracticeEntry[]>([])
  const [masteredWords, setMasteredWords] = useState<string[]>(() => loadMasteredWords())

  // Per-word evaluation feedback map
  const [feedbackByWord, setFeedbackByWord] = useState<
    Record<string, { isCorrect: boolean; reason: string; cellResults: WordCellEvaluation[] }>
  >({})

  // Interactive Ujian Kata (Exam Mode)
  const [examActive, setExamActive] = useState(false)
  const [examWords, setExamWords] = useState<WordPracticeEntry[]>([])
  const [examIndex, setExamIndex] = useState(0)
  const [examStrokes, setExamStrokes] = useState<StrokeData[][]>([])
  const [examActiveChars, setExamActiveChars] = useState<string[]>([])
  const [examChecked, setExamChecked] = useState(false)
  const [examFeedback, setExamFeedback] = useState<{
    isCorrect: boolean
    reason: string
    cellResults: WordCellEvaluation[]
  } | null>(null)
  const [examScore, setExamScore] = useState(0)
  const [examDone, setExamDone] = useState(false)

  // Load 100% from DB HIRAGANA_WORDS + user custom words (zero hardcoded vocabulary)
  const allWords = useMemo<WordPracticeEntry[]>(() => {
    const seen = new Set<string>()
    const list: WordPracticeEntry[] = []

    const pushEntry = (entry: WordPracticeEntry) => {
      const chars = splitWordForWriting(entry.expression, 8)
      if (chars.length < 2) return // Worksheet focuses on multi-character words (2-8 chars)
      const key = chars.join('')
      if (seen.has(key)) return
      seen.add(key)
      list.push(entry)
    }

    // Custom words added by user in this session appear first
    for (const cw of customWords) {
      pushEntry(cw)
    }

    for (const w of HIRAGANA_WORDS) {
      const variants = resolveWordScriptVariants(w.word, w.romaji, w.kanji)
      const levelText = w.level ? `Level ${w.level}` : ''
      const meta = [w.category, levelText].filter(Boolean).join(' • ')
      pushEntry({
        id: w.id || `word-${w.word}`,
        expression: variants.kana,
        kanjiVariant: variants.kanji,
        reading: w.romaji || variants.romaji,
        meaning: w.meaningId,
        metaLabel: meta || 'Kosakata',
        category: w.category || 'Kosakata',
      })
    }

    return list
  }, [customWords])

  const categories = useMemo(() => {
    const cats = new Set<string>(['Semua'])
    for (const w of allWords) {
      if (w.category) cats.add(w.category)
    }
    return Array.from(cats)
  }, [allWords])

  const filteredWords = useMemo(() => {
    if (selectedCategory === 'Semua') return allWords
    return allWords.filter((w) => w.category === selectedCategory)
  }, [allWords, selectedCategory])

  const totalPages = Math.max(1, Math.ceil(filteredWords.length / WORDS_PER_PAGE))
  const safePage = Math.min(pageIndex, totalPages - 1)
  const visibleWords = filteredWords.slice(
    safePage * WORDS_PER_PAGE,
    safePage * WORDS_PER_PAGE + WORDS_PER_PAGE,
  )

  const masteredCount = useMemo(
    () => filteredWords.filter((w) => masteredWords.includes(w.expression)).length,
    [filteredWords, masteredWords],
  )
  const progressPct =
    filteredWords.length > 0
      ? Math.max(
          Math.round(((safePage + 1) / totalPages) * 100),
          Math.round((masteredCount / filteredWords.length) * 100),
        )
      : 40

  const handleAddCustomWord = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = customInput.trim()
    if (!trimmed) return
    const converted = romajiToHiragana(trimmed)
    const chars = splitWordForWriting(converted, 8)
    if (chars.length < 2) return
    const variants = resolveWordScriptVariants(converted, trimmed)
    const entry: WordPracticeEntry = {
      id: `custom-${Date.now()}`,
      expression: variants.kana,
      kanjiVariant: variants.kanji,
      reading: variants.romaji || trimmed,
      meaning: customMeaning.trim() || 'Kata Latihan Sendiri',
      metaLabel: 'Custom',
      category: 'Custom',
    }
    setCustomWords((prev) => [entry, ...prev])
    setSelectedCategory('Semua')
    setPageIndex(0)
    setCustomInput('')
    setCustomMeaning('')
    speakJapanese(entry.expression, 0.85)
  }

  const handleVerifyWorksheetWord = (
    entry: WordPracticeEntry,
    chars: string[],
    strokes: StrokeData[][],
  ) => {
    const res = evaluateWordHandwriting(chars, strokes, 360)
    setFeedbackByWord((prev) => ({
      ...prev,
      [entry.id]: res,
    }))
    if (res.isCorrect) {
      playCorrectSound()
      speakJapanese(entry.expression, 0.85)
      if (!masteredWords.includes(entry.expression)) {
        const updated = [...masteredWords, entry.expression]
        setMasteredWords(updated)
        saveMasteredWords(updated)
      }
    } else {
      playWrongSound()
    }
  }

  const handleStartExam = () => {
    const pool = visibleWords.length >= 2 ? [...visibleWords, ...filteredWords] : filteredWords
    const unique: WordPracticeEntry[] = []
    for (const item of pool) {
      if (!unique.some((u) => u.expression === item.expression)) {
        unique.push(item)
      }
      if (unique.length >= 4) break
    }
    if (unique.length === 0) return
    setExamWords(unique)
    setExamIndex(0)
    setExamStrokes([])
    setExamActiveChars(splitWordForWriting(unique[0].expression, 8))
    setExamChecked(false)
    setExamFeedback(null)
    setExamScore(0)
    setExamDone(false)
    setExamActive(true)
    window.setTimeout(() => speakJapanese(unique[0].expression, 0.85), 250)
  }

  const handleCheckExamWord = () => {
    const current = examWords[examIndex]
    if (!current || examChecked) return
    const targetChars =
      examActiveChars.length > 0
        ? examActiveChars
        : splitWordForWriting(current.expression, 8)
    const res = evaluateWordHandwriting(targetChars, examStrokes, 360)
    setExamChecked(true)
    setExamFeedback(res)
    if (res.isCorrect) {
      playCorrectSound()
      setExamScore((s) => s + 1)
      if (!masteredWords.includes(current.expression)) {
        const updated = [...masteredWords, current.expression]
        setMasteredWords(updated)
        saveMasteredWords(updated)
      }
    } else {
      playWrongSound()
    }
    speakJapanese(current.expression, 0.85)
  }

  const handleNextExamWord = () => {
    const nextIdx = examIndex + 1
    if (nextIdx >= examWords.length) {
      setExamDone(true)
      return
    }
    setExamIndex(nextIdx)
    setExamStrokes([])
    setExamActiveChars(splitWordForWriting(examWords[nextIdx].expression, 8))
    setExamChecked(false)
    setExamFeedback(null)
    window.setTimeout(() => speakJapanese(examWords[nextIdx].expression, 0.85), 220)
  }

  // Exam Mode View (Ujian Tulis Kata)
  if (examActive) {
    const currentExam = examWords[examIndex]
    const examPct =
      examWords.length > 0
        ? Math.round(((examIndex + (examChecked ? 1 : 0)) / examWords.length) * 100)
        : 0

    if (examDone) {
      const acc = Math.round((examScore / Math.max(1, examWords.length)) * 100)
      return (
        <div className="mx-auto max-w-md rounded-2xl bg-white border-2 border-[#dfbfbe] border-b-[5px] p-7 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#005e5a] text-white shadow-sm">
            <Trophy className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#005e5a]">
              Ujian Tulis Kata Selesai
            </p>
            <h2 className="text-xl font-extrabold text-[#251818]">
              {examScore}/{examWords.length} Kata Tepat ({acc}%)
            </h2>
            <p className="text-xs text-[#584141]">
              {acc >= 75
                ? 'Luar biasa! Ingatan menulis kosakatamu sangat kuat!'
                : 'Terus berlatih dengan panduan agar bentuk huruf makin lancar.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setExamActive(false)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#ffe9e8] border border-[#dfbfbe] border-b-[3px] px-4 py-3 text-xs font-extrabold text-[#251818] hover:bg-[#fbdadb] transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali Latihan</span>
            </button>
            <button
              type="button"
              onClick={handleStartExam}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#7d061d] border-b-4 border-[#251818]/35 px-4 py-3 text-xs font-extrabold text-white hover:bg-[#9e2431] transition cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Ulangi Ujian</span>
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="mx-auto max-w-md space-y-4">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setExamActive(false)}
            aria-label="Keluar ujian kata"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white border border-[#dfbfbe] border-b-[3px] text-[#251818] hover:bg-[#ffe9e8] active:translate-y-[1px] transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex-1 h-3.5 rounded-full bg-[#ffe9e8] border border-[#dfbfbe]/50 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#7d061d] transition-all duration-300"
              style={{ width: `${Math.max(10, examPct)}%` }}
            />
          </div>

          <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#dfbfbe] border-b-[3px] text-xs font-bold text-[#7d061d] tabular-nums shrink-0">
            {examIndex + 1}/{examWords.length}
          </span>
        </header>

        {currentExam && (
          <WordWritingCard
            key={`exam-${currentExam.id}-${examIndex}`}
            expression={currentExam.expression}
            kanjiVariant={currentExam.kanjiVariant}
            reading={currentExam.reading}
            meaning={currentExam.meaning}
            metaLabel="Ujian Tanpa Panduan"
            cellStrokes={examStrokes}
            onCellStrokesChange={setExamStrokes}
            onActiveCharsChange={(chars) => setExamActiveChars(chars)}
            examMode
            disabled={examChecked}
            cellResults={examFeedback?.cellResults ?? null}
          />
        )}

        {examFeedback && (
          <div
            className={`rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm font-semibold ${
              examFeedback.isCorrect
                ? 'bg-[#005e5a]/12 text-[#005e5a]'
                : 'bg-[#c83e37]/12 text-[#c83e37]'
            }`}
          >
            {examFeedback.isCorrect ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-extrabold">
                {examFeedback.isCorrect ? 'Benar! Hebat!' : 'Belum Tepat'}
              </p>
              <p className="text-[#251818]">{examFeedback.reason}</p>
            </div>
          </div>
        )}

        <footer>
          {!examChecked ? (
            <button
              type="button"
              disabled={!examStrokes.some((c) => c.length > 0)}
              onClick={handleCheckExamWord}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-2xl bg-[#7d061d] border-b-4 border-[#251818]/35 text-sm font-extrabold text-white shadow-xs hover:bg-[#9e2431] active:translate-y-0.5 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <span>PERIKSA TULISAN KATA</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextExamWord}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-2xl bg-[#005e5a] border-b-4 border-[#251818]/35 text-sm font-extrabold text-white shadow-xs hover:bg-[#004441] active:translate-y-0.5 transition cursor-pointer"
            >
              <span>{examIndex + 1 >= examWords.length ? 'LIHAT HASIL UJIAN' : 'KATA BERIKUTNYA'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </footer>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-lg md:max-w-2xl space-y-4">
      {/* Top Lesson Progress Bar (exact Stitch header!) */}
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Keluar latihan menulis kata"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white border border-[#dfbfbe] border-b-[3px] text-[#251818] hover:bg-[#ffe9e8] active:translate-y-[1px] transition cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex-1 h-3.5 rounded-full bg-[#ffe9e8] border border-[#dfbfbe]/50 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#7d061d] transition-all duration-300"
            style={{ width: `${Math.max(15, Math.min(100, progressPct))}%` }}
          />
        </div>

        <button
          type="button"
          onClick={() => setGlobalShowGuide((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#dfbfbe] border-b-[3px] text-xs font-bold active:translate-y-[1px] transition cursor-pointer shrink-0 ${
            globalShowGuide
              ? 'bg-white text-[#004441] hover:bg-[#ffe9e8]'
              : 'bg-[#ffe9e8] text-[#7d061d]'
          }`}
        >
          {globalShowGuide ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          <span>Panduan</span>
        </button>
      </header>

      {/* Compact Category Filter + Custom Word Adder */}
      <div className="rounded-2xl bg-white border border-[#dfbfbe] border-b-[3px] p-3 space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {categories.map((cat) => {
            const active = selectedCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat)
                  setPageIndex(0)
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#7d061d] text-white'
                    : 'bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8]'
                }`}
              >
                {cat}
              </button>
            )
          })}
          {onSwitchToCharMode && (
            <button
              type="button"
              onClick={onSwitchToCharMode}
              className="ml-auto shrink-0 rounded-full bg-[#ffe9e8] px-3 py-1 text-[11px] font-bold text-[#7d061d] hover:bg-[#fbdadb] transition cursor-pointer"
            >
              Mode 1 Huruf
            </button>
          )}
        </div>

        <form onSubmit={handleAddCustomWord} className="flex flex-wrap sm:flex-nowrap gap-1.5">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Tambah kata (mis: ame, sakura, arigatou)..."
            className="flex-1 min-w-[150px] rounded-xl bg-[#fff8f7] border border-[#dfbfbe] px-3 py-1.5 text-xs font-semibold text-[#251818] placeholder:text-[#8c7170] focus:outline-none focus:ring-2 focus:ring-[#7d061d]/30"
          />
          <input
            type="text"
            value={customMeaning}
            onChange={(e) => setCustomMeaning(e.target.value)}
            placeholder="Arti (opsional)"
            className="w-full sm:w-32 rounded-xl bg-[#fff8f7] border border-[#dfbfbe] px-3 py-1.5 text-xs font-semibold text-[#251818] placeholder:text-[#8c7170] focus:outline-none focus:ring-2 focus:ring-[#7d061d]/30"
          />
          <button
            type="submit"
            disabled={splitWordForWriting(romajiToHiragana(customInput.trim()), 8).length < 2}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#7d061d] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-40 transition cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Latih</span>
          </button>
        </form>
        {customInput.trim() && (
          <p className="text-[11px] text-[#584141]">
            Pratinjau kata:{' '}
            <strong className="font-jp-sans text-sm text-[#7d061d]">
              {romajiToHiragana(customInput.trim())}
            </strong>{' '}
            <span className="text-[#8c7170]">(minimal 2 huruf)</span>
          </p>
        )}
      </div>

      {/* Main Content: Table-Based Word Writing Worksheet */}
      <main className="flex flex-col gap-3">
        {visibleWords.length === 0 && (
          <div className="rounded-2xl bg-white border-2 border-[#dfbfbe] border-b-[5px] p-6 text-center space-y-2">
            <p className="text-sm font-extrabold text-[#251818]">
              Belum ada kata di kategori ini
            </p>
            <p className="text-xs text-[#584141]">
              Tambahkan kosakata lewat panel Admin atau ketik kata latihan sendiri di kolom atas.
            </p>
          </div>
        )}
        {visibleWords.map((word, idx) => {
          const fb = feedbackByWord[word.id]
          return (
            <div key={word.id} className="space-y-2">
              <WordWritingCard
                expression={word.expression}
                kanjiVariant={word.kanjiVariant}
                reading={word.reading}
                meaning={word.meaning}
                metaLabel={word.metaLabel}
                globalShowGuide={globalShowGuide}
                cellResults={fb?.cellResults ?? null}
                isMastered={masteredWords.includes(word.expression)}
                onVerifyWord={(chars, strokes) =>
                  handleVerifyWorksheetWord(word, chars, strokes)
                }
              />

              {fb && (
                <div
                  className={`rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs font-semibold ${
                    fb.isCorrect
                      ? 'bg-[#005e5a]/12 text-[#005e5a]'
                      : 'bg-[#c83e37]/12 text-[#c83e37]'
                  }`}
                >
                  {fb.isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{fb.reason}</span>
                </div>
              )}

              {/* Signature Stitch Divider Chevron between Word Cards */}
              {idx < visibleWords.length - 1 && (
                <div className="flex justify-center pt-1" aria-hidden="true">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#251818] border-b-2 border-[#8c7170] text-white shadow-xs">
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </main>

      {/* Pagination Bar (if more than 2 words in category) */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={safePage <= 0}
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl bg-white border border-[#dfbfbe] border-b-[3px] px-3 py-1.5 text-xs font-bold text-[#251818] hover:bg-[#ffe9e8] disabled:opacity-40 transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Sebelumnya</span>
          </button>
          <span className="text-xs font-bold text-[#584141] tabular-nums">
            Halaman {safePage + 1} / {totalPages} • {masteredCount} dikuasai
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl bg-white border border-[#dfbfbe] border-b-[3px] px-3 py-1.5 text-xs font-bold text-[#251818] hover:bg-[#ffe9e8] disabled:opacity-40 transition cursor-pointer"
          >
            <span>Berikutnya</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bottom CTA (exact Stitch crimson tactile button!) */}
      <footer className="pt-1">
        <button
          type="button"
          onClick={handleStartExam}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-2xl bg-[#7d061d] border-b-4 border-[#251818]/35 text-sm font-extrabold tracking-wide text-white shadow-xs hover:bg-[#9e2431] active:translate-y-0.5 transition cursor-pointer"
        >
          <span>LANJUT UJIAN KATA</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </footer>
    </div>
  )
}
