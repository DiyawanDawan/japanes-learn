'use client'

import {
  Brain,
  Check,
  Crosshair,
  Gamepad2,
  Headphones,
  Layers,
  Lock,
  PenTool,
  Play,
  Sword,
} from 'lucide-react'
import { LEVEL1_STAGES, LEVEL_CONFIG } from '@/data/hiraganaData'
import type { LanguageUiConfig } from '@/types/curriculum'
import type { ProgressState } from '@/utils/storage'

interface GameCardItem {
  id: string
  category: 'utama' | 'arcade'
  title: string
  subtitle: string
  badge?: string
  done: boolean
  locked: boolean
  lockReason?: string
  icon: typeof Play
  action: () => void
}

interface GameHubViewProps {
  progress: ProgressState
  uiConfig: LanguageUiConfig
  onSelectLevel: (level: number) => void
  onOpenListening: () => void
  onOpenMatching: () => void
  onOpenShooter: () => void
  onOpenKotoBlade: () => void
  onOpenVocabularyReview: () => void
  onOpenWritingQuiz: () => void
}

export default function GameHubView({
  progress,
  uiConfig,
  onSelectLevel,
  onOpenListening,
  onOpenMatching,
  onOpenShooter,
  onOpenKotoBlade,
  onOpenVocabularyReview,
  onOpenWritingQuiz,
}: GameHubViewProps) {
  const completedSections = progress.completedSections || []
  const level1Cfg = LEVEL_CONFIG[1]
  const level2Cfg = LEVEL_CONFIG[2]
  const level3Cfg = LEVEL_CONFIG[3]

  const allGames: GameCardItem[] = [
    {
      id: 'level1',
      category: 'utama',
      title: level1Cfg?.title || 'Level 1: Tebak Huruf Bertahap',
      subtitle: `${progress.completedStages?.length || 0}/${LEVEL1_STAGES.length} tahap lulus • Skor terbaik: ${progress.bestScores[1] ?? 0}`,
      badge: 'Progres Bertahap',
      done: progress.completedLevels.includes(1),
      locked: false,
      icon: Play,
      action: () => onSelectLevel(1),
    },
    {
      id: 'level2',
      category: 'utama',
      title: level2Cfg?.title || 'Level 2: Susun Kata Hiragana',
      subtitle: `Susun kata sesuai arti • Skor terbaik: ${progress.bestScores[2] ?? 0}`,
      badge: 'Progres Bertahap',
      done: progress.completedLevels.includes(2),
      locked: progress.unlockedLevel < 2,
      lockReason: 'Selesaikan Level 1 terlebih dahulu',
      icon: Layers,
      action: () => onSelectLevel(2),
    },
    {
      id: 'level3',
      category: 'utama',
      title: level3Cfg?.title || 'Level 3: Tulis Kata Hiragana',
      subtitle: `Ketik kata sesuai arti • Skor terbaik: ${progress.bestScores[3] ?? 0}`,
      badge: 'Progres Bertahap',
      done: progress.completedLevels.includes(3),
      locked: progress.unlockedLevel < 3,
      lockReason: 'Selesaikan Level 2 terlebih dahulu',
      icon: PenTool,
      action: () => onSelectLevel(3),
    },
    {
      id: 'matching',
      category: 'arcade',
      title: 'Cocokkan Bentuk & Bacaan',
      subtitle: 'Pasangkan huruf dan romaji secara acak untuk melatih kecepatan mata.',
      badge: 'Bebas Pilih',
      done: completedSections.includes('matching'),
      locked: false,
      icon: Layers,
      action: onOpenMatching,
    },
    {
      id: 'listening',
      category: 'arcade',
      title: 'Kuis Mendengar',
      subtitle: 'Dengarkan pelafalan asli & pilih jawaban yang tepat.',
      badge: 'Bebas Pilih',
      done: completedSections.includes('listening'),
      locked: false,
      icon: Headphones,
      action: onOpenListening,
    },
    {
      id: 'shooter',
      category: 'arcade',
      title: 'Pesawat Mimis Hiragana',
      subtitle: 'Tembak musuh Hiragana dengan mimis huruf latin dalam arena arcade.',
      badge: 'Arcade',
      done: completedSections.includes('shooter'),
      locked: false,
      icon: Crosshair,
      action: onOpenShooter,
    },
    {
      id: 'vocabulary',
      category: 'arcade',
      title: 'Pengulangan Kosakata',
      subtitle: 'Latih arti & pelafalan kosakata dengan jadwal ulang pintar.',
      badge: 'SRS',
      done: false,
      locked: false,
      icon: Brain,
      action: onOpenVocabularyReview,
    },
  ]

  if (uiConfig.enableWritingCanvas) {
    allGames.push({
      id: 'writing-quiz',
      category: 'arcade',
      title: 'Game Menulis Hiragana',
      subtitle: 'Tampil romaji, lalu tulis bentuk hurufnya langsung di kanvas.',
      badge: 'Kanvas',
      done: completedSections.includes('writing-quiz'),
      locked: false,
      icon: PenTool,
      action: onOpenWritingQuiz,
    })
  }

  if (uiConfig.enableKotoBlade) {
    allGames.push({
      id: 'kotoblade',
      category: 'arcade',
      title: 'KotoBlade RPG (Tebas Monster)',
      subtitle: 'Timer 5 detik, Fever 2x, Monster Bangkit & Peti Misteri.',
      badge: 'RPG',
      done: false,
      locked: false,
      icon: Sword,
      action: onOpenKotoBlade,
    })
  }

  const primaryGames = allGames.filter((g) => g.category === 'utama')
  const arcadeGames = allGames.filter((g) => g.category === 'arcade')

  const renderCard = (game: GameCardItem) => {
    const Icon = game.icon
    return (
      <button
        key={game.id}
        type="button"
        disabled={game.locked}
        onClick={game.action}
        className={`group flex flex-col justify-between gap-4 rounded-3xl p-5 text-left transition ${
          game.locked
            ? 'bg-[#f2e2e5]/85 opacity-75 cursor-not-allowed'
            : game.done
              ? 'bg-[#fffafb] ring-1 ring-[#005e5a]/30 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(0,94,90,0.25)] cursor-pointer'
              : 'bg-[#fffafb] ring-1 ring-[#f0dce0] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(125,6,29,0.24)] cursor-pointer'
        }`}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm transition-transform group-hover:scale-105 ${
                game.locked
                  ? 'bg-[#e5cfd4] text-[#6f4e56]'
                  : game.done
                    ? 'bg-[#005e5a] text-white'
                    : 'bg-[#7d061d] text-white'
              }`}
            >
              {game.locked ? (
                <Lock className="h-5 w-5" />
              ) : game.done ? (
                <Check className="h-5 w-5" />
              ) : (
                <Icon className="h-5 w-5" />
              )}
            </div>

            {game.badge && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  game.locked
                    ? 'bg-[#6f4e56]/15 text-[#6f4e56]'
                    : game.done
                      ? 'bg-[#005e5a]/12 text-[#005e5a]'
                      : 'bg-[#f9eaed] text-[#7d061d]'
                }`}
              >
                {game.locked ? 'Terkunci' : game.done ? 'Selesai' : game.badge}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
              {game.title}
            </h3>
            <p className="text-xs text-[#6f4e56] leading-relaxed">
              {game.locked ? game.lockReason || 'Terkunci' : game.subtitle}
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            game.locked
              ? 'bg-[#e5cfd4] text-[#6f4e56]'
              : game.done
                ? 'bg-[#005e5a]/12 text-[#005e5a] group-hover:bg-[#005e5a] group-hover:text-white'
                : 'bg-[#7d061d] text-white group-hover:bg-[#610516]'
          }`}
        >
          {game.locked ? (
            <>
              <Lock className="h-3.5 w-3.5" />
              <span>Terkunci</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>{game.done ? 'Main Lagi' : 'Main Sekarang'}</span>
            </>
          )}
        </div>
      </button>
    )
  }

  return (
    <div className="space-y-7">
      <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-16px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#9e2431]">
              <Gamepad2 className="h-4 w-4" />
              <span>Tantangan Utama (Level 1–3)</span>
            </span>
            <h2 className="text-lg font-extrabold text-[#2b171b]">
              Ujian Level Bertahap
            </h2>
            <p className="text-xs text-[#6f4e56]">
              Pilih arena game bebas kapan saja; level di dalam tantangan utama tetap terbuka berurutan.
            </p>
          </div>
          <span className="self-start sm:self-center rounded-full bg-[#f9eaed] px-3 py-1 text-xs font-bold text-[#7d061d]">
            Level Terbuka: {progress.unlockedLevel} / 3
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {primaryGames.map(renderCard)}
        </div>
      </section>

      <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-16px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            <Sword className="h-4 w-4" />
            <span>Arena Arcade &amp; Latihan Bebas</span>
          </span>
          <h2 className="text-lg font-extrabold text-[#2b171b]">
            Pilih Game Favoritmu
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {arcadeGames.map(renderCard)}
        </div>
      </section>
    </div>
  )
}
