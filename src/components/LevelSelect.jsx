import {
  BookOpen,
  Check,
  Crosshair,
  Grid,
  Headphones,
  Layers,
  Lock,
  PenTool,
  RotateCcw,
} from 'lucide-react'
import { LEVEL_CONFIG } from '../data/hiraganaData'

function LevelSelect({
  progress,
  onSelectLevel,
  onOpenCanvas,
  onOpenFlashcards,
  onOpenGojuon,
  onOpenListening,
  onOpenMatching,
  onOpenShooter,
  onOpenWeakReview,
  onResetProgress,
}) {
  const levels = [LEVEL_CONFIG[1], LEVEL_CONFIG[2], LEVEL_CONFIG[3]]
  const weakEntries = Object.entries(progress.weakChars || {}).sort((a, b) => b[1] - a[1])

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header / Dojo Banner */}
      <header className="relative overflow-hidden rounded-3xl bg-[#1d3557] text-[#fffdf8] p-8 sm:p-10 shadow-[0_24px_60px_-15px_rgba(29,53,87,0.35)]">
        <div
          aria-hidden="true"
          className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-[#c83e37]/25 blur-2xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute right-8 bottom-4 font-jp-serif text-7xl sm:text-8xl font-black text-white/10 select-none pointer-events-none"
        >
          日本語
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-[#c83e37] text-white text-xs font-semibold tracking-wider uppercase">
              ひらがな道場 • Hiragana Dojo
            </span>
            <h1 className="font-jp-serif text-3xl sm:text-4xl font-bold tracking-tight">
              Belajar Bahasa Jepang
            </h1>
            <p className="text-sm sm:text-base text-[#cbd5e1] max-w-xl">
              Kuasai huruf Hiragana dari menebak karakter acak, menyusun kata, hingga mengetik kosakata Jepang dengan terjemahan.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3.5 text-left sm:text-right shrink-0">
            <p className="text-xs uppercase tracking-wider text-[#cbd5e1]">Total Skor</p>
            <p className="text-2xl font-bold text-white">{progress.totalScore}</p>
            <p className="text-xs text-[#e79ca8] mt-0.5">
              Level Terbuka: {progress.unlockedLevel} / 3
            </p>
          </div>
        </div>
      </header>

      {/* Level Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {levels.map((lvl) => {
          const isUnlocked = lvl.level <= progress.unlockedLevel
          const isCompleted = progress.completedLevels.includes(lvl.level)
          const bestScore = progress.bestScores[lvl.level] ?? 0

          return (
            <div
              key={lvl.level}
              className={`rounded-3xl p-6 flex flex-col justify-between transition-all duration-300 ${
                isUnlocked
                  ? 'bg-[#fffdf8] shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] hover:-translate-y-1 hover:shadow-[0_20px_45px_-12px_rgba(29,53,87,0.2)]'
                  : 'bg-[#ebe4d6]/80 opacity-75 shadow-none'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-jp-serif text-xs font-bold tracking-widest text-[#c83e37]">
                    {lvl.jpTitle}
                  </span>
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3f6a4f]/15 text-[#3f6a4f] text-xs font-semibold">
                      <span>Selesai</span>
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : isUnlocked ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#1d3557]/10 text-[#1d3557] text-xs font-semibold">
                      Terbuka
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#5d6473]/15 text-[#5d6473] text-xs font-semibold">
                      <Lock className="w-3 h-3" />
                      <span>Terkunci</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-[#1f2430]">{lvl.title}</h2>
                  <p className="text-sm text-[#5d6473] leading-relaxed">{lvl.subtitle}</p>
                </div>

                <div className="bg-[#f6f1e7] rounded-2xl p-3.5 space-y-1.5 text-xs text-[#5d6473]">
                  <div className="flex justify-between">
                    <span>Jumlah Soal</span>
                    <span className="font-semibold text-[#1f2430]">{lvl.questionCount} soal</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Timer per Soal</span>
                    <span className="font-semibold text-[#1f2430]">{lvl.timePerQuestion} detik</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Minimum Skor</span>
                    <span className="font-semibold text-[#c83e37]">{lvl.minScore} poin</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Skor Terbaik</span>
                    <span className="font-semibold text-[#1d3557]">{bestScore} poin</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectLevel(lvl.level)}
                className={`mt-6 w-full py-3 rounded-xl font-semibold text-sm transition ${
                  isUnlocked
                    ? 'bg-[#c83e37] hover:bg-[#b0342e] text-white shadow-md cursor-pointer'
                    : 'bg-[#d5ccb9] text-[#6d7380] cursor-not-allowed'
                }`}
              >
                {isUnlocked ? `Mulai Level ${lvl.level}` : `Selesaikan Level ${lvl.level - 1}`}
              </button>
            </div>
          )
        })}
      </section>

      {/* Weak Characters Smart Review Banner */}
      {weakEntries.length > 0 && (
        <section className="rounded-3xl bg-[#fffdf8] p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(200,62,55,0.2)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              復習 • Pelacak Huruf Lemah
            </span>
            <h2 className="text-lg font-bold text-[#1f2430]">
              Ada {weakEntries.length} huruf yang perlu diulang
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {weakEntries.slice(0, 8).map(([char, count]) => (
                <span
                  key={char}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c83e37]/10 text-[#c83e37] text-xs font-bold"
                >
                  <span className="font-jp-serif text-sm">{char}</span>
                  <span className="opacity-75">×{count}</span>
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenWeakReview}
            className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Latih Huruf Lemah</span>
          </button>
        </section>
      )}

      {/* Learning Tools Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="rounded-3xl bg-[#fffdf8] p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              暗記カード • Hafalan Cepat
            </span>
            <h2 className="text-xl font-bold text-[#1f2430]">Kartu Flashcard &amp; Mnemonic</h2>
            <p className="text-sm text-[#5d6473]">
              Hafalkan 46 huruf dengan jembatan keledai dan suara pelafalan bahasa Jepang.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFlashcards}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#3f6a4f] hover:bg-[#345942] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Buka Flashcard</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#fffdf8] p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              書き方道場 • Mode Latihan Bebas
            </span>
            <h2 className="text-xl font-bold text-[#1f2430]">Kanvas Menulis Hiragana</h2>
            <p className="text-sm text-[#5d6473]">
              Latih goresan tangan menulis huruf atau kata kustom dengan auto-cek &amp; petunjuk arah.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCanvas}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1d3557] hover:bg-[#162842] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <PenTool className="w-4 h-4" />
            <span>Buka Kanvas Menulis</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#fffdf8] p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              五十音図 • Peta Lengkap
            </span>
            <h2 className="text-xl font-bold text-[#1f2430]">Tabel Gojūon &amp; Dakuten</h2>
            <p className="text-sm text-[#5d6473]">
              Lihat semua 46 huruf dasar &amp; bunyi dakuten (が〜ぽ), klik untuk mendengar suaranya.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGojuon}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1d3557] hover:bg-[#162842] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <Grid className="w-4 h-4" />
            <span>Buka Tabel Hiragana</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#fffdf8] p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              聴解テスト • Latihan Telinga
            </span>
            <h2 className="text-xl font-bold text-[#1f2430]">Kuis Mendengar (Listening)</h2>
            <p className="text-sm text-[#5d6473]">
              Dengarkan pelafalan bahasa Jepang lalu pilih huruf Hiragana yang sesuai.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenListening}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <Headphones className="w-4 h-4" />
            <span>Mulai Kuis Mendengar</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#fffdf8] p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              組み合わせ • Mirip Duolingo / Lingo
            </span>
            <h2 className="text-xl font-bold text-[#1f2430]">Cocokkan Bentuk &amp; Bacaan</h2>
            <p className="text-sm text-[#5d6473]">
              Cocokkan pasangan acak antara bentuk huruf Hiragana dan cara bacanya dengan cepat.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMatching}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#3f6a4f] hover:bg-[#345942] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Main Cocokkan</span>
          </button>
        </div>

        <div className="rounded-3xl bg-[#fffdf8] p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              射撃道場 • Game Menembak
            </span>
            <h2 className="text-xl font-bold text-[#1f2430]">Tembak Hiragana (Pilih Mimis)</h2>
            <p className="text-sm text-[#5d6473]">
              Huruf jatuh dari atas—pilih mimis (weapon) yang sesuai cara bacanya untuk menembak!
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenShooter}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
            <span>Main Tembak Hiragana</span>
          </button>
        </div>
      </section>

      {/* Footer / Reset */}
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5d6473] px-2">
        <p>Progres &amp; skor tersimpan otomatis di browser (Web Storage).</p>
        <button
          type="button"
          onClick={onResetProgress}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-[#1f2430] font-medium transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Progres</span>
        </button>
      </footer>
    </div>
  )
}

export default LevelSelect
