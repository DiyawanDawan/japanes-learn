import {
  BookOpen,
  Brain,
  Check,
  Cloud,
  CloudOff,
  Compass,
  Crosshair,
  Flag,
  Grid,
  Headphones,
  Layers,
  Lock,
  PenTool,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useState } from 'react'
import { HIRAGANA_CHARS, LEVEL1_STAGES, LEVEL_CONFIG } from '../data/hiraganaData'
import { getWrittenCharsCount } from '../utils/storage'

function LevelSelect({
  progress,
  playerKey,
  isAuthenticated,
  cloudStatus,
  onSwitchPlayerKey,
  onManualSync,
  onSelectLevel,
  onOpenCanvas,
  onOpenFlashcards,
  onOpenGojuon,
  onOpenListening,
  onOpenMatching,
  onOpenShooter,
  onOpenVocabularyReview,
  onOpenRemedial,
  onOpenWeakReview,
  onResetSection,
  onResetProgress,
}) {
  const [inputKey, setInputKey] = useState('')
  const levels = [LEVEL_CONFIG[1], LEVEL_CONFIG[2], LEVEL_CONFIG[3]].filter(Boolean)
  const weakEntries = Object.entries((progress.weakChars || {}) as Record<string, number>).sort(
    (a, b) => b[1] - a[1],
  )
  const writtenCount = getWrittenCharsCount()
  const completedSections = progress.completedSections || []

  const isGojuonDone = completedSections.includes('gojuon')
  const isFlashcardsDone = completedSections.includes('flashcards')
  const isWritingDone = writtenCount >= 5
  const isLevel1Done = progress.completedLevels.includes(1)
  const isLevel2Done = progress.completedLevels.includes(2)
  const isLevel3Done = progress.completedLevels.includes(3)
  const isListeningDone = completedSections.includes('listening')
  const isMatchingDone = completedSections.includes('matching')
  const isShooterDone = completedSections.includes('shooter')

  const roadmapSteps = [
    {
      id: 'gojuon',
      step: 1,
      title: 'Tabel Gojūon & Dakuten',
      subtitle: 'Kenali peta 46 huruf dasar & suara',
      done: isGojuonDone,
      locked: false,
      action: onOpenGojuon,
    },
    {
      id: 'flashcards',
      step: 2,
      title: 'Flashcard & Mnemonic',
      subtitle: 'Hafalkan bentuk dengan jembatan keledai',
      done: isFlashcardsDone,
      locked: false,
      action: onOpenFlashcards,
    },
    {
      id: 'writing',
      step: 3,
      title: 'Kanvas Menulis',
      subtitle: `${writtenCount}/${HIRAGANA_CHARS.length} huruf ditulis (min. 5 selesai)`,
      done: isWritingDone,
      locked: false,
      action: onOpenCanvas,
    },
    {
      id: 'level1',
      step: 4,
      title: 'Level 1: Tebak Huruf Bertahap',
      subtitle: `${progress.completedStages?.length || 0}/${LEVEL1_STAGES.length} tahap lulus`,
      done: isLevel1Done,
      locked: false,
      action: () => onSelectLevel(1),
    },
    {
      id: 'level2',
      step: 5,
      title: 'Level 2: Susun Kata',
      subtitle: 'Rangkai huruf menjadi kosakata',
      done: isLevel2Done,
      locked: progress.unlockedLevel < 2,
      action: () => onSelectLevel(2),
    },
    {
      id: 'level3',
      step: 6,
      title: 'Level 3: Tulis Kata',
      subtitle: 'Ketik kata Hiragana dengan terjemahan',
      done: isLevel3Done,
      locked: progress.unlockedLevel < 3,
      action: () => onSelectLevel(3),
    },
  ]

  const completedRoadmapCount = roadmapSteps.filter((s) => s.done).length
  const roadmapPercent = Math.round((completedRoadmapCount / roadmapSteps.length) * 100)

  // Determine the clearest next step for the learner
  const getRecommendedAction = () => {
    if (progress.unlockedStage === 1 && progress.xp === 0) {
      return {
        badge: 'Langkah 1 • Mulai dari Sini',
        title: 'Kenali Huruf Hiragana Lewat Flashcard atau Tabel Gojūon',
        desc: 'Pahami dulu 5 huruf vokal (あ い う え お), lalu coba latihan menulis atau Level 1.',
        cta: 'Buka Flashcard Pemula',
        action: onOpenFlashcards,
      }
    }
    if (progress.unlockedLevel === 1) {
      return {
        badge: `Rekomendasi • Level 1 Tahap ${progress.unlockedStage}`,
        title: 'Lanjutkan Tantangan Bertahap Level 1',
        desc: 'Selesaikan tiap kelompok huruf tanpa salah untuk membuka Level 2 (Susun Kata).',
        cta: `Lanjut Level 1 (Tahap ${progress.unlockedStage})`,
        action: () => onSelectLevel(1),
      }
    }
    if (progress.unlockedLevel === 2) {
      return {
        badge: 'Rekomendasi • Level 2 Terbuka',
        title: 'Susun Kata Hiragana dengan Terjemahan',
        desc: 'Rangkai huruf Hiragana menjadi kosakata bahasa Jepang sehari-hari.',
        cta: 'Mulai Level 2',
        action: () => onSelectLevel(2),
      }
    }
    return {
      badge: 'Rekomendasi • Level 3 Terbuka',
      title: 'Tulis Kata Hiragana & Uji Kecepatan',
      desc: 'Ketik kosakata Jepang atau asah refleks di Game Pesawat Galaxy.',
      cta: 'Mulai Level 3',
      action: () => onSelectLevel(3),
    }
  }

  const nextStep = getRecommendedAction()

  return (
    <main className="page-container space-y-8 sm:space-y-10">
      {/* Header / Dojo Banner */}
      <header className="relative overflow-hidden rounded-3xl bg-[#9e2431] text-[#fffafb] p-7 sm:p-10 shadow-[0_24px_60px_-15px_rgba(158,36,49,0.35)]">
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
              AwanJapan • ひらがな道場
            </span>
            <h1 className="font-jp-serif text-3xl sm:text-4xl font-bold tracking-tight">
              Belajar Bahasa Jepang
            </h1>
            <p className="text-sm sm:text-base text-[#f9d7de] max-w-xl">
              Ikuti 3 bagian terstruktur di bawah ini: <strong>1. Kenali Huruf</strong> →{' '}
              <strong>2. Latih Menulis</strong> → <strong>3. Mainkan Game &amp; Level</strong>.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3.5 text-left sm:text-right shrink-0">
            <p className="text-xs uppercase tracking-wider text-[#f9d7de]">XP Terkumpul</p>
            <p className="text-2xl font-bold text-white">{progress.xp}</p>
            <p className="text-xs text-[#e79ca8] mt-0.5">
              Level Terbuka: {progress.unlockedLevel} / 3
            </p>
          </div>
        </div>
      </header>

      {/* Cloud Sync (Supabase + Prisma) Bar */}
      <section className="rounded-3xl bg-[#fffafb] p-4 sm:p-5 shadow-[0_14px_40px_-14px_rgba(158,36,49,0.14)] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              cloudStatus === 'synced'
                ? 'bg-[#b83b4a]/15 text-[#b83b4a]'
                : cloudStatus === 'unconfigured' || cloudStatus === 'error'
                  ? 'bg-[#c83e37]/15 text-[#c83e37]'
                  : 'bg-[#9e2431]/10 text-[#9e2431]'
            }`}
          >
            {cloudStatus === 'unconfigured' || cloudStatus === 'error' ? (
              <CloudOff className="w-5 h-5" />
            ) : (
              <Cloud className="w-5 h-5" />
            )}
          </div>
          <div>
            <p className="text-xs font-bold text-[#2b171b]">
              Simpan Online Supabase • ID:{' '}
              <span className="font-mono text-[#9e2431]">{playerKey}</span>
            </p>
            <p className="text-[11px] text-[#6f4e56]">
              {cloudStatus === 'synced'
                ? 'Tersinkron ke database Supabase.'
                : cloudStatus === 'syncing'
                  ? 'Menyinkronkan progres ke Supabase...'
                  : cloudStatus === 'unconfigured'
                    ? 'Isi password Supabase di .env.local lalu jalankan npx prisma db push.'
                    : 'Mode offline (tersimpan di browser).'}
            </p>
          </div>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={onManualSync}
            className="inline-flex items-center gap-1 self-start px-3 py-1.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
            <span>Sync Akun</span>
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!inputKey.trim()) return
              onSwitchPlayerKey(inputKey)
              setInputKey('')
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="Ganti ID Pemain..."
              className="px-3 py-1.5 rounded-xl bg-[#f9eaed] text-xs text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
            />
            <button
              type="submit"
              disabled={!inputKey.trim()}
              className="px-3 py-1.5 rounded-xl bg-[#9e2431] hover:bg-[#821c27] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
            >
              Pakai ID
            </button>
            <button
              type="button"
              onClick={onManualSync}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </form>
        )}
      </section>

      {/* Recommended Next Step Banner */}
      <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(158,36,49,0.16)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[#b83b4a]">
            <Compass className="w-4 h-4" />
            <span>{nextStep.badge}</span>
          </span>
          <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">{nextStep.title}</h2>
          <p className="text-xs sm:text-sm text-[#6f4e56]">{nextStep.desc}</p>
        </div>

        <button
          type="button"
          onClick={nextStep.action}
          className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>{nextStep.cta}</span>
        </button>
      </section>

      {/* Visual Learning Roadmap & Completion Checklist */}
      <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_14px_40px_-14px_rgba(158,36,49,0.16)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              <Flag className="w-3.5 h-3.5" />
              <span>学習ロードマップ • Roadmap &amp; Ceklis Belajar</span>
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
              Peta Perjalanan Menguasai Hiragana
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-[#9e2431]">
              {completedRoadmapCount}/{roadmapSteps.length} Selesai ({roadmapPercent}%)
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2.5 rounded-full bg-[#efd5db] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#b83b4a] transition-all duration-500"
            style={{ width: `${roadmapPercent}%` }}
          />
        </div>

        {/* Roadmap Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {roadmapSteps.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={item.locked}
              onClick={item.action}
              className={`text-left rounded-2xl p-4 flex items-start gap-3 transition ${
                item.locked
                  ? 'bg-[#f2dde2]/70 opacity-70 cursor-not-allowed'
                  : item.done
                    ? 'bg-[#b83b4a]/10 hover:bg-[#b83b4a]/15 cursor-pointer'
                    : 'bg-[#f9eaed] hover:bg-[#f4d9df] cursor-pointer'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                  item.done
                    ? 'bg-[#b83b4a] text-white'
                    : item.locked
                      ? 'bg-[#e5c1c9] text-[#6f4e56]'
                      : 'bg-[#9e2431] text-white'
                }`}
              >
                {item.done ? (
                  <Check className="w-4 h-4" />
                ) : item.locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  item.step
                )}
              </span>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#2b171b] truncate">{item.title}</p>
                </div>
                <p className="text-xs text-[#6f4e56]">{item.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Weak Characters Smart Review Banner */}
      {weakEntries.length > 0 && (
        <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(200,62,55,0.2)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
              復習 • Pelacak Huruf Lemah
            </span>
            <h2 className="text-lg font-bold text-[#2b171b]">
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

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRemedial}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-[#2b171b] font-semibold text-sm transition cursor-pointer"
            >
              <span>Detail Remedial</span>
            </button>
            <button
              type="button"
              onClick={onOpenWeakReview}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Latih Huruf Lemah</span>
            </button>
          </div>
        </section>
      )}

      {/* BAGIAN 1: PENGENALAN & HAFALAN DASAR */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-[#b83b4a] text-white font-bold text-sm flex items-center justify-center shrink-0">
            1
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
              Bagian 1: Pengenalan &amp; Hafalan Dasar
            </h2>
            <p className="text-xs sm:text-sm text-[#6f4e56]">
              Kenali bentuk, pelafalan, dan cara mudah mengingat huruf Hiragana sebelum bermain.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-widest uppercase text-[#b83b4a]">
                  五十音図 • Peta Lengkap
                </span>
                {isGojuonDone && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-[11px] font-bold">
                    <span>Selesai</span>
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <h3 className="text-xl font-bold text-[#2b171b]">Tabel Gojūon &amp; Dakuten</h3>
              <p className="text-sm text-[#6f4e56]">
                Lihat semua 46 huruf dasar &amp; bunyi dakuten (が〜ぽ), klik untuk mendengar suaranya.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGojuon}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <Grid className="w-4 h-4" />
              <span>Buka Tabel Hiragana</span>
            </button>
          </div>

          <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-widest uppercase text-[#b83b4a]">
                  暗記カード • Hafalan Cepat
                </span>
                {isFlashcardsDone && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-[11px] font-bold">
                    <span>Selesai</span>
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <h3 className="text-xl font-bold text-[#2b171b]">Kartu Flashcard &amp; Mnemonic</h3>
              <p className="text-sm text-[#6f4e56]">
                Hafalkan 46 huruf dengan jembatan keledai dan suara pelafalan bahasa Jepang.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFlashcards}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Buka Flashcard</span>
            </button>
          </div>
        </div>
      </section>

      {/* BAGIAN 2: LATIHAN MENULIS */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-[#9e2431] text-white font-bold text-sm flex items-center justify-center shrink-0">
            2
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
              Bagian 2: Latihan Menulis
            </h2>
            <p className="text-xs sm:text-sm text-[#6f4e56]">
              Latih goresan tangan dengan panduan arah, auto-cek otomatis, dan Mode Mengingat.
            </p>
          </div>
        </div>

        <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tracking-widest uppercase text-[#9e2431]">
                書き方道場 • Kanvas Interaktif
              </span>
              {isWritingDone && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-[11px] font-bold">
                  <span>{writtenCount}/{HIRAGANA_CHARS.length}</span>
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold text-[#2b171b]">Kanvas Menulis Hiragana</h3>
            <p className="text-sm text-[#6f4e56]">
              Tulis huruf atau kata kustom (mis: su, sa, si), otomatis pindah huruf saat benar.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCanvas}
            className="shrink-0 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-semibold text-sm shadow-md transition cursor-pointer"
          >
            <PenTool className="w-4 h-4" />
            <span>Buka Kanvas Menulis</span>
          </button>
        </div>
      </section>

      {/* BAGIAN 3: TANTANGAN & GAME */}
      <section className="space-y-6">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-[#c83e37] text-white font-bold text-sm flex items-center justify-center shrink-0">
            3
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#2b171b]">
              Bagian 3: Tantangan &amp; Game
            </h2>
            <p className="text-xs sm:text-sm text-[#6f4e56]">
              Uji hafalan secara bertahap lewat Jalur Level Utama atau mainkan Game Latihan Cepat.
            </p>
          </div>
        </div>

        {/* 3A. Jalur Level Utama */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#c83e37] px-1">
            Jalur Level Utama (Bertahap)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {levels.map((lvl) => {
              const isUnlocked = lvl.level <= progress.unlockedLevel
              const isCompleted = progress.completedLevels.includes(lvl.level)
              const bestScore = progress.bestScores[lvl.level] ?? 0

              return (
                <div
                  key={lvl.level}
                  className={`rounded-3xl p-6 flex flex-col justify-between transition-all duration-300 ${
                    isUnlocked
                      ? 'bg-[#fffafb] shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] hover:-translate-y-1 hover:shadow-[0_20px_45px_-12px_rgba(158,36,49,0.2)]'
                      : 'bg-[#f2dde2]/80 opacity-75 shadow-none'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-jp-serif text-xs font-bold tracking-widest text-[#c83e37]">
                        {lvl.jpTitle}
                      </span>
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-xs font-semibold">
                          <span>Selesai</span>
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : isUnlocked ? (
                        <span className="px-2.5 py-1 rounded-full bg-[#9e2431]/10 text-[#9e2431] text-xs font-semibold">
                          Terbuka
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#6f4e56]/15 text-[#6f4e56] text-xs font-semibold">
                          <Lock className="w-3 h-3" />
                          <span>Terkunci</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h4 className="text-lg font-bold text-[#2b171b]">{lvl.title}</h4>
                      <p className="text-sm text-[#6f4e56] leading-relaxed">{lvl.subtitle}</p>
                    </div>

                    <div className="bg-[#f9eaed] rounded-2xl p-3.5 space-y-1.5 text-xs text-[#6f4e56]">
                      <div className="flex justify-between">
                        <span>Timer per Soal</span>
                        <span className="font-semibold text-[#2b171b]">
                          {lvl.timePerQuestion} detik
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Skor Terbaik</span>
                        <span className="font-semibold text-[#9e2431]">{bestScore} poin</span>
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
                        : 'bg-[#e5c1c9] text-[#6d7380] cursor-not-allowed'
                    }`}
                  >
                    {isUnlocked ? `Mulai Level ${lvl.level}` : `Selesaikan Level ${lvl.level - 1}`}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        {/* 3B. Game Latihan Cepat */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#9e2431] px-1">
            Game Latihan Cepat (Bebas Pilih)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
            <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
                    聴解テスト • Listening
                  </span>
                  {isListeningDone && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-[11px] font-bold">
                      <span>Selesai</span>
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <h4 className="text-lg font-bold text-[#2b171b]">Kuis Mendengar</h4>
                <p className="text-xs sm:text-sm text-[#6f4e56]">
                  Dengar pelafalan Jepang lalu pilih huruf Hiragana yang tepat.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenListening}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-semibold text-sm shadow-md transition cursor-pointer"
              >
                <Headphones className="w-4 h-4" />
                <span>Mulai Listening</span>
              </button>
            </div>

            <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-widest uppercase text-[#b83b4a]">
                    組み合わせ • Matching
                  </span>
                  {isMatchingDone && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-[11px] font-bold">
                      <span>Selesai</span>
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <h4 className="text-lg font-bold text-[#2b171b]">Cocokkan Bentuk &amp; Bacaan</h4>
                <p className="text-xs sm:text-sm text-[#6f4e56]">
                  Pasangkan bentuk huruf Hiragana dengan cara bacanya secara acak.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMatching}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] text-white font-semibold text-sm shadow-md transition cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>Main Cocokkan</span>
              </button>
            </div>

            <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-widest uppercase text-[#c83e37]">
                    銀河射撃 • Galaxy Shooter
                  </span>
                  {isShooterDone && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b83b4a]/15 text-[#b83b4a] text-[11px] font-bold">
                      <span>Selesai</span>
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <h4 className="text-lg font-bold text-[#2b171b]">Pesawat Mimis Hiragana</h4>
                <p className="text-xs sm:text-sm text-[#6f4e56]">
                  Hindari tabrakan &amp; tembak huruf musuh memakai mimis cara baca yang sesuai.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenShooter}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                <span>Main Galaxy Shooter</span>
              </button>
            </div>

            <div className="rounded-3xl bg-[#fffafb] p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-widest uppercase text-[#9e2431]">
                    語彙の復習 • Spaced Review
                  </span>
                </div>
                <h4 className="text-lg font-bold text-[#2b171b]">Pengulangan Kosakata</h4>
                <p className="text-xs sm:text-sm text-[#6f4e56]">
                  Latih arti dan pelafalan. Kata yang sulit akan dijadwalkan lebih cepat untuk diulang.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenVocabularyReview}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white font-semibold text-sm shadow-md transition cursor-pointer"
              >
                <Brain className="w-4 h-4" />
                <span>Mulai Pengulangan</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer / Granular Reset per Section */}
      <footer className="bg-[#fffafb] rounded-3xl p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.1)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6f4e56]">
          <p className="font-semibold text-[#2b171b]">
            Reset Progres per Bagian (hanya mereset bagian yang dipilih)
          </p>
          <p>Progres &amp; skor tersimpan otomatis di browser.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => onResetSection('level1')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Level 1</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('level2')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Level 2</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('level3')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Level 3</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('weak')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Huruf Lemah</span>
          </button>
          <button
            type="button"
            onClick={() => onResetSection('writing')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Menulis</span>
          </button>
          <button
            type="button"
            onClick={onResetProgress}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#c83e37]/15 hover:bg-[#c83e37]/25 text-[#c83e37] font-semibold transition cursor-pointer sm:ml-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Semua</span>
          </button>
        </div>
      </footer>
    </main>
  )
}

export default LevelSelect
