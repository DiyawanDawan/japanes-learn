'use client'

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  PenTool,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react'
import { HIRAGANA_CHARS } from '../data/hiraganaData'
import { HIRAGANA_MNEMONICS } from '../data/hiraganaMnemonics'
import { speakJapanese } from '../utils/sound'

interface RemedialPageProps {
  weakChars: Record<string, number>
  isJapanese?: boolean
  languageName?: string
  onStartRemedialQuiz: () => void
  onPracticeWrite: (char: string) => void
  onClearChar: (char: string) => void
  onResetWeak: () => void
  onBackHome: () => void
}

function RemedialPage({
  weakChars,
  isJapanese = true,
  languageName = 'Bahasa Jepang',
  onStartRemedialQuiz,
  onPracticeWrite,
  onClearChar,
  onResetWeak,
  onBackHome,
}: RemedialPageProps) {
  const entries = Object.entries(weakChars || {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])

  const totalMistakes = entries.reduce((sum, [, count]) => sum + count, 0)

  // Group mistakes by Hiragana group (Vokal, K, S, T, N, ...)
  const groupSummary = entries.reduce<Record<string, number>>((acc, [char, count]) => {
    const info = HIRAGANA_CHARS.find((c) => c.char === char)
    const grp = info?.group || 'Lainnya'
    acc[grp] = (acc[grp] || 0) + count
    return acc
  }, {})

  const sortedGroups = Object.entries(groupSummary).sort((a, b) => b[1] - a[1])

  return (
    <div className="page-container space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs sm:text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>

        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetWeak}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431] text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Bersihkan Daftar</span>
            </button>
            <button
              type="button"
              onClick={onStartRemedialQuiz}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white text-xs sm:text-sm font-semibold shadow-md transition cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Mulai Kuis Remedial ({entries.length} Huruf)</span>
            </button>
          </div>
        )}
      </div>

      {/* Header Banner */}
      <header className="relative overflow-hidden rounded-3xl bg-[#9e2431] text-[#fffafb] p-7 sm:p-9 shadow-[0_24px_60px_-15px_rgba(158,36,49,0.3)]">
        <div
          aria-hidden="true"
          className="absolute right-6 bottom-3 font-jp-serif text-7xl sm:text-8xl font-black text-white/10 select-none pointer-events-none"
        >
          復習
        </div>
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c83e37] text-white text-xs font-semibold tracking-wider uppercase">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Remedial • Evaluasi Kesalahan</span>
            </span>
            <h1 className="font-jp-serif text-2xl sm:text-3xl font-bold">
              {isJapanese
                ? 'Daftar Huruf yang Sering Salah'
                : `Daftar Materi ${languageName} yang Sering Salah`}
            </h1>
            <p className="text-xs sm:text-sm text-[#f9d7de] leading-relaxed">
              Pantau bagian mana saja yang paling sering salah saat bermain, dengarkan pelafalannya, latih menulisnya, atau ulangi khusus lewat Kuis Remedial.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3.5 text-left sm:text-right shrink-0">
            <p className="text-xs uppercase tracking-wider text-[#f9d7de]">Perlu Diulang</p>
            <p className="text-2xl font-bold text-white">{entries.length} Huruf</p>
            <p className="text-xs text-[#f9d7de] mt-0.5">Total Kesalahan: {totalMistakes}×</p>
          </div>
        </div>
      </header>

      {entries.length === 0 ? (
        <section className="bg-[#fffafb] rounded-3xl p-10 text-center shadow-[0_14px_40px_-14px_rgba(43,23,27,0.12)] space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#b83b4a]/15 text-[#b83b4a] flex items-center justify-center">
            <Check className="w-8 h-8" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-xl font-bold text-[#2b171b]">Belum Ada Catatan Kesalahan</h2>
            <p className="text-sm text-[#6f4e56]">
              Setiap kali ada huruf yang salah saat bermain Level 1, Listening, Cocokkan, atau Galaxy Shooter, huruf tersebut akan otomatis tercatat di sini untuk diulang.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-sm font-semibold shadow-md transition cursor-pointer"
          >
            <span>Kembali Belajar</span>
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Group Breakdown */}
          <section className="bg-[#fffafb] rounded-3xl p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.12)] space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#9e2431]">
              Bagian Kelompok yang Sering Salah
            </h2>
            <div className="flex flex-wrap gap-2">
              {sortedGroups.map(([grp, count]) => (
                <div
                  key={grp}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#f9eaed] text-xs font-semibold text-[#2b171b]"
                >
                  <span>Kelompok {grp}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#c83e37] text-white font-bold">
                    {count}× salah
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Character Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {entries.map(([char, count]) => {
              const info = HIRAGANA_CHARS.find((c) => c.char === char)
              const mnemonic = HIRAGANA_MNEMONICS[char]
              return (
                <div
                  key={char}
                  className="bg-[#fffafb] rounded-3xl p-5 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-[#f9eaed] text-[#9e2431] text-xs font-semibold">
                        Kelompok: {info?.group || 'Dasar'}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#c83e37]/15 text-[#c83e37] text-xs font-bold">
                        Salah {count}×
                      </span>
                    </div>

                    <div className="flex items-center gap-4 bg-[#f9eaed] rounded-2xl p-4">
                      <span className="font-jp-serif text-5xl font-bold text-[#9e2431] select-none">
                        {char}
                      </span>
                      <div>
                        <p className="text-xs text-[#6f4e56]">Cara Baca</p>
                        <p className="text-2xl font-extrabold text-[#c83e37]">
                          {info?.romaji || '—'}
                        </p>
                      </div>
                    </div>

                    {mnemonic && (
                      <p className="text-xs text-[#6f4e56] leading-relaxed">
                        <strong className="text-[#2b171b]">Cara ingat:</strong> {mnemonic}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => speakJapanese(char)}
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Suara</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPracticeWrite(char)}
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Tulis</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onClearChar(char)}
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] text-xs font-semibold transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Hafal</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </section>
        </div>
      )}
    </div>
  )
}

export default RemedialPage
