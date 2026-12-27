import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  PenTool,
  RotateCw,
  Share2,
  Shuffle,
  Snail,
  Volume2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { HIRAGANA_CHARS } from '../data/hiraganaData'
import { HIRAGANA_MNEMONICS } from '../data/hiraganaMnemonics'
import { shareWordCard } from '../utils/shareCard'
import { speakJapanese } from '../utils/sound'

const GROUPS = ['Semua', 'Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W']


function Flashcards({
  onCompleteSection,
  onBackHome,
  onPracticeWrite,
  enableSlowAudio = true,
  enableWordShare = true,
}: {
  onCompleteSection?: () => void
  onBackHome: () => void
  onPracticeWrite: (char: string) => void
  enableSlowAudio?: boolean
  enableWordShare?: boolean
}) {
  const [selectedGroup, setSelectedGroup] = useState('Semua')
  const [cardIndex, setCardIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [studiedChars, setStudiedChars] = useState([])

  const filteredChars = useMemo(() => {
    if (selectedGroup === 'Semua') return HIRAGANA_CHARS
    return HIRAGANA_CHARS.filter((item) => item.group.startsWith(selectedGroup))
  }, [selectedGroup])

  const safeIndex = cardIndex < filteredChars.length ? cardIndex : 0
  const current = filteredChars[safeIndex] ?? HIRAGANA_CHARS[0]

  const handleGroupChange = (group) => {
    setSelectedGroup(group)
    setCardIndex(0)
    setIsFlipped(false)
  }

  const handlePrev = () => {
    setIsFlipped(false)
    setCardIndex((prev) => (prev - 1 + filteredChars.length) % filteredChars.length)
  }

  const handleNext = () => {
    setIsFlipped(false)
    setCardIndex((prev) => (prev + 1) % filteredChars.length)
  }

  const handleRandom = () => {
    setIsFlipped(false)
    const nextIdx = Math.floor(Math.random() * filteredChars.length)
    setCardIndex(nextIdx)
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

        <button
          type="button"
          onClick={handleRandom}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-xs sm:text-sm font-semibold text-white shadow-sm transition cursor-pointer"
        >
          <Shuffle className="w-4 h-4" />
          <span>Acak Kartu</span>
        </button>
      </div>

      {/* Group Filter Pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {GROUPS.map((grp) => (
          <button
            key={grp}
            type="button"
            onClick={() => handleGroupChange(grp)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${selectedGroup === grp
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'bg-[#fffafb] text-[#6f4e56] hover:bg-[#f2d6dc]'
              }`}
          >
            {grp}
          </button>
        ))}
      </div>

      {/* Flashcard */}
      <div className="bg-[#fffafb] rounded-3xl p-5 sm:p-10 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-5 sm:space-y-6 text-center">
        <div className="flex items-center justify-between text-xs font-semibold text-[#6f4e56]">
          <span className="px-3 py-1 rounded-full bg-[#f9eaed] text-[#9e2431]">
            Kelompok: {current.group}
          </span>
          <span>
            Dipelajari: {Math.min(10, studiedChars.length)}/10 • Kartu {safeIndex + 1}/{filteredChars.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsFlipped((prev) => {
              const nextFlipped = !prev
              if (nextFlipped && !studiedChars.includes(current.char)) {
                const nextStudied = [...studiedChars, current.char]
                setStudiedChars(nextStudied)
                if (nextStudied.length >= 10) {
                  onCompleteSection?.()
                }
              }
              return nextFlipped
            })
          }}
          className="w-full rounded-3xl bg-[#f9eaed] hover:bg-[#f0e9db] p-8 sm:p-10 transition cursor-pointer space-y-4"
        >
          {!isFlipped ? (
            <div className="space-y-3">
              <div className="font-jp-serif text-7xl sm:text-9xl font-bold text-[#9e2431] select-none">
                {current.char}
              </div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6f4e56]">
                <RotateCw className="w-3.5 h-3.5" />
                <span>Klik kartu untuk lihat bacaan &amp; cara mengingat</span>
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-4">
                <span className="font-jp-serif text-6xl font-bold text-[#9e2431]">
                  {current.char}
                </span>
                <span className="text-4xl font-bold text-[#c83e37]">
                  {current.romaji}
                </span>
              </div>
              <div className="bg-[#fffafb] rounded-2xl p-4 text-sm text-[#2b171b] leading-relaxed">
                <p className="text-xs font-bold uppercase tracking-wider text-[#c83e37] mb-1">
                  Cara Mudah Mengingat
                </p>
                <p>{HIRAGANA_MNEMONICS[current.char]}</p>
              </div>
            </div>
          )}
        </button>

        {/* Audio & Practice Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => speakJapanese(current.char, 0.9)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Dengar Suara</span>
          </button>

          {enableSlowAudio && (
            <button
              type="button"
              onClick={() => speakJapanese(current.char, 0.6)}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-[#f9eaed] hover:bg-[#f0dce0] text-[#7d061d] text-sm font-semibold transition cursor-pointer"
              title="Putar pelan (0.6×)"
            >
              <Snail className="w-4 h-4" />
              <span>Pelan</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onPracticeWrite(current.char)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <PenTool className="w-4 h-4" />
            <span>Latih Menulis</span>
          </button>

          {enableWordShare && (
            <button
              type="button"
              onClick={() =>
                shareWordCard({
                  expression: current.char,
                  reading: current.romaji,
                  meaning: HIRAGANA_MNEMONICS[current.char] || `Kelompok ${current.group}`,
                  group: current.group,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-[#fffafb] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed] text-[#2b171b] text-sm font-semibold transition cursor-pointer"
              title="Bagikan kartu"
            >
              <Share2 className="w-4 h-4" />
              <span>Bagikan</span>
            </button>
          )}
        </div>

        {/* Prev / Next */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={handlePrev}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-sm font-semibold text-[#2b171b] transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-sm font-semibold text-white shadow-sm transition cursor-pointer"
          >
            <span>Berikutnya</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default Flashcards
