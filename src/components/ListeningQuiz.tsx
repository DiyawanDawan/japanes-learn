import { ArrowLeft, Headphones, Snail, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { HIRAGANA_CHARS, shuffleArray } from '../data/hiraganaData'
import { playFeedbackWithSpeech, speakJapanese } from '../utils/sound'
import TimerBar from './TimerBar'

const QUESTION_COUNT = 8
const TIME_PER_QUESTION = 12

function generateListeningQuestions() {
  const selected = shuffleArray(HIRAGANA_CHARS).slice(0, QUESTION_COUNT)
  return selected.map((target) => {
    const distractors = shuffleArray(
      HIRAGANA_CHARS.filter((item) => item.char !== target.char),
    ).slice(0, 3)
    const options = shuffleArray([target, ...distractors])
    return { target, options }
  })
}

function ListeningQuiz({ onCompleteSection, onRecordMistake, onClearMistake, onBackHome }) {
  const [questions, setQuestions] = useState(() => generateListeningQuestions())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [selectedChar, setSelectedChar] = useState(null)
  const [isFinished, setIsFinished] = useState(false)

  const currentQuestion = questions[currentIndex]

  useEffect(() => {
    if (isFinished || !currentQuestion) return
    const timer = window.setTimeout(() => {
      speakJapanese(currentQuestion.target.char)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [currentIndex, currentQuestion, isFinished])

  const advanceQuestion = useCallback(() => {
    if (currentIndex + 1 >= questions.length) {
      setIsFinished(true)
      onCompleteSection?.()
    } else {
      setCurrentIndex((prev) => prev + 1)
      setTimeLeft(TIME_PER_QUESTION)
      setFeedback(null)
      setSelectedChar(null)
    }
  }, [currentIndex, onCompleteSection, questions.length])

  useEffect(() => {
    if (isFinished || feedback !== null) return undefined

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          playFeedbackWithSpeech(false, currentQuestion.target.char)
          onRecordMistake(currentQuestion.target.char)
          setMistakes((m) => m + 1)
          setFeedback({
            isCorrect: false,
            message: `Waktu Habis! Huruf yang diucapkan: "${currentQuestion.target.char}" (${currentQuestion.target.romaji})`,
          })
          window.setTimeout(advanceQuestion, 1450)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [advanceQuestion, currentQuestion, feedback, isFinished, onRecordMistake])

  const handleAnswer = (char) => {
    if (feedback !== null || isFinished) return
    setSelectedChar(char)
    const isCorrect = char === currentQuestion.target.char

    if (isCorrect) {
      playFeedbackWithSpeech(true, currentQuestion.target.char)
      onClearMistake(currentQuestion.target.char)
      const earned = 120 + timeLeft * 10
      setScore((s) => s + earned)
      setCorrectCount((c) => c + 1)
      setFeedback({
        isCorrect: true,
        message: `Benar! (正解) "${currentQuestion.target.char}" = ${currentQuestion.target.romaji} (+${earned} poin)`,
      })
    } else {
      playFeedbackWithSpeech(false, currentQuestion.target.char)
      onRecordMistake(currentQuestion.target.char)
      setMistakes((m) => m + 1)
      setFeedback({
        isCorrect: false,
        message: `Wrong! (不正解) Yang benar: "${currentQuestion.target.char}" (${currentQuestion.target.romaji})`,
      })
    }

    window.setTimeout(advanceQuestion, 1450)
  }

  const handleRetry = () => {
    setQuestions(generateListeningQuestions())
    setCurrentIndex(0)
    setTimeLeft(TIME_PER_QUESTION)
    setScore(0)
    setCorrectCount(0)
    setMistakes(0)
    setFeedback(null)
    setSelectedChar(null)
    setIsFinished(false)
  }

  if (isFinished) {
    return (
      <div className="max-w-2xl mx-auto bg-[#fffafb] rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.18)] text-center space-y-6">
        <div className="flex justify-center">
          <div className="w-24 h-24 rounded-full bg-[#b83b4a] text-[#fffafb] flex flex-col items-center justify-center shadow-md">
            <span className="font-jp-serif text-2xl font-bold leading-none">聴解</span>
            <span className="text-[11px] uppercase tracking-widest mt-1 opacity-90">Selesai</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
            Kuis Mendengar
          </p>
          <h2 className="text-2xl font-bold text-[#2b171b]">Latihan Pendengaran Selesai!</h2>
        </div>

        <div className="grid grid-cols-3 gap-3 bg-[#f9eaed] rounded-2xl p-4">
          <div>
            <p className="text-xs text-[#6f4e56]">Skor</p>
            <p className="text-xl font-bold text-[#9e2431]">{score}</p>
          </div>
          <div>
            <p className="text-xs text-[#6f4e56]">Benar</p>
            <p className="text-xl font-bold text-[#b83b4a]">
              {correctCount}/{QUESTION_COUNT}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6f4e56]">Salah</p>
            <p className="text-xl font-bold text-[#c83e37]">{mistakes}</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="flex-1 py-3 px-4 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white text-sm font-semibold shadow-md transition cursor-pointer"
          >
            Main Ulang
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="flex-1 py-3 px-4 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-sm font-semibold transition cursor-pointer"
          >
            Kembali ke Dojo
          </button>
        </div>
      </div>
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
            Soal {currentIndex + 1}/{QUESTION_COUNT}
          </span>
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#9e2431] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-5">
        <div className="text-center space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
            聴解テスト • Kuis Mendengar
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
            Dengar &amp; Pilih Huruf Hiragana
          </h2>
        </div>

        <TimerBar timeLeft={timeLeft} totalTime={TIME_PER_QUESTION} />

        <div className="bg-[#f9eaed] rounded-3xl py-8 px-4 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#9e2431]/10 text-[#9e2431] flex items-center justify-center">
            <Headphones className="w-8 h-8" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => speakJapanese(currentQuestion.target.char, 0.9)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Putar Suara Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => speakJapanese(currentQuestion.target.char, 0.6)}
              title="Putar pelan (0.6×)"
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[#fffafb] ring-1 ring-[#e2c8ce] hover:bg-[#f0dce0] text-[#7d061d] font-semibold text-sm transition cursor-pointer"
            >
              <Snail className="w-4 h-4" />
              <span>Pelan</span>
            </button>
          </div>
          <p className="text-xs text-[#6f4e56]">
            Pilih huruf Hiragana yang sesuai dengan suara yang kamu dengar
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedChar === opt.char
            const isTarget = opt.char === currentQuestion.target.char

            let btnStyle = 'bg-[#f5e2e6] hover:bg-[#f0d2d9] text-[#9e2431]'
            if (feedback !== null) {
              if (isTarget) {
                btnStyle = 'bg-[#b83b4a] text-white shadow-md'
              } else if (isSelected) {
                btnStyle = 'bg-[#c83e37] text-white shadow-md'
              } else {
                btnStyle = 'bg-[#f5e2e6] text-[#9e7a82] opacity-60'
              }
            }

            return (
              <button
                key={opt.char}
                type="button"
                disabled={feedback !== null}
                onClick={() => handleAnswer(opt.char)}
                className={`py-5 rounded-2xl font-jp-serif text-4xl font-bold transition cursor-pointer ${btnStyle}`}
              >
                {opt.char}
              </button>
            )
          })}
        </div>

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

export default ListeningQuiz
