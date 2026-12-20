import { ArrowLeft, PenTool, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { DAKUTEN_CHARS, HIRAGANA_CHARS } from '../data/hiraganaData'
import { HIRAGANA_MNEMONICS } from '../data/hiraganaMnemonics'
import { speakJapanese } from '../utils/sound'

function GojuonChart({ onCompleteSection, onBackHome, onPracticeWrite }) {
  const [activeTab, setActiveTab] = useState('basic')
  const [selectedItem, setSelectedItem] = useState(HIRAGANA_CHARS[0])
  const [exploredChars, setExploredChars] = useState([])

  const items = activeTab === 'basic' ? HIRAGANA_CHARS : DAKUTEN_CHARS

  const handleSelect = (item) => {
    setSelectedItem(item)
    speakJapanese(item.char)

    if (!exploredChars.includes(item.char)) {
      const next = [...exploredChars, item.char]
      setExploredChars(next)
      if (next.length >= 10) {
        onCompleteSection?.()
      }
    }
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

        <div className="flex items-center gap-1.5 bg-[#fffafb] p-1 rounded-xl shadow-sm">
          <button
            type="button"
            onClick={() => {
              setActiveTab('basic')
              setSelectedItem(HIRAGANA_CHARS[0])
            }}
            className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'basic'
                ? 'bg-[#9e2431] text-white'
                : 'text-[#6f4e56] hover:bg-[#f9eaed]'
            }`}
          >
            46 Huruf Dasar
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('dakuten')
              setSelectedItem(DAKUTEN_CHARS[0])
            }}
            className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'dakuten'
                ? 'bg-[#c83e37] text-white'
                : 'text-[#6f4e56] hover:bg-[#f9eaed]'
            }`}
          >
            Dakuten (が〜ぽ)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Selected Character Detail */}
        <div className="lg:col-span-4 bg-[#fffafb] rounded-3xl p-6 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] text-center space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-[#f9eaed] text-xs font-semibold text-[#9e2431]">
            Kelompok: {selectedItem.group}
          </span>

          <div className="font-jp-serif text-8xl font-bold text-[#9e2431] py-2 select-none">
            {selectedItem.char}
          </div>

          <p className="text-3xl font-bold text-[#c83e37]">{selectedItem.romaji}</p>

          {HIRAGANA_MNEMONICS[selectedItem.char] ? (
            <p className="text-xs text-[#6f4e56] bg-[#f9eaed] rounded-2xl p-3.5 leading-relaxed">
              {HIRAGANA_MNEMONICS[selectedItem.char]}
            </p>
          ) : (
            <p className="text-xs text-[#6f4e56] bg-[#f9eaed] rounded-2xl p-3.5 leading-relaxed">
              Huruf turunan dengan tanda <em>dakuten</em> (゛) atau <em>handakuten</em> (゜) yang mengubah bunyi konsonan dasar.
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => speakJapanese(selectedItem.char)}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Dengar Suara</span>
            </button>

            {activeTab === 'basic' && (
              <button
                type="button"
                onClick={() => onPracticeWrite(selectedItem.char)}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <PenTool className="w-4 h-4" />
                <span>Latih Menulis</span>
              </button>
            )}
          </div>
        </div>

        {/* Character Grid */}
        <div className="lg:col-span-8 bg-[#fffafb] rounded-3xl p-5 sm:p-6 shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#c83e37]">
              五十音図 • Tabel Hiragana Interaktif
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
              {activeTab === 'basic' ? 'Peta 46 Huruf Dasar (Gojūon)' : 'Huruf Dakuten & Handakuten'}
            </h2>
            <p className="text-xs text-[#6f4e56]">
              Klik huruf mana saja untuk langsung mendengar pelafalannya (pelajari minimal 10 huruf untuk menyelesaikan bagian ini: <strong>{Math.min(10, exploredChars.length)}/10</strong>).
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
            {items.map((item) => {
              const isSelected = selectedItem.char === item.char
              return (
                <button
                  key={item.char}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className={`py-2.5 sm:py-3 rounded-2xl flex flex-col items-center justify-center transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#c83e37] text-white shadow-md scale-[1.03]'
                      : 'bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                  }`}
                >
                  <span className="font-jp-serif text-xl sm:text-2xl font-bold leading-none">
                    {item.char}
                  </span>
                  <span
                    className={`text-[10px] sm:text-xs mt-1 font-medium ${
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

export default GojuonChart
