import { ArrowLeft, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { HIRAGANA_CHARS, HIRAGANA_WORDS, LEVEL_CONFIG, shuffleArray } from '../data/hiraganaData'
import { playCorrectSound, playWrongSound, speakJapanese } from '../utils/sound'
import RoundResult from './RoundResult'
import TimerBar from './TimerBar'

function generateWordQuestions() {
  const config = LEVEL_CONFIG[2]
  const selectedWords = shuffleArray(HIRAGANA_WORDS).slice(0, config.questionCount)

  return selectedWords.map((wordObj) => {
    const distractors = shuffleArray(
      HIRAGANA_CHARS.filter((c) => !wordObj.chars.includes(c.char)).map((c) => c.char),
    ).slice(0, 2)

    const tiles = shuffleArray([...wordObj.chars, ...distractors]).map((char, idx) => ({
      id: `${wordObj.word}-${idx}-${char}`,
      char,
    }))

    return { wordObj, tiles }
  })
}

function Level2Arrange({ onComplete, onNextLevel, onBackHome }) {
  const config = LEVEL_CONFIG[2]
  const [questions, setQuestions] = useState(() => generateWordQuestions())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedTileIds, setSelectedTileIds] = useState([])
  const [timeLeft, setTimeLeft] = useState(config.timePerQuestion)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [isFinished, setIsFinished] = useState(false)

  const currentQuestion = questions[currentIndex]

  const advanceQuestion = useCallback(
    (nextScore) => {
      if (currentIndex + 1 >= questions.length) {
        const passed = nextScore >= config.minScore
        setIsFinished(true)
        onComplete(2, nextScore, passed)
      } else {
        setCurrentIndex((prev) => prev + 1)
        setSelectedTileIds([])
        setTimeLeft(config.timePerQuestion)
        setFeedback(null)
      }
    },
    [config.minScore, config.timePerQuestion, currentIndex, onComplete, questions.length],
  )

  useEffect(() => {
    if (isFinished || feedback !== null) return undefined

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          playWrongSound()
          setMistakes((m) => m + 1)
          setFeedback({
            isCorrect: false,
            message: `Waktu Habis! Jawaban benar: "${currentQuestion.wordObj.word}" (${currentQuestion.wordObj.romaji})`,
          })
          window.setTimeout(() => {
            advanceQuestion(score)
          }, 1300)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [advanceQuestion, currentQuestion, feedback, isFinished, score])

  const selectedTiles = selectedTileIds
    .map((id) => currentQuestion.tiles.find((t) => t.id === id))
    .filter(Boolean)

  const assembledWord = selectedTiles.map((t) => t.char).join('')

  const handleTileClick = (tileId) => {
    if (feedback !== null || isFinished) return
    if (selectedTileIds.includes(tileId)) return
    setSelectedTileIds((prev) => [...prev, tileId])
  }

  const handleRemoveSelected = (tileId) => {
    if (feedback !== null || isFinished) return
    setSelectedTileIds((prev) => prev.filter((id) => id !== tileId))
  }

  const handleCheckAnswer = () => {
    if (feedback !== null || isFinished || selectedTiles.length === 0) return

    const isCorrect = assembledWord === currentQuestion.wordObj.word
    let nextScore = score
    let nextCorrect = correctCount
    let nextMistakes = mistakes

    if (isCorrect) {
      playCorrectSound()
      const earned = 150 + timeLeft * 5
      nextScore = score + earned
      nextCorrect = correctCount + 1
      setScore(nextScore)
      setCorrectCount(nextCorrect)
      setFeedback({
        isCorrect: true,
        message: `Benar! (正解) "${currentQuestion.wordObj.word}" = ${currentQuestion.wordObj.meaningId} (+${earned} poin)`,
      })
    } else {
      playWrongSound()
      nextMistakes = mistakes + 1
      setMistakes(nextMistakes)
      setFeedback({
        isCorrect: false,
        message: `Wrong! (不正解) Seharusnya: "${currentQuestion.wordObj.word}" (${currentQuestion.wordObj.romaji})`,
      })
    }

    window.setTimeout(() => {
      advanceQuestion(nextScore)
    }, 1300)
  }

  const handleRetry = () => {
    setQuestions(generateWordQuestions())
    setCurrentIndex(0)
    setSelectedTileIds([])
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
        hasNextLevel
        onRetry={handleRetry}
        onNextLevel={onNextLevel}
        onBackHome={onBackHome}
      />
    )
  }

  return (
    <div className="max-w-xl mx-auto space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-xs sm:text-sm font-semibold text-[#1f2430] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
          <span className="hidden sm:inline">ke Dojo</span>
        </button>
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#fffdf8] text-[#1d3557] shadow-sm">
            Kata {currentIndex + 1}/{questions.length}
          </span>
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#1d3557] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      <div className="bg-[#fffdf8] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(29,53,87,0.16)] space-y-4 sm:space-y-6">
        <div className="text-center space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
            {config.jpTitle}
          </p>
          <h2 className="text-xl font-bold text-[#1f2430]">{config.title}</h2>
        </div>

        <TimerBar timeLeft={timeLeft} totalTime={config.timePerQuestion} />

        {/* Translation Prompt */}
        <div className="bg-[#f6f1e7] rounded-3xl p-6 text-center space-y-2">
          <span className="inline-block text-xs font-medium text-[#5d6473] bg-[#fffdf8] px-3 py-1 rounded-full">
            Kategori: {currentQuestion.wordObj.category}
          </span>
          <p className="text-xs uppercase tracking-wider text-[#5d6473] pt-1">
            Terjemahan Bahasa Indonesia
          </p>
          <h3 className="text-3xl font-bold text-[#1d3557]">
            {currentQuestion.wordObj.meaningId}
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <p className="text-xs text-[#5d6473]">
              Susun {currentQuestion.wordObj.chars.length} huruf Hiragana di bawah ini
            </p>
            <button
              type="button"
              onClick={() => speakJapanese(currentQuestion.wordObj.word)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3f6a4f]/15 hover:bg-[#3f6a4f]/25 text-[#3f6a4f] text-xs font-semibold transition cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Dengar Kata</span>
            </button>
          </div>
        </div>

        {/* Answer Assembly Area */}
        <div className="min-h-[76px] rounded-2xl bg-[#f3ece0] p-3 flex flex-wrap items-center justify-center gap-2.5">
          {selectedTiles.length === 0 ? (
            <span className="text-sm text-[#8d93a1]">
              Klik huruf Hiragana di bawah untuk menyusun kata...
            </span>
          ) : (
            selectedTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                disabled={feedback !== null}
                onClick={() => handleRemoveSelected(tile.id)}
                className="font-jp-serif text-2xl font-bold w-13 h-13 rounded-xl bg-[#1d3557] text-white shadow-sm hover:bg-[#162842] transition cursor-pointer"
              >
                {tile.char}
              </button>
            ))
          )}
        </div>

        {/* Scrambled Hiragana Tiles */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {currentQuestion.tiles.map((tile) => {
            const isUsed = selectedTileIds.includes(tile.id)
            return (
              <button
                key={tile.id}
                type="button"
                disabled={isUsed || feedback !== null}
                onClick={() => handleTileClick(tile.id)}
                className={`font-jp-serif text-2xl font-bold w-14 h-14 rounded-2xl transition ${
                  isUsed
                    ? 'bg-[#e6dfd1] text-[#b4ab99] cursor-not-allowed'
                    : 'bg-[#fffdf8] text-[#1f2430] shadow-[0_6px_16px_-4px_rgba(31,36,48,0.14)] hover:-translate-y-0.5 hover:bg-[#f6f1e7] cursor-pointer'
                }`}
              >
                {tile.char}
              </button>
            )
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            type="button"
            disabled={feedback !== null || selectedTiles.length === 0}
            onClick={() => setSelectedTileIds([])}
            className="px-5 py-3 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] disabled:opacity-50 text-sm font-semibold text-[#1f2430] transition cursor-pointer"
          >
            Bersihkan
          </button>
          <button
            type="button"
            disabled={feedback !== null || selectedTiles.length === 0}
            onClick={handleCheckAnswer}
            className="flex-1 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] disabled:opacity-50 text-white font-semibold shadow-md transition cursor-pointer"
          >
            Periksa Jawaban
          </button>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 text-center text-sm font-semibold ${
              feedback.isCorrect
                ? 'bg-[#3f6a4f]/15 text-[#3f6a4f]'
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

export default Level2Arrange
