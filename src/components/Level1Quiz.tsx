import { ArrowLeft, Check, Lock, Play, RotateCcw, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  HIRAGANA_CHARS,
  LEVEL1_STAGES,
  LEVEL_CONFIG,
  shuffleArray,
} from '../data/hiraganaData'
import { playFeedbackWithSpeech, speakJapanese } from '../utils/sound'
import TimerBar from './TimerBar'

function generateStageQuestions(stage, customChars = null) {
  const pool =
    customChars && customChars.length > 0
      ? HIRAGANA_CHARS.filter((item) => customChars.includes(item.char))
      : HIRAGANA_CHARS.filter((item) => stage.groups.includes(item.group))

  const selected = shuffleArray(pool).slice(0, Math.min(stage.questionCount, pool.length))

  return selected.map((target) => {
    const distractorSource =
      pool.length >= 4
        ? pool.filter((item) => item.romaji !== target.romaji)
        : HIRAGANA_CHARS.filter((item) => item.romaji !== target.romaji)

    const distractors = shuffleArray(distractorSource).slice(0, 3)
    const options = shuffleArray([target, ...distractors])
    return { target, options }
  })
}

function Level1Quiz({
  progress,
  initialWeakMode = false,
  onStageComplete,
  onRecordMistake,
  onClearMistake,
  onNextLevel,
  onBackHome,
}) {
  const config = LEVEL_CONFIG[1]
  const weakList = Object.keys(progress.weakChars || {})

  const [activeStage, setActiveStage] = useState<any>(() => {
    if (initialWeakMode && weakList.length > 0) {
      return {
        id: 'weak',
        type: 'review',
        title: 'Latih Huruf Lemah',
        subtitle: 'Fokus mengulang huruf yang pernah salah',
        groups: [],
        questionCount: weakList.length,
      }
    }
    return null
  })
  const [questions, setQuestions] = useState(() =>
    initialWeakMode && weakList.length > 0
      ? generateStageQuestions({ questionCount: weakList.length }, weakList)
      : [],
  )
  const [currentIndex, setCurrentIndex] = useState(0)
  const [timeLeft, setTimeLeft] = useState(config.timePerQuestion)
  const [score, setScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [selectedRomaji, setSelectedRomaji] = useState(null)
  const [isFinished, setIsFinished] = useState(false)

  const startStage = (stage) => {
    setActiveStage(stage)
    setQuestions(generateStageQuestions(stage))
    setCurrentIndex(0)
    setTimeLeft(config.timePerQuestion)
    setScore(0)
    setCorrectCount(0)
    setMistakes(0)
    setFeedback(null)
    setSelectedRomaji(null)
    setIsFinished(false)
  }

  const currentQuestion = questions[currentIndex]

  const advanceQuestion = useCallback(
    (nextScore, nextMistakes) => {
      if (currentIndex + 1 >= questions.length) {
        const passed = nextMistakes === 0
        setIsFinished(true)
        if (activeStage && activeStage.id !== 'weak') {
          onStageComplete(activeStage.id, LEVEL1_STAGES.length, nextScore, passed)
        }
      } else {
        setCurrentIndex((prev) => prev + 1)
        setTimeLeft(config.timePerQuestion)
        setFeedback(null)
        setSelectedRomaji(null)
      }
    },
    [activeStage, config.timePerQuestion, currentIndex, onStageComplete, questions.length],
  )

  useEffect(() => {
    if (!activeStage || isFinished || feedback !== null) return undefined

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval)
          playFeedbackWithSpeech(false, currentQuestion.target.char)
          onRecordMistake(currentQuestion.target.char)
          const nextMistakes = mistakes + 1
          setMistakes(nextMistakes)
          setFeedback({
            isCorrect: false,
            message: `Waktu Habis! Jawaban benar: "${currentQuestion.target.romaji}"`,
          })
          window.setTimeout(() => {
            advanceQuestion(score, nextMistakes)
          }, 1450)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [activeStage, advanceQuestion, currentQuestion, feedback, isFinished, mistakes, onRecordMistake, score])

  const handleAnswer = (romaji) => {
    if (feedback !== null || isFinished) return

    setSelectedRomaji(romaji)
    const isCorrect = romaji === currentQuestion.target.romaji

    let nextScore = score
    let nextCorrect = correctCount
    let nextMistakes = mistakes

    if (isCorrect) {
      playFeedbackWithSpeech(true, currentQuestion.target.char)
      onClearMistake(currentQuestion.target.char)
      const earned = 100 + timeLeft * 10
      nextScore = score + earned
      nextCorrect = correctCount + 1
      setScore(nextScore)
      setCorrectCount(nextCorrect)
      setFeedback({
        isCorrect: true,
        message: `Benar! (正解) +${earned} poin`,
      })
    } else {
      playFeedbackWithSpeech(false, currentQuestion.target.char)
      onRecordMistake(currentQuestion.target.char)
      nextMistakes = mistakes + 1
      setMistakes(nextMistakes)
      setFeedback({
        isCorrect: false,
        message: `Wrong! (不正解) Jawaban: "${currentQuestion.target.romaji}"`,
      })
    }

    window.setTimeout(() => {
      advanceQuestion(nextScore, nextMistakes)
    }, 1350)
  }

  // Stage Selection Map
  if (!activeStage) {
    return (
      <div className="page-container space-y-5 sm:space-y-6">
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

          <span className="px-3 py-1.5 rounded-full bg-[#fffafb] text-xs font-semibold text-[#9e2431] shadow-sm">
            Tahap Terbuka: {progress.unlockedStage} / {LEVEL1_STAGES.length}
          </span>
        </div>

        <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
              {config.jpTitle} • Belajar Bertahap
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#2b171b]">{config.title}</h2>
            <p className="text-xs sm:text-sm text-[#6f4e56]">
              Selesaikan tiap bagian <strong>2 kali berturut-turut tanpa salah</strong> (0 kesalahan) agar benar-benar ingat dan membuka tahap berikutnya.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {LEVEL1_STAGES.map((stage) => {
              const isUnlocked = stage.id <= progress.unlockedStage
              const isCompleted = progress.completedStages.includes(stage.id)
              const streak = isCompleted ? 2 : (progress.stageStreaks?.[stage.id] ?? 0)
              const isReview = stage.type === 'review'

              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => startStage(stage)}
                  className={`text-left rounded-2xl p-4 flex flex-col justify-between gap-3 transition ${
                    !isUnlocked
                      ? 'bg-[#f2dde2]/70 opacity-70 cursor-not-allowed'
                      : isReview
                        ? 'bg-[#9e2431] text-white shadow-md hover:-translate-y-0.5 cursor-pointer'
                        : 'bg-[#f9eaed] hover:bg-[#f4d9df] text-[#2b171b] hover:-translate-y-0.5 cursor-pointer'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          !isUnlocked
                            ? 'bg-[#e5c1c9] text-[#6f4e56]'
                            : isReview
                              ? 'bg-[#c83e37] text-white'
                              : 'bg-[#fffafb] text-[#c83e37]'
                        }`}
                      >
                        {isReview && <RotateCcw className="w-3 h-3" />}
                        <span>{isReview ? 'Mengingat' : `Tahap ${stage.id}`}</span>
                      </span>

                      {isCompleted ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#b83b4a] text-white">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : !isUnlocked ? (
                        <Lock className="w-4 h-4 text-[#6d7380]" />
                      ) : (
                        <Play className={`w-4 h-4 ${isReview ? 'text-white' : 'text-[#c83e37]'}`} />
                      )}
                    </div>

                    <h3 className="font-bold text-sm sm:text-base">{stage.title}</h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isReview && isUnlocked ? 'text-[#f9d7de]' : 'text-[#6f4e56]'
                      }`}
                    >
                      {stage.subtitle}
                    </p>
                  </div>

                  <div
                    className={`flex items-center justify-between text-[11px] font-semibold ${
                      isReview && isUnlocked ? 'text-[#e79ca8]' : 'text-[#9e2431]'
                    }`}
                  >
                    <span>{stage.questionCount} soal acak</span>
                    <span>
                      {isUnlocked ? `${streak}/2 berturut-turut` : 'Terkunci'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // Stage Finished Result
  if (isFinished) {
    const passed = mistakes === 0
    const isWeakMode = activeStage.id === 'weak'
    const currentStreak = isWeakMode
      ? passed
        ? 2
        : 0
      : progress.completedStages.includes(activeStage.id)
        ? 2
        : (progress.stageStreaks?.[activeStage.id] ?? 0)
    const stageMastered = passed && currentStreak >= 2
    const nextStageObj = !isWeakMode
      ? LEVEL1_STAGES.find((s) => s.id === activeStage.id + 1)
      : null
    const isFinalStage = !isWeakMode && activeStage.id >= LEVEL1_STAGES.length

    return (
      <div className="max-w-2xl mx-auto bg-[#fffafb] rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.18)] text-center space-y-6">
        <div className="flex justify-center">
          <div
            className={`w-24 h-24 rounded-full flex flex-col items-center justify-center shadow-md ${
              passed ? 'bg-[#b83b4a] text-[#fffafb]' : 'bg-[#c83e37] text-[#fffafb]'
            }`}
          >
            <span className="font-jp-serif text-2xl font-bold leading-none">
              {stageMastered ? '合格' : passed ? '1/2' : '再戦'}
            </span>
            <span className="text-[11px] uppercase tracking-widest mt-1 opacity-90">
              {stageMastered ? 'Lulus 2×' : passed ? '1 Lagi' : 'Coba Lagi'}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
            {activeStage.title}
          </p>
          <h2 className="text-2xl font-bold text-[#2b171b]">
            {stageMastered
              ? 'Tahap Dikuasai (2/2)!'
              : passed
                ? 'Bagus! Baru 1/2 Berturut-turut'
                : 'Ada Kesalahan (Reset 0/2)'}
          </h2>
          <p className="text-sm text-[#6f4e56]">
            {stageMastered
              ? isFinalStage
                ? 'Luar biasa! Semua tahap Hiragana lulus 2× berturut-turut. Level 2 (Susun Kata) sekarang terbuka!'
                : `Mantap! Lulus 2 kali berturut-turut tanpa salah. "${nextStageObj?.title}" sekarang terbuka.`
              : passed
                ? 'Selesaikan 1 kali lagi tanpa salah secara berturut-turut untuk membuka tahap berikutnya!'
                : 'Untuk lanjut, tahap ini harus diselesaikan tanpa salah 2 kali berturut-turut. Hitungan diulang dari 0/2.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 bg-[#f9eaed] rounded-2xl p-4">
          <div>
            <p className="text-xs text-[#6f4e56]">Skor</p>
            <p className="text-xl font-bold text-[#9e2431]">{score}</p>
          </div>
          <div>
            <p className="text-xs text-[#6f4e56]">Benar</p>
            <p className="text-xl font-bold text-[#b83b4a]">
              {correctCount}/{questions.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6f4e56]">Salah</p>
            <p className="text-xl font-bold text-[#c83e37]">{mistakes}</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={() => startStage(activeStage)}
            className={`flex-1 py-3 px-4 rounded-xl text-sm font-semibold transition cursor-pointer ${
              passed && !stageMastered
                ? 'bg-[#c83e37] hover:bg-[#b0342e] text-white shadow-md'
                : 'bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b]'
            }`}
          >
            {passed && !stageMastered ? 'Main Lagi (Kejar 2/2)' : 'Main Ulang'}
          </button>

          {stageMastered && nextStageObj && (
            <button
              type="button"
              onClick={() => startStage(nextStageObj)}
              className="flex-1 py-3 px-4 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white text-sm font-semibold shadow-md transition cursor-pointer"
            >
              Lanjut Tahap {nextStageObj.id}
            </button>
          )}

          {stageMastered && isFinalStage && (
            <button
              type="button"
              onClick={onNextLevel}
              className="flex-1 py-3 px-4 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white text-sm font-semibold shadow-md transition cursor-pointer"
            >
              Lanjut Level 2
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveStage(null)}
            className="flex-1 py-3 px-4 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-sm font-semibold transition cursor-pointer"
          >
            Daftar Tahap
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
          onClick={() => setActiveStage(null)}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs sm:text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Tahap</span>
        </button>
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#fffafb] text-[#9e2431] shadow-sm">
            Soal {currentIndex + 1}/{questions.length}
          </span>
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#9e2431] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-4 sm:space-y-6">
        <div className="text-center space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
            {activeStage.type === 'review' ? '復習 • Mengingat' : `段階 ${activeStage.id} • Belajar`}
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">{activeStage.title}</h2>
        </div>

        <TimerBar timeLeft={timeLeft} totalTime={config.timePerQuestion} />

        {/* Hiragana Character Card */}
        <div className="bg-[#f9eaed] rounded-3xl py-6 sm:py-10 px-4 sm:px-6 text-center space-y-2">
          <span className="inline-block text-xs font-medium text-[#6f4e56] bg-[#fffafb] px-3 py-1 rounded-full">
            Kelompok: {currentQuestion.target.group}
          </span>
          <div className="font-jp-serif text-7xl sm:text-9xl font-bold text-[#9e2431] select-none py-1 sm:py-2">
            {currentQuestion.target.char}
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
            <p className="text-xs text-[#6f4e56]">Pilih bacaan romaji yang tepat</p>
            <button
              type="button"
              onClick={() => speakJapanese(currentQuestion.target.char)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#b83b4a]/15 hover:bg-[#b83b4a]/25 text-[#b83b4a] text-xs font-semibold transition cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Dengar</span>
            </button>
          </div>
        </div>

        {/* Options */}
        <div className="grid grid-cols-2 gap-3.5">
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedRomaji === opt.romaji
            const isTarget = opt.romaji === currentQuestion.target.romaji

            let btnStyle = 'bg-[#f5e2e6] hover:bg-[#f0d2d9] text-[#2b171b]'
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
                key={opt.romaji}
                type="button"
                disabled={feedback !== null}
                onClick={() => handleAnswer(opt.romaji)}
                className={`py-4 rounded-2xl text-xl font-bold tracking-wide transition cursor-pointer ${btnStyle}`}
              >
                {opt.romaji}
              </button>
            )
          })}
        </div>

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

export default Level1Quiz
