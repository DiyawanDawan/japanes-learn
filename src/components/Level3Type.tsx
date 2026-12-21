import { ArrowLeft, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  HIRAGANA_WORDS,
  LEVEL_CONFIG,
  romajiToHiragana,
  shuffleArray,
} from '../data/hiraganaData'
import { playFeedbackWithSpeech, speakJapanese } from '../utils/sound'
import RoundResult from './RoundResult'
import TimerBar from './TimerBar'

function generateTypingQuestions() {
  const config = LEVEL_CONFIG[3]
  return shuffleArray(HIRAGANA_WORDS).slice(0, config.questionCount)
}

function Level3Type({ onComplete, onBackHome }) {
  const config = LEVEL_CONFIG[3]
  const [questions, setQuestions] = useState(() => generateTypingQuestions())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [inputValue, setInputValue] = useState('')
  const [timeLeft, setTimeLeft] = useState(config.timePerQuestion)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [isFinished, setIsFinished] = useState(false)

  const currentWord = questions[currentIndex]

  const advanceQuestion = useCallback(
    (nextScore) => {
      if (currentIndex + 1 >= questions.length) {
        const passed = nextScore >= config.minScore
        setIsFinished(true)
        onComplete(3, nextScore, passed)
      } else {
        setCurrentIndex((prev) => prev + 1)
        setInputValue('')
        setTimeLeft(config.timePerQuestion)
        setFeedback(null)
      }
    },
    [config.minScore, config.timePerQuestion, currentIndex, onComplete, questions.length],
  )

  const quickPadChars = useMemo(
    () =>
      shuffleArray(
        Array.from(new Set([...currentWord.chars, 'あ', 'い', 'う', 'ん', 'か', 'さ'])),
      ).slice(0, 6),
    [currentWord],
  )

  useEffect(() => {
    if (isFinished || feedback !== null) return undefined

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          playFeedbackWithSpeech(false, currentWord.word)
          setMistakes((m) => m + 1)
          setFeedback({
            isCorrect: false,
            message: `Waktu Habis! Jawaban benar: "${currentWord.word}" (${currentWord.romaji})`,
          })
          window.setTimeout(() => {
            advanceQuestion(score)
          }, 1400)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [advanceQuestion, currentWord, feedback, isFinished, score])

  const handleInputChange = (e) => {
    if (feedback !== null || isFinished) return
    const converted = romajiToHiragana(e.target.value)
    setInputValue(converted)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (feedback !== null || isFinished) return

    const trimmed = inputValue.trim()
    if (!trimmed) return

    const isCorrect = trimmed === currentWord.word
    let nextScore = score
    let nextCorrect = correctCount
    let nextMistakes = mistakes

    if (isCorrect) {
      playFeedbackWithSpeech(true, currentWord.word)
      const earned = 160 + timeLeft * 5
      nextScore = score + earned
      nextCorrect = correctCount + 1
      setScore(nextScore)
      setCorrectCount(nextCorrect)
      setFeedback({
        isCorrect: true,
        message: `Benar! (正解) "${currentWord.word}" = ${currentWord.meaningId} (+${earned} poin)`,
      })
    } else {
      playFeedbackWithSpeech(false, currentWord.word)
      nextMistakes = mistakes + 1
      setMistakes(nextMistakes)
      setFeedback({
        isCorrect: false,
        message: `Wrong! (不正解) Jawaban benar: "${currentWord.word}" (${currentWord.romaji})`,
      })
    }

    window.setTimeout(() => {
      advanceQuestion(nextScore)
    }, 1550)
  }

  const handleRetry = () => {
    setQuestions(generateTypingQuestions())
    setCurrentIndex(0)
    setInputValue('')
    setTimeLeft(config.timePerQuestion)
    setScore(0)
    setCorrectCount(0)
    setMistakes(0)
    setFeedback(null)
    setIsFinished(false)
  }

  if (isFinished) {
    const passed = score >= config.minScore
    return (
      <RoundResult
        config={config}
        score={score}
        correctCount={correctCount}
        mistakes={mistakes}
        passed={passed}
        hasNextLevel={false}
        onRetry={handleRetry}
        onNextLevel={onBackHome}
        onBackHome={onBackHome}
      />
    )
  }

  return (
    <div className="page-container space-y-4 sm:space-y-6">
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
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#fffafb] text-[#9e2431] shadow-sm">
            Kata {currentIndex + 1}/{questions.length}
          </span>
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#9e2431] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-4 sm:space-y-6">
        <div className="text-center space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
            {config.jpTitle}
          </p>
          <h2 className="text-xl font-bold text-[#2b171b]">{config.title}</h2>
        </div>

        <TimerBar timeLeft={timeLeft} totalTime={config.timePerQuestion} />

        {/* Translation Card */}
        <div className="bg-[#f9eaed] rounded-3xl p-6 text-center space-y-2">
          <span className="inline-block text-xs font-medium text-[#6f4e56] bg-[#fffafb] px-3 py-1 rounded-full">
            Kategori: {currentWord.category}
          </span>
          <p className="text-xs uppercase tracking-wider text-[#6f4e56] pt-1">
            Terjemahan Bahasa Indonesia
          </p>
          <h3 className="text-3xl font-bold text-[#9e2431]">{currentWord.meaningId}</h3>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <p className="text-xs text-[#6f4e56]">
              Ketik dalam huruf Hiragana (atau ketik romaji, otomatis berubah menjadi Hiragana)
            </p>
            <button
              type="button"
              onClick={() => speakJapanese(currentWord.word)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#b83b4a]/15 hover:bg-[#b83b4a]/25 text-[#b83b4a] text-xs font-semibold transition cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Dengar Kata</span>
            </button>
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            disabled={feedback !== null}
            placeholder="Contoh: neko → ねこ"
            autoFocus
            className="w-full px-5 py-4 rounded-2xl bg-[#f5e2e6] text-[#2b171b] font-jp-serif text-2xl text-center placeholder:text-sm placeholder:font-sans placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
          />

          {/* Quick Hiragana Tap Helper */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {quickPadChars.map((ch) => (
              <button
                key={ch}
                type="button"
                disabled={feedback !== null}
                onClick={() => setInputValue((prev) => prev + ch)}
                className="font-jp-serif text-lg font-bold w-10 h-10 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431] transition cursor-pointer"
              >
                {ch}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={feedback !== null || !inputValue.trim()}
            className="w-full py-3.5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] disabled:opacity-50 text-white font-semibold shadow-md transition cursor-pointer"
          >
            Kirim Jawaban
          </button>
        </form>

        {/* Feedback */}
        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 text-center text-sm font-semibold ${
              feedback.isCorrect
                ? 'bg-[#b83b4a]/15 text-[#b83b4a]'
                : 'bg-[#c83e37]/15 text-[#c83e37]'
            }`}
          >
            {feedback.message}
          </div>
        )}
      </div>
    </div>
  )
}

export default Level3Type
