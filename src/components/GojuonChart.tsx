import { ArrowLeft, PenTool, Play, Snail, Volume2, Zap } from 'lucide-react'
import { useState } from 'react'
import { DAKUTEN_CHARS, HIRAGANA_CHARS, HIRAGANA_WORDS, KATAKANA_CHARS } from '../data/hiraganaData'
import { HIRAGANA_MNEMONICS } from '../data/hiraganaMnemonics'
import { loadCharMastery } from '../utils/charMastery'
import { speakJapanese } from '../utils/sound'

function vowelColForRomaji(rawRomaji) {
  const r = String(rawRomaji || '').trim().toLowerCase()
  if (r === 'n' || r === 'nn') return 0
  if (!r) return -1
  const last = r[r.length - 1]
  if (last === 'a') return 0
  if (last === 'i') return 1
  if (last === 'u') return 2
  if (last === 'e') return 3
  if (last === 'o') return 4
  return -1
}

function buildGojuonSlots(items) {
  if (!Array.isArray(items) || items.length === 0) return []
  const grouped = new Map()
  for (const item of items) {
    const key = String(item.group || '_').trim() || '_'
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(item)
  }

  const slots = []
  for (const rowItems of grouped.values()) {
    let row = [null, null, null, null, null]
    for (const item of rowItems) {
      let col = vowelColForRomaji(item.romaji)
      if (col < 0 || col > 4 || row[col] !== null) {
        col = row.indexOf(null)
      }
      if (col === -1) {
        slots.push(...row)
        row = [null, null, null, null, null]
        const pref = vowelColForRomaji(item.romaji)
        col = pref >= 0 && pref < 5 ? pref : 0
      }
      row[col] = item
    }
    slots.push(...row)
  }
  return slots
}

function statusForMastery(mastery) {
  if (mastery >= 100) return 'mastered'
  if (mastery > 0 && mastery < 40) return 'review'
  if (mastery >= 40) return 'learning'
  return 'new'
}

const STATUS_STYLE = {
  new: {
    border: 'border-[#dfbfbe]/70',
    dot: 'bg-[#dfbfbe]',
    bar: 'bg-[#dfbfbe]',
    countCls: 'text-[#584141]',
  },
  learning: {
    border: 'border-[#8e4b4c]/70',
    dot: 'bg-[#8e4b4c]',
    bar: 'bg-[#8e4b4c]',
    countCls: 'text-[#8e4b4c]',
  },
  review: {
    border: 'border-[#ba1a1a]/70',
    dot: 'bg-[#ba1a1a]',
    bar: 'bg-[#ba1a1a]',
    countCls: 'text-[#ba1a1a]',
  },
  mastered: {
    border: 'border-[#004441] border-[1.5px]',
    dot: 'bg-[#004441]',
    bar: 'bg-[#004441]',
    countCls: 'text-[#004441]',
  },
}

function GojuonChart({
  playerKey = 'dojo-guest',
  onCompleteSection,
  onBackHome,
  onPracticeWrite,
  onStartCharacterLesson,
}) {
  const katakanaBasic = KATAKANA_CHARS.filter((c) => !c.isDakuten)
  const katakanaDakuten = KATAKANA_CHARS.filter((c) => Boolean(c.isDakuten))
  const hasKatakana = KATAKANA_CHARS.length > 0
  const hiraganaTotal = HIRAGANA_CHARS.length + DAKUTEN_CHARS.length
  const katakanaTotal = KATAKANA_CHARS.length

  const [scriptMode, setScriptMode] = useState('hiragana')
  const [categoryMode, setCategoryMode] = useState('gojuon')
  const [statusFilter, setStatusFilter] = useState(null)
  const [selectedItem, setSelectedItem] = useState(HIRAGANA_CHARS[0])
  const [exploredChars, setExploredChars] = useState([])
  const [masteryMap] = useState(() => loadCharMastery(playerKey))

  const basicItems = scriptMode === 'katakana' ? katakanaBasic : HIRAGANA_CHARS
  const dakutenItems = scriptMode === 'katakana' ? katakanaDakuten : DAKUTEN_CHARS
  const items =
    categoryMode === 'dakuten' && dakutenItems.length > 0 ? dakutenItems : basicItems

  let newCount = 0
  let learningCount = 0
  let reviewCount = 0
  let masteredCount = 0
  for (const c of items) {
    const st = statusForMastery(masteryMap[c.char] ?? 0)
    if (st === 'mastered') masteredCount++
    else if (st === 'review') reviewCount++
    else if (st === 'learning') learningCount++
    else newCount++
  }

  const progressPct =
    items.length > 0 ? Math.max(3, Math.round((masteredCount / items.length) * 100)) : 0

  const gridSlots = statusFilter
    ? items.filter((c) => statusForMastery(masteryMap[c.char] ?? 0) === statusFilter)
    : buildGojuonSlots(items)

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

  const switchScript = (nextScript) => {
    setScriptMode(nextScript)
    setStatusFilter(null)
    const nextBasic = nextScript === 'katakana' ? katakanaBasic : HIRAGANA_CHARS
    const nextDakuten = nextScript === 'katakana' ? katakanaDakuten : DAKUTEN_CHARS
    const nextList =
      categoryMode === 'dakuten' && nextDakuten.length > 0 ? nextDakuten : nextBasic
    if (categoryMode === 'dakuten' && nextDakuten.length === 0) setCategoryMode('gojuon')
    if (nextList[0]) setSelectedItem(nextList[0])
  }

  const switchCategory = (nextCat) => {
    setCategoryMode(nextCat)
    setStatusFilter(null)
    const nextList = nextCat === 'dakuten' ? dakutenItems : basicItems
    if (nextList[0]) setSelectedItem(nextList[0])
  }

  const heroTitle =
    scriptMode === 'katakana'
      ? categoryMode === 'dakuten'
        ? 'Yuk, belajar Dakuten Katakana!'
        : 'Yuk, belajar Katakana!'
      : categoryMode === 'dakuten'
        ? 'Yuk, belajar Dakuten Hiragana!'
        : 'Yuk, belajar Hiragana!'

  return (
    <div className="page-container space-y-4 sm:space-y-5">
      {/* Header Bar + Primary Script Underline Tabs (Stitch Redesign) */}
      <div className="rounded-3xl bg-white border border-[#dfbfbe]/50 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Kembali ke Dojo"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ffe9e8] text-[#251818] hover:bg-[#fbe3e2] transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#251818] leading-tight">
                Tabel Aksara
              </h1>
              <p className="text-xs text-[#584141] leading-tight">
                {scriptMode === 'katakana'
                  ? 'カタカナ • Selalu Terbuka'
                  : '五十音図 • Selalu Terbuka'}
              </p>
            </div>
          </div>
        </div>

        {hasKatakana && (
          <div
            className="grid grid-cols-2 border-t border-[#dfbfbe]/40"
            role="tablist"
            aria-label="Pilih aksara"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scriptMode === 'hiragana'}
              onClick={() => switchScript('hiragana')}
              className={`py-2.5 text-center text-xs sm:text-sm font-bold tabular-nums border-b-2 transition cursor-pointer ${
                scriptMode === 'hiragana'
                  ? 'border-[#7d061d] text-[#7d061d]'
                  : 'border-transparent text-[#584141] hover:text-[#251818]'
              }`}
            >
              Hiragana ({hiraganaTotal})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scriptMode === 'katakana'}
              onClick={() => switchScript('katakana')}
              className={`py-2.5 text-center text-xs sm:text-sm font-bold tabular-nums border-b-2 transition cursor-pointer ${
                scriptMode === 'katakana'
                  ? 'border-[#7d061d] text-[#7d061d]'
                  : 'border-transparent text-[#584141] hover:text-[#251818]'
              }`}
            >
              Katakana ({katakanaTotal})
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Column: Hero + Category Toggle + 2x2 Status Filter + 5-Col Gojūon Grid */}
        <div className="lg:col-span-8 space-y-4">
          {/* Unified Hero & CTA Card */}
          <div className="rounded-3xl bg-white border border-[#dfbfbe]/55 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#251818]">{heroTitle}</h2>
                <p className="text-xs text-[#584141] mt-0.5">
                  Ketuk huruf untuk latihan menulis &amp; bacaan.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#005e5a]/15 px-3 py-1 text-xs font-bold text-[#004441] tabular-nums">
                {masteredCount}/{items.length} dikuasai
              </span>
            </div>

            <div className="h-1 w-full overflow-hidden rounded-full bg-[#ffe9e8]">
              <div
                className="h-full rounded-full bg-[#004441] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {onStartCharacterLesson && (
              <button
                type="button"
                onClick={onStartCharacterLesson}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#7d061d] hover:bg-[#9e2431] py-2.5 px-5 text-xs sm:text-sm font-bold text-white shadow-sm transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Pelajari Karakternya</span>
              </button>
            )}
          </div>

          {/* Streamlined Category Toggle + 2x2 Status Filter Pills */}
          <div className="space-y-2.5">
            {basicItems.length > 0 && dakutenItems.length > 0 && (
              <div
                className="grid grid-cols-2 gap-1 rounded-full bg-[#fff0ef] border border-[#dfbfbe]/60 p-1"
                role="tablist"
                aria-label="Kelompok huruf"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryMode === 'gojuon'}
                  onClick={() => switchCategory('gojuon')}
                  className={`rounded-full py-2 px-3 text-xs font-bold tabular-nums transition cursor-pointer ${
                    categoryMode === 'gojuon'
                      ? 'bg-[#7d061d] text-white shadow-xs'
                      : 'text-[#584141] hover:bg-[#ffe9e8]'
                  }`}
                >
                  {scriptMode === 'katakana'
                    ? `Katakana (${basicItems.length})`
                    : `Gojūon (${basicItems.length})`}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryMode === 'dakuten'}
                  onClick={() => switchCategory('dakuten')}
                  className={`rounded-full py-2 px-3 text-xs font-bold tabular-nums transition cursor-pointer ${
                    categoryMode === 'dakuten'
                      ? 'bg-[#7d061d] text-white shadow-xs'
                      : 'text-[#584141] hover:bg-[#ffe9e8]'
                  }`}
                >
                  Dakuten ({dakutenItems.length})
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Filter status penguasaan">
              {[
                { key: 'new', label: 'Belum', count: newCount },
                { key: 'learning', label: 'Dipelajari', count: learningCount },
                { key: 'review', label: 'Perlu Ulang', count: reviewCount },
                { key: 'mastered', label: 'Dikuasai', count: masteredCount },
              ].map((pill) => {
                const st = STATUS_STYLE[pill.key]
                const active = statusFilter === pill.key
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(active ? null : pill.key)}
                    className={`flex items-center justify-between gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs border transition cursor-pointer ${
                      active
                        ? 'border-[#7d061d] ring-1 ring-[#7d061d]'
                        : 'border-[#dfbfbe]/65 hover:bg-[#fff0ef]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${st.dot}`} />
                      <span className="font-semibold text-[#251818] truncate">{pill.label}</span>
                    </span>
                    <span className={`font-extrabold tabular-nums ${st.countCls}`}>
                      {pill.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 5-Column Standard Gojūon Grid */}
          {gridSlots.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#dfbfbe]/55 p-8 text-center space-y-2">
              <p className="text-xs font-semibold text-[#584141]">
                Belum ada huruf pada status filter ini.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter(null)}
                className="rounded-full bg-[#fff0ef] px-4 py-1.5 text-xs font-bold text-[#7d061d] hover:bg-[#ffe4e2] cursor-pointer"
              >
                Tampilkan Semua Huruf
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {gridSlots.map((item, slotIdx) => {
                if (!item) {
                  return (
                    <div
                      key={`empty-${slotIdx}`}
                      aria-hidden="true"
                      className="rounded-xl border border-dashed border-[#dfbfbe]/45 bg-[#fff0ef]/40"
                    />
                  )
                }
                const mastery = Math.min(100, Math.max(0, masteryMap[item.char] ?? 0))
                const stKey = statusForMastery(mastery)
                const st = STATUS_STYLE[stKey]
                const isSelected = selectedItem?.char === item.char
                const barWidth =
                  stKey === 'mastered' ? 100 : mastery > 0 ? Math.max(16, mastery) : 0

                return (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className={`relative rounded-xl bg-white border p-2 sm:p-2.5 flex flex-col items-center justify-center gap-1 transition cursor-pointer hover:bg-[#fff0ef]/60 ${
                      isSelected ? 'border-[#7d061d] ring-2 ring-[#7d061d]/25' : st.border
                    }`}
                  >
                    <span className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${st.dot}`} />
                    <span className="font-jp-serif text-xl sm:text-2xl font-bold text-[#251818] leading-none pt-1">
                      {item.char}
                    </span>
                    <span className="text-[11px] font-semibold text-[#584141] leading-none">
                      {item.romaji}
                    </span>
                    <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#ffe9e8]">
                      <span
                        className={`block h-full rounded-full ${st.bar}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Side Column (Desktop): Selected Character Detail */}
        {selectedItem && (
          <div className="lg:col-span-4 lg:sticky lg:top-20 rounded-3xl bg-white border border-[#dfbfbe]/55 p-6 shadow-sm text-center space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#fff0ef] text-xs font-semibold text-[#7d061d]">
              Kelompok: {selectedItem.group}
            </span>

            <div className="font-jp-serif text-8xl font-bold text-[#7d061d] py-2 select-none">
              {selectedItem.char}
            </div>

            <p className="text-3xl font-bold text-[#9e2431]">{selectedItem.romaji}</p>

            {HIRAGANA_MNEMONICS[selectedItem.char] ? (
              <p className="text-xs text-[#584141] bg-[#fff0ef] rounded-2xl p-3.5 leading-relaxed">
                {HIRAGANA_MNEMONICS[selectedItem.char]}
              </p>
            ) : (
              <p className="text-xs text-[#584141] bg-[#fff0ef] rounded-2xl p-3.5 leading-relaxed">
                Ketuk tombol di bawah untuk mendengar pelafalan, latihan menulis, atau challenge huruf ini.
              </p>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              {(() => {
                const examples = HIRAGANA_WORDS.filter(
                  (w) =>
                    w.word.includes(selectedItem.char) ||
                    (Array.isArray(w.chars) && w.chars.includes(selectedItem.char)),
                ).slice(0, 3)
                if (examples.length === 0) return null
                return (
                  <div className="text-left bg-[#fff0ef] rounded-2xl p-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#7d061d]">
                      Contoh Kata dengan {selectedItem.char}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {examples.map((w) => (
                        <button
                          key={w.word}
                          type="button"
                          onClick={() => speakJapanese(w.word)}
                          className="px-2.5 py-1 rounded-full bg-white text-[11px] font-semibold text-[#251818] hover:bg-[#ffe4e2] transition cursor-pointer"
                        >
                          {w.word} ({w.romaji}) • {w.meaningId}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })()}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => speakJapanese(selectedItem.char, 0.9)}
                  className="col-span-2 inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#9e2431] hover:bg-[#7d061d] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Dengar Suara</span>
                </button>
                <button
                  type="button"
                  onClick={() => speakJapanese(selectedItem.char, 0.6)}
                  title="Putar pelan (0.6×)"
                  className="inline-flex items-center justify-center gap-1 py-2.5 rounded-full bg-[#fff0ef] hover:bg-[#ffe4e2] text-[#7d061d] text-xs font-bold transition cursor-pointer"
                >
                  <Snail className="w-4 h-4" />
                  <span>Pelan</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onPracticeWrite(selectedItem.char)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#fff0ef] hover:bg-[#ffe4e2] text-[#251818] text-sm font-semibold transition cursor-pointer"
              >
                <PenTool className="w-4 h-4" />
                <span>Latih Menulis</span>
              </button>

              {onStartCharacterLesson && (
                <button
                  type="button"
                  onClick={onStartCharacterLesson}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#7d061d] hover:bg-[#9e2431] text-white text-sm font-semibold shadow-sm transition cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Challenge Huruf {selectedItem.char}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default GojuonChart
