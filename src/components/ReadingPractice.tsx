import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Mic,
  Play,
  RotateCcw,
  Shuffle,
  Snail,
  Square,
  Volume2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  HIRAGANA_CHARS,
  HIRAGANA_WORDS,
  type HiraganaWordItem,
  shuffleArray,
} from '../data/hiraganaData'
import { playFeedbackWithSpeech, speakJapanese } from '../utils/sound'

interface ReadingPracticeProps {
  onCompleteSection?: () => void
  onAddScore?: (points: number) => void
  onBackHome: () => void
}

interface ReadingQuestion {
  target: HiraganaWordItem
  options: HiraganaWordItem[]
}

interface SpeechRecognitionResultLike {
  0: { transcript: string }
  isFinal: boolean
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
  resultIndex: number
}

interface SpeechRecognitionInstance {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

function normalizeJapaneseText(text: string) {
  return text
    .replace(/[、。・、\s.,!?！？]/g, '')
    .replace(/[\u30A1-\u30F6]/g, (char) =>
      String.fromCharCode(char.charCodeAt(0) - 0x60),
    )
}

function isPronunciationMatch(spoken: string, word: HiraganaWordItem) {
  const normalizedSpoken = normalizeJapaneseText(spoken)
  const normalizedTarget = normalizeJapaneseText(word.word)
  if (!normalizedSpoken) return false

  if (
    normalizedSpoken === normalizedTarget ||
    normalizedSpoken.includes(normalizedTarget) ||
    normalizedTarget.includes(normalizedSpoken)
  ) {
    return true
  }

  const cleanLatinSpoken = spoken.toLowerCase().replace(/[^a-z]/g, '')
  const cleanLatinTarget = word.romaji.toLowerCase().replace(/[^a-z]/g, '')
  return (
    cleanLatinSpoken.length > 0 &&
    cleanLatinTarget.length > 0 &&
    (cleanLatinSpoken === cleanLatinTarget ||
      cleanLatinSpoken.includes(cleanLatinTarget))
  )
}

function buildReadingQuestions(words: HiraganaWordItem[], count = 6): ReadingQuestion[] {
  const picked = shuffleArray(words).slice(0, Math.min(count, words.length))
  return picked.map((target) => {
    const distractors = shuffleArray(
      words.filter((item) => item.word !== target.word),
    ).slice(0, 3)
    return {
      target,
      options: shuffleArray([target, ...distractors]),
    }
  })
}

function ReadingPractice({
  onCompleteSection,
  onAddScore,
  onBackHome,
}: ReadingPracticeProps) {
  const [mode, setMode] = useState<'read' | 'quiz'>('read')
  const [categoryFilter, setCategoryFilter] = useState('Semua')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showRomaji, setShowRomaji] = useState(false)
  const [showMeaning, setShowMeaning] = useState(true)
  const [revealedCharIndex, setRevealedCharIndex] = useState<number | null>(null)

  // Quiz state
  const [questions, setQuestions] = useState<ReadingQuestion[]>([])
  const [quizIndex, setQuizIndex] = useState(0)
  const [quizScore, setQuizScore] = useState(0)
  const [quizCorrect, setQuizCorrect] = useState(0)
  const [selectedWord, setSelectedWord] = useState<string | null>(null)
  const [quizFeedback, setQuizFeedback] = useState<{
    isCorrect: boolean
    message: string
  } | null>(null)
  const [isQuizFinished, setIsQuizFinished] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [recognizedText, setRecognizedText] = useState('')
  const [speechStatus, setSpeechStatus] = useState<
    'idle' | 'listening' | 'correct' | 'incorrect' | 'unsupported' | 'error'
  >('idle')
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)

  const categories = useMemo(() => {
    const unique = Array.from(new Set(HIRAGANA_WORDS.map((w) => w.category).filter(Boolean)))
    return ['Semua', ...unique]
  }, [])

  const filteredWords = useMemo(() => {
    if (categoryFilter === 'Semua') return HIRAGANA_WORDS
    return HIRAGANA_WORDS.filter((w) => w.category === categoryFilter)
  }, [categoryFilter])

  const romajiLookup = useMemo(() => {
    const map: Record<string, string> = {}
    HIRAGANA_CHARS.forEach((item) => {
      map[item.char] = item.romaji
    })
    return map
  }, [])

  const safeIndex = filteredWords.length > 0 ? currentIndex % filteredWords.length : 0
  const currentWord = filteredWords[safeIndex] ?? null

  useEffect(() => {
    recognitionRef.current?.abort()
    recognitionRef.current = null
    setIsListening(false)
    setRecognizedText('')
    setSpeechStatus('idle')
  }, [categoryFilter, safeIndex])

  useEffect(() => {
    return () => recognitionRef.current?.abort()
  }, [])

  const stopVoiceNote = () => {
    recognitionRef.current?.stop()
  }

  const startVoiceNote = () => {
    if (isListening) {
      stopVoiceNote()
      return
    }

    if (!currentWord) return

    const SpeechRecognitionApi =
      (
        window as unknown as {
          SpeechRecognition?: SpeechRecognitionConstructor
          webkitSpeechRecognition?: SpeechRecognitionConstructor
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: SpeechRecognitionConstructor
        }
      ).webkitSpeechRecognition

    if (!SpeechRecognitionApi) {
      setSpeechStatus('unsupported')
      setRecognizedText('')
      return
    }

    const recognition = new SpeechRecognitionApi()
    recognition.lang = 'ja-JP'
    recognition.continuous = false
    recognition.interimResults = true
    recognitionRef.current = recognition
    let matched = false

    recognition.onresult = (event) => {
      let transcript = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript
      }
      const text = transcript.trim()
      if (!text) return

      setRecognizedText(text)
      if (isPronunciationMatch(text, currentWord)) {
        setSpeechStatus('correct')
        if (!matched) {
          matched = true
          playFeedbackWithSpeech(true, currentWord.word)
          recognition.stop()
        }
      } else if (event.results[event.results.length - 1]?.isFinal) {
        setSpeechStatus('incorrect')
      }
    }

    recognition.onerror = (event) => {
      setIsListening(false)
      setSpeechStatus(event.error === 'not-allowed' ? 'unsupported' : 'error')
    }

    recognition.onend = () => {
      setIsListening(false)
      setSpeechStatus((status) => (status === 'correct' ? 'correct' : status))
    }

    setRecognizedText('')
    setSpeechStatus('listening')
    setIsListening(true)
    try {
      recognition.start()
    } catch {
      setIsListening(false)
      setSpeechStatus('error')
    }
  }

  const startQuiz = () => {
    const source = filteredWords.length >= 4 ? filteredWords : HIRAGANA_WORDS
    setQuestions(buildReadingQuestions(source, 6))
    setQuizIndex(0)
    setQuizScore(0)
    setQuizCorrect(0)
    setSelectedWord(null)
    setQuizFeedback(null)
    setIsQuizFinished(false)
    setMode('quiz')
  }

  const handleAnswerQuiz = (option: HiraganaWordItem) => {
    if (quizFeedback !== null || isQuizFinished) return
    const currentQ = questions[quizIndex]
    if (!currentQ) return

    setSelectedWord(option.word)
    const isCorrect = option.word === currentQ.target.word
    playFeedbackWithSpeech(isCorrect, currentQ.target.word)

    let nextScore = quizScore
    let nextCorrect = quizCorrect
    if (isCorrect) {
      nextScore += 100
      nextCorrect += 1
      setQuizScore(nextScore)
      setQuizCorrect(nextCorrect)
      setQuizFeedback({
        isCorrect: true,
        message: `Tepat! ${currentQ.target.word} dibaca "${currentQ.target.romaji}" (${currentQ.target.meaningId}).`,
      })
    } else {
      setQuizFeedback({
        isCorrect: false,
        message: `Kurang tepat. ${currentQ.target.word} dibaca "${currentQ.target.romaji}" (${currentQ.target.meaningId}).`,
      })
    }

    window.setTimeout(() => {
      if (quizIndex + 1 >= questions.length) {
        setIsQuizFinished(true)
        if (nextScore > 0) {
          onAddScore?.(nextScore)
        }
        if (nextCorrect >= Math.ceil(questions.length * 0.6)) {
          onCompleteSection?.()
        }
      } else {
        setQuizIndex((prev) => prev + 1)
        setSelectedWord(null)
        setQuizFeedback(null)
      }
    }, 1350)
  }

  return (
    <div className="page-container space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Dojo</span>
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#fffafb] p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setMode('read')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              mode === 'read'
                ? 'bg-[#9e2431] text-white'
                : 'text-[#6f4e56] hover:bg-[#f9eaed]'
            }`}
          >
            Mode Baca
          </button>
          <button
            type="button"
            onClick={startQuiz}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              mode === 'quiz'
                ? 'bg-[#c83e37] text-white'
                : 'text-[#6f4e56] hover:bg-[#f9eaed]'
            }`}
          >
            Uji Baca
          </button>
        </div>
      </div>

      {mode === 'read' && currentWord && (
        <div className="rounded-3xl bg-[#fffafb] p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(43,23,27,0.12)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold tracking-widest uppercase text-[#b83b4a]">
                読む練習 • Latihan Membaca Hiragana
              </span>
              <h1 className="text-2xl font-bold text-[#2b171b]">
                Baca Kata &amp; Suku Kata
              </h1>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#f9eaed] text-xs font-bold text-[#9e2431] self-start sm:self-auto">
              Kata {safeIndex + 1} / {filteredWords.length}
            </span>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat)
                  setCurrentIndex(0)
                  setRevealedCharIndex(null)
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#9e2431] text-white shadow-sm'
                    : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Main Reading Card */}
          <div className="rounded-3xl bg-[#f9eaed] p-6 sm:p-8 text-center space-y-5">
            <span className="inline-block px-3 py-1 rounded-full bg-[#fffafb] text-[11px] font-bold uppercase tracking-wider text-[#c83e37]">
              {currentWord.category}
            </span>

            <p className="font-jp-serif text-5xl sm:text-6xl font-bold text-[#2b171b] tracking-wider">
              {currentWord.word}
            </p>

            {/* Syllable Breakdown */}
            <div className="flex flex-wrap justify-center gap-2">
              {currentWord.chars.map((ch, idx) => {
                const isRevealed = showRomaji || revealedCharIndex === idx
                return (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    onClick={() => {
                      setRevealedCharIndex(idx)
                      speakJapanese(ch)
                    }}
                    className="min-w-[54px] px-3 py-2 rounded-2xl bg-[#fffafb] hover:bg-[#f2d6dc] shadow-sm transition cursor-pointer flex flex-col items-center"
                  >
                    <span className="font-jp-serif text-xl font-bold text-[#9e2431]">{ch}</span>
                    <span className="text-[11px] font-semibold text-[#6f4e56]">
                      {isRevealed ? romajiLookup[ch] || '—' : '?'}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="space-y-1 min-h-[48px] flex flex-col items-center justify-center">
              {showRomaji && (
                <p className="text-lg font-bold text-[#9e2431] tracking-wide">
                  {currentWord.romaji}
                </p>
              )}
              {showMeaning && (
                <p className="text-sm font-semibold text-[#6f4e56]">
                  Arti: <strong className="text-[#2b171b]">{currentWord.meaningId}</strong>
                </p>
              )}
            </div>

            {/* Audio & Visibility Controls */}
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => speakJapanese(currentWord.word, 0.9)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-xs font-semibold shadow-md transition cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Dengar Pelafalan</span>
              </button>

              <button
                type="button"
                onClick={() => speakJapanese(currentWord.word, 0.6)}
                title="Putar pelan (0.6×)"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#fffafb] hover:bg-[#f2d6dc] text-[#7d061d] text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <Snail className="w-4 h-4" />
                <span>Pelan</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRomaji((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#fffafb] hover:bg-[#f2d6dc] text-[#2b171b] text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                {showRomaji ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{showRomaji ? 'Sembunyikan Romaji' : 'Tampilkan Romaji'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMeaning((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#fffafb] hover:bg-[#f2d6dc] text-[#2b171b] text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>{showMeaning ? 'Sembunyikan Arti' : 'Tampilkan Arti'}</span>
              </button>
            </div>

            <div
              className={`rounded-2xl border p-4 text-center transition ${
                isListening
                  ? 'border-[#c83e37] bg-[#fff1f3] shadow-[0_8px_24px_-12px_rgba(200,62,55,0.45)]'
                  : speechStatus === 'correct'
                    ? 'border-[#52b788] bg-[#edf8f2]'
                    : speechStatus === 'incorrect'
                      ? 'border-[#c83e37]/30 bg-[#fff1f1]'
                      : 'border-[#e8c2ca] bg-[#fffafb]'
              }`}
            >
              <button
                type="button"
                onClick={startVoiceNote}
                className={`mx-auto inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold shadow-md transition cursor-pointer ${
                  isListening
                    ? 'bg-[#c83e37] text-white'
                    : 'bg-[#9e2431] text-white hover:bg-[#821c27]'
                }`}
              >
                {isListening ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>Berhenti Merekam</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    <span>Latih Voice Note</span>
                  </>
                )}
              </button>

              <div className="mt-3 min-h-[40px] flex items-center justify-center">
                {speechStatus === 'idle' && (
                  <p className="text-xs font-semibold text-[#6f4e56]">
                    Tekan mikrofon lalu ucapkan kata <strong>{currentWord.word}</strong>
                  </p>
                )}
                {speechStatus === 'listening' && (
                  <p className="text-xs font-bold text-[#c83e37] animate-pulse">
                    Mendengarkan{recognizedText ? `: "${recognizedText}"` : '...'}
                  </p>
                )}
                {speechStatus === 'correct' && (
                  <p className="text-xs font-bold text-[#2d6a4f]">
                    Benar! Suara terdeteksi: "{recognizedText}"
                  </p>
                )}
                {speechStatus === 'incorrect' && (
                  <p className="text-xs font-bold text-[#b83b4a]">
                    Belum cocok: "{recognizedText}". Coba ucapkan lagi!
                  </p>
                )}
                {speechStatus === 'unsupported' && (
                  <p className="text-xs font-bold text-[#b83b4a]">
                    Mikrofon atau pengenalan suara tidak tersedia di browser ini.
                  </p>
                )}
                {speechStatus === 'error' && (
                  <p className="text-xs font-bold text-[#b83b4a]">
                    Gagal mengenali suara. Periksa izin mikrofon lalu coba lagi.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(
                  (prev) => (prev - 1 + filteredWords.length) % filteredWords.length,
                )
                setRevealedCharIndex(null)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-xs font-semibold text-[#2b171b] transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const rand = Math.floor(Math.random() * filteredWords.length)
                setCurrentIndex(rand)
                setRevealedCharIndex(null)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs font-semibold text-[#2b171b] transition cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>Acak</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentIndex((prev) => (prev + 1) % filteredWords.length)
                setRevealedCharIndex(null)
                onCompleteSection?.()
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-xs font-semibold text-white shadow-sm transition cursor-pointer"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {mode === 'quiz' && !isQuizFinished && questions[quizIndex] && (
        <div className="rounded-3xl bg-[#fffafb] p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(43,23,27,0.12)] space-y-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
              Uji Membaca Hiragana
            </span>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-3 py-1 rounded-full bg-[#f9eaed] text-[#9e2431]">
                Soal {quizIndex + 1}/{questions.length}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#9e2431] text-white">
                Skor: {quizScore}
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-[#f9eaed] p-6 sm:p-8 text-center space-y-3">
            <p className="text-xs font-semibold text-[#6f4e56]">
              Pilih cara baca dan arti yang tepat untuk kata berikut:
            </p>
            <p className="font-jp-serif text-5xl sm:text-6xl font-bold text-[#2b171b]">
              {questions[quizIndex].target.word}
            </p>
            <button
              type="button"
              onClick={() => speakJapanese(questions[quizIndex].target.word)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#fffafb] hover:bg-[#f2d6dc] text-xs font-semibold text-[#9e2431] shadow-sm transition cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Dengar Suara</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {questions[quizIndex].options.map((opt) => {
              const isSelected = selectedWord === opt.word
              const isTarget = opt.word === questions[quizIndex].target.word
              let cardClass = 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
              if (quizFeedback !== null) {
                if (isTarget) {
                  cardClass = 'bg-[#52b788] text-white'
                } else if (isSelected) {
                  cardClass = 'bg-[#c83e37] text-white'
                } else {
                  cardClass = 'bg-[#f9eaed] opacity-55 text-[#6f4e56]'
                }
              }

              return (
                <button
                  key={opt.word}
                  type="button"
                  disabled={quizFeedback !== null}
                  onClick={() => handleAnswerQuiz(opt)}
                  className={`rounded-2xl p-4 text-left transition cursor-pointer shadow-sm ${cardClass}`}
                >
                  <p className="text-base font-bold">{opt.romaji}</p>
                  <p className="text-xs opacity-85">{opt.meaningId}</p>
                </button>
              )
            })}
          </div>

          {quizFeedback && (
            <div
              className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-center gap-2 ${
                quizFeedback.isCorrect
                  ? 'bg-[#52b788]/15 text-[#2d6a4f]'
                  : 'bg-[#c83e37]/15 text-[#c83e37]'
              }`}
            >
              {quizFeedback.isCorrect ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <X className="w-4 h-4 shrink-0" />
              )}
              <span>{quizFeedback.message}</span>
            </div>
          )}
        </div>
      )}

      {mode === 'quiz' && isQuizFinished && (
        <div className="rounded-3xl bg-[#fffafb] p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(43,23,27,0.12)] text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#b83b4a]/15 text-[#b83b4a] flex items-center justify-center mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
              Uji Baca Selesai
            </p>
            <h2 className="text-2xl font-bold text-[#2b171b]">Hasil Membaca Hiragana</h2>
            <p className="text-sm text-[#6f4e56]">
              Benar <strong>{quizCorrect}/{questions.length}</strong> • Skor:{' '}
              <strong className="text-[#9e2431]">{quizScore}</strong>
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={startQuiz}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Uji Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('read')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-sm transition cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Kembali ke Mode Baca</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ReadingPractice
