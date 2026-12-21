import { ArrowLeft, Check, Layers, RotateCcw, Shuffle, Volume2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { HIRAGANA_CHARS, HIRAGANA_WORDS, shuffleArray } from '../data/hiraganaData'
import { playFeedbackWithSpeech } from '../utils/sound'

const GROUP_FILTERS = [
  { id: 'Semua', label: 'Semua (46)' },
  { id: 'Kosakata', label: 'Kosakata (>1 Huruf)' },
  { id: 'Campuran', label: 'Huruf + Kata' },
  { id: 'Vokal', label: 'Vokal' },
  { id: 'K', label: 'K' },
  { id: 'S', label: 'S' },
  { id: 'T', label: 'T' },
  { id: 'N', label: 'N' },
  { id: 'H-W', label: 'H–W' },
]

interface MatchingItem {
  char: string
  romaji: string
  meaningId?: string
  isWord?: boolean
}

function getPoolByFilter(filterId: string): MatchingItem[] {
  const wordPool: MatchingItem[] = HIRAGANA_WORDS.map((w) => ({
    char: w.word,
    romaji: w.romaji,
    meaningId: w.meaningId,
    isWord: true,
  }))

  if (filterId === 'Kosakata') return wordPool
  if (filterId === 'Campuran') return [...HIRAGANA_CHARS, ...wordPool]
  if (filterId === 'Semua') return HIRAGANA_CHARS
  if (filterId === 'H-W') {
    return HIRAGANA_CHARS.filter((c) => ['H', 'M', 'Y', 'R', 'W', 'N-'].includes(c.group))
  }
  return HIRAGANA_CHARS.filter((c) => c.group === filterId)
}

function createRound(filterId) {
  const pool = getPoolByFilter(filterId)
  const pairCount = Math.min(6, pool.length)
  const chosen = shuffleArray(pool).slice(0, pairCount)
  return {
    leftItems: shuffleArray(chosen),
    rightItems: shuffleArray(chosen),
    totalPairs: pairCount,
  }
}

function MatchingGame({
  onCompleteSection,
  onRecordMistake,
  onClearMistake,
  onAddScore,
  onBackHome,
}) {
  const [groupFilter, setGroupFilter] = useState('Semua')
  const [round, setRound] = useState(() => createRound('Semua'))
  const [selectedLeft, setSelectedLeft] = useState(null)
  const [selectedRight, setSelectedRight] = useState(null)
  const [matchedChars, setMatchedChars] = useState([])
  const [wrongPair, setWrongPair] = useState(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [roundsCleared, setRoundsCleared] = useState(0)

  const startNewRound = useCallback((nextFilter = groupFilter) => {
    setRound(createRound(nextFilter))
    setSelectedLeft(null)
    setSelectedRight(null)
    setMatchedChars([])
    setWrongPair(null)
  }, [groupFilter])

  const handleFilterChange = (nextFilter) => {
    setGroupFilter(nextFilter)
    startNewRound(nextFilter)
  }

  const evaluatePair = useCallback(
    (leftItem, rightItem) => {
      const isMatch = leftItem.char === rightItem.char
      if (isMatch) {
        playFeedbackWithSpeech(true, leftItem.char)
        if (!leftItem.isWord) {
          onClearMistake(leftItem.char)
        }

        const nextCombo = combo + 1
        const earned = 50 + nextCombo * 10
        setCombo(nextCombo)
        setScore((s) => s + earned)
        onAddScore(earned)

        const nextMatched = [...matchedChars, leftItem.char]
        setMatchedChars(nextMatched)
        setSelectedLeft(null)
        setSelectedRight(null)

        if (nextMatched.length >= round.totalPairs) {
          setRoundsCleared((r) => r + 1)
          onCompleteSection?.()
        }
      } else {
        playFeedbackWithSpeech(false, leftItem.char)
        if (!leftItem.isWord) {
          onRecordMistake(leftItem.char)
        }
        setCombo(0)
        setMistakes((m) => m + 1)
        setWrongPair({ left: leftItem.char, right: rightItem.romaji })

        window.setTimeout(() => {
          setWrongPair(null)
          setSelectedLeft(null)
          setSelectedRight(null)
        }, 650)
      }
    },
    [combo, matchedChars, onAddScore, onClearMistake, onCompleteSection, onRecordMistake, round.totalPairs],
  )

  const handleSelectLeft = (item) => {
    setSelectedLeft(item)
    if (selectedRight) {
      evaluatePair(item, selectedRight)
    }
  }

  const handleSelectRight = (item) => {
    setSelectedRight(item)
    if (selectedLeft) {
      evaluatePair(selectedLeft, item)
    }
  }

  const isRoundComplete = matchedChars.length >= round.totalPairs

  return (
    <div className="page-container space-y-4 sm:space-y-6">
      {/* Top Bar */}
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
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#fffafb] text-[#b83b4a] shadow-sm">
            Combo ×{combo}
          </span>
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#9e2431] text-white shadow-sm">
            Skor: {score}
          </span>
        </div>
      </div>

      {/* Group Filters */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {GROUP_FILTERS.map((grp) => (
          <button
            key={grp.id}
            type="button"
            onClick={() => handleFilterChange(grp.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              groupFilter === grp.id
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'bg-[#fffafb] text-[#6f4e56] hover:bg-[#f2d6dc]'
            }`}
          >
            {grp.label}
          </button>
        ))}
      </div>

      {/* Main Matching Board */}
      <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
              組み合わせ • Cocokkan Pasangan
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
              Bentuk Huruf &amp; Cara Baca
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#f9eaed] text-xs font-semibold text-[#9e2431]">
              <Layers className="w-3.5 h-3.5" />
              <span>{matchedChars.length}/{round.totalPairs}</span>
            </span>
            <button
              type="button"
              onClick={() => startNewRound(groupFilter)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs font-semibold text-[#2b171b] transition cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Acak</span>
            </button>
          </div>
        </div>

        <p className="text-xs text-[#6f4e56]">
          Pilih satu huruf Hiragana di kiri dan cara bacanya di kanan secara berpasangan.
        </p>

        {isRoundComplete ? (
          <div className="bg-[#f9eaed] rounded-3xl p-6 sm:p-8 text-center space-y-5">
            <div className="w-20 h-20 mx-auto rounded-full bg-[#b83b4a] text-white flex items-center justify-center shadow-md">
              <Check className="w-10 h-10" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-[#2b171b]">
                Ronde {roundsCleared} Selesai!
              </h3>
              <p className="text-sm text-[#6f4e56]">
                Total Skor: <strong className="text-[#9e2431]">{score}</strong> • Kesalahan:{' '}
                <strong className="text-[#c83e37]">{mistakes}</strong>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => startNewRound(groupFilter)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Main Ronde Baru</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="px-6 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-semibold text-sm transition cursor-pointer"
              >
                Kembali ke Dojo
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5">
            {/* Left Column: Hiragana Shape */}
            <div className="space-y-2.5 sm:space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-center text-[#6f4e56]">
                Bentuk Hiragana
              </p>
              {round.leftItems.map((item) => {
                const isMatched = matchedChars.includes(item.char)
                const isSelected = selectedLeft?.char === item.char
                const isWrong = wrongPair?.left === item.char

                let cardStyle = 'bg-[#f9eaed] hover:bg-[#f4d9df] text-[#9e2431]'
                if (isMatched) {
                  cardStyle = 'bg-[#b83b4a]/15 text-[#b83b4a] opacity-60 cursor-default'
                } else if (isWrong) {
                  cardStyle = 'bg-[#c83e37] text-white shadow-md'
                } else if (isSelected) {
                  cardStyle = 'bg-[#9e2431] text-white shadow-md scale-[1.02]'
                }

                return (
                  <button
                    key={item.char}
                    type="button"
                    disabled={isMatched || Boolean(wrongPair)}
                    onClick={() => handleSelectLeft(item)}
                    className={`w-full py-3.5 sm:py-4 px-4 rounded-2xl flex items-center justify-between transition cursor-pointer ${cardStyle}`}
                  >
                    <span
                      className={`font-jp-serif font-bold leading-none mx-auto ${
                        item.isWord ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                      }`}
                    >
                      {item.char}
                    </span>
                    {isMatched && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                )
              })}
            </div>

            {/* Right Column: Romaji Reading */}
            <div className="space-y-2.5 sm:space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-center text-[#6f4e56]">
                Cara Baca
              </p>
              {round.rightItems.map((item) => {
                const isMatched = matchedChars.includes(item.char)
                const isSelected = selectedRight?.char === item.char
                const isWrong = wrongPair?.right === item.romaji

                let cardStyle = 'bg-[#f9eaed] hover:bg-[#f4d9df] text-[#2b171b]'
                if (isMatched) {
                  cardStyle = 'bg-[#b83b4a]/15 text-[#b83b4a] opacity-60 cursor-default'
                } else if (isWrong) {
                  cardStyle = 'bg-[#c83e37] text-white shadow-md'
                } else if (isSelected) {
                  cardStyle = 'bg-[#c83e37] text-white shadow-md scale-[1.02]'
                }

                return (
                  <button
                    key={`${item.char}-${item.romaji}`}
                    type="button"
                    disabled={isMatched || Boolean(wrongPair)}
                    onClick={() => handleSelectRight(item)}
                    className={`w-full py-3.5 sm:py-4 px-4 rounded-2xl flex items-center justify-between transition cursor-pointer ${cardStyle}`}
                  >
                    <div className="mx-auto text-center">
                      <span className="block text-base sm:text-lg font-bold tracking-wide">
                        {item.romaji}
                      </span>
                      {item.meaningId && (
                        <span className="block text-[11px] opacity-80">{item.meaningId}</span>
                      )}
                    </div>
                    {!isMatched && (
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 opacity-40 ${isSelected ? 'text-white opacity-90' : ''}`}
                      />
                    )}
                    {isMatched && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default MatchingGame
