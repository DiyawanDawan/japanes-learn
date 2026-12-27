'use client'

import {
  Flame,
  Gift,
  Lock,
  RefreshCw,
  Snowflake,
  Sparkles,
  Trophy,
  Zap,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { playChestSound } from '@/utils/sound'

export interface QuestItem {
  id: string
  code: string
  period: 'daily' | 'monthly' | string
  periodKey: string
  metricType: string
  title: string
  subtitle: string | null
  targetValue: number
  currentValue: number
  rewardXp: number
  rewardFreeze: number
  chestTier: string
  iconKey: string
  completed: boolean
  claimed: boolean
}

export interface QuestsSnapshot {
  streakDays: number
  weekDays: boolean[]
  freezeCount: number
  energy: number
  quests: QuestItem[]
}

interface QuestsViewProps {
  playerKey: string
  languageCode: string
  isAuthenticated: boolean
  enableStreakFreeze: boolean
  enableEnergySystem: boolean
  onOpenAuth: () => void
  onRewardClaimed: (rewardXp: number, rewardFreeze: number) => void
  onBack: () => void
  onSnapshotLoaded?: (snap: QuestsSnapshot) => void
}

const WEEK_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

function getChestLabel(tier: string): { label: string; style: string } {
  switch (tier.toLowerCase()) {
    case 'jumbo':
    case 'gold':
      return { label: 'Peti Jumbo', style: 'bg-[#7d061d] text-white' }
    case 'rare':
    case 'silver':
      return { label: 'Peti Langka', style: 'bg-[#c83e37] text-white' }
    default:
      return { label: 'Peti Hadiah', style: 'bg-[#005e5a] text-white' }
  }
}

export default function QuestsView({
  playerKey,
  languageCode,
  isAuthenticated,
  enableStreakFreeze,
  enableEnergySystem,
  onOpenAuth,
  onRewardClaimed,
  onBack,
  onSnapshotLoaded,
}: QuestsViewProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const [snapshot, setSnapshot] = useState<QuestsSnapshot>({
    streakDays: 0,
    weekDays: [false, false, false, false, false, false, false],
    freezeCount: 0,
    energy: 25,
    quests: [],
  })

  const loadQuests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(
        `/api/quests?playerKey=${encodeURIComponent(playerKey)}&lang=${encodeURIComponent(languageCode)}`,
      )
      const json = await res.json()
      if (!json?.ok) {
        setError(json?.message || 'Gagal memuat daftar misi.')
      } else {
        const nextSnap: QuestsSnapshot = {
          streakDays: Number(json.streak?.days ?? 0),
          weekDays: Array.isArray(json.streak?.weekDays)
            ? json.streak.weekDays
            : [false, false, false, false, false, false, false],
          freezeCount: Number(json.streak?.freezeCount ?? 0),
          energy: Number(json.energy ?? 25),
          quests: Array.isArray(json.quests) ? json.quests : [],
        }
        setSnapshot(nextSnap)
        onSnapshotLoaded?.(nextSnap)
      }
    } catch {
      setError('Tidak dapat terhubung ke server misi.')
    } finally {
      setLoading(false)
    }
  }, [languageCode, onSnapshotLoaded, playerKey])

  useEffect(() => {
    loadQuests()
  }, [loadQuests])

  const handleClaim = async (quest: QuestItem) => {
    if (!quest.completed || quest.claimed || claimingId) return
    setClaimingId(quest.id)
    setToast('')
    try {
      const res = await fetch('/api/quests/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerKey,
          lang: languageCode,
          questId: quest.id,
          periodKey: quest.periodKey,
        }),
      })
      const json = await res.json()
      if (!json?.ok) {
        setError(json?.message || 'Gagal mengklaim hadiah.')
      } else {
        playChestSound()
        const xp = Number(json.rewardXp ?? quest.rewardXp)
        const freeze = Number(json.rewardFreeze ?? quest.rewardFreeze)
        setToast(
          freeze > 0
            ? `Berhasil klaim +${xp} XP & +${freeze} Pelindung Streak!`
            : `Berhasil klaim +${xp} XP!`,
        )
        setSnapshot((prev) => ({
          ...prev,
          freezeCount: prev.freezeCount + freeze,
          quests: prev.quests.map((q) => (q.id === quest.id ? { ...q, claimed: true } : q)),
        }))
        onRewardClaimed(xp, freeze)
      }
    } catch {
      setError('Gagal terhubung ke server saat mengklaim hadiah.')
    } finally {
      setClaimingId(null)
    }
  }

  const dailyQuests = snapshot.quests.filter((q) => q.period !== 'monthly')
  const monthlyQuests = snapshot.quests.filter((q) => q.period === 'monthly')

  const renderQuestCard = (quest: QuestItem) => {
    const pct = Math.min(100, Math.round((quest.currentValue / Math.max(1, quest.targetValue)) * 100))
    const chest = getChestLabel(quest.chestTier)
    const isClaiming = claimingId === quest.id

    return (
      <div
        key={quest.id}
        className={`rounded-3xl p-4 sm:p-5 ring-1 transition flex flex-col gap-3 ${
          quest.claimed
            ? 'bg-[#005e5a]/6 ring-[#005e5a]/25'
            : quest.completed
              ? 'bg-[#fffafb] ring-[#c83e37]/40 shadow-[0_12px_28px_-14px_rgba(200,62,55,0.28)]'
              : 'bg-[#fffafb] ring-[#f0dce0]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                quest.claimed
                  ? 'bg-[#005e5a] text-white'
                  : quest.completed
                    ? 'bg-[#c83e37] text-white'
                    : 'bg-[#f9eaed] text-[#7d061d]'
              }`}
            >
              {quest.claimed ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <Gift className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-sm font-extrabold text-[#2b171b]">{quest.title}</h3>
              {quest.subtitle && (
                <p className="text-xs text-[#6f4e56] line-clamp-2">{quest.subtitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f9eaed] px-2 py-0.5 text-[10px] font-bold text-[#7d061d]">
                  <Sparkles className="h-3 w-3" />+{quest.rewardXp} XP
                </span>
                {quest.rewardFreeze > 0 && enableStreakFreeze && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef4f8] px-2 py-0.5 text-[10px] font-bold text-[#2f5d7c]">
                    <Snowflake className="h-3 w-3" />+{quest.rewardFreeze} Beku
                  </span>
                )}
              </div>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-[#f9eaed] px-2.5 py-1 text-[11px] font-extrabold text-[#7d061d]">
            {quest.currentValue}/{quest.targetValue}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f0dce0]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              quest.claimed || quest.completed ? 'bg-[#005e5a]' : 'bg-[#7d061d]'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Claim Action */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#6f4e56]">{pct}% selesai</span>
          {quest.claimed ? (
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#005e5a]/12 px-3 py-1.5 text-[11px] font-extrabold text-[#005e5a]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Diklaim
            </span>
          ) : quest.completed ? (
            <button
              type="button"
              disabled={isClaiming}
              onClick={() => handleClaim(quest)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold shadow-sm transition cursor-pointer disabled:opacity-60 ${chest.style}`}
            >
              <Gift className="h-3.5 w-3.5" />
              <span>{isClaiming ? 'Membuka...' : `Klaim ${chest.label}`}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] px-3 py-1.5 text-[11px] font-bold text-[#6f4e56]">
              <Lock className="h-3 w-3" />
              Belum Selesai
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <main className="page-container space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0]">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            毎日目標 • Target Belajar
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2b171b]">
            Misi &amp; Hadiah
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadQuests}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f9eaed] text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
            aria-label="Segarkan misi"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f9eaed] px-4 py-2.5 text-xs font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </button>
        </div>
      </div>

      {/* Guest Nudge */}
      {!isAuthenticated && (
        <div className="rounded-2xl bg-[#fff0ef] px-4 py-3.5 ring-1 ring-[#e8cdd3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[#7d061d]">
            Masuk ke akunmu agar progres Misi, Streak Freeze, dan Energi tersinkronisasi antara
            Android dan Website.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="shrink-0 rounded-xl bg-[#7d061d] px-4 py-2 text-xs font-bold text-white hover:bg-[#610516] cursor-pointer"
          >
            Masuk Sekarang
          </button>
        </div>
      )}

      {/* Streak + Freeze + Energy Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="sm:col-span-2 rounded-3xl bg-[#7d061d] p-5 text-white shadow-md space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                <Flame className="h-6 w-6 text-[#ffd0d5]" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#f9d7de]">
                  Daily Streak
                </p>
                <p className="text-2xl font-extrabold">{snapshot.streakDays} Hari Berturut</p>
              </div>
            </div>
            {enableStreakFreeze && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <Snowflake className="h-3.5 w-3.5" />
                {snapshot.freezeCount} Beku
              </span>
            )}
          </div>

          {/* 7-day strip */}
          <div className="grid grid-cols-7 gap-1.5 pt-1">
            {WEEK_LABELS.map((label, idx) => {
              const active = Boolean(snapshot.weekDays[idx])
              return (
                <div
                  key={label}
                  className={`rounded-xl py-1.5 text-center text-[10px] font-extrabold ${
                    active ? 'bg-white text-[#7d061d]' : 'bg-white/12 text-[#f9d7de]'
                  }`}
                >
                  {label}
                </div>
              )
            })}
          </div>
        </div>

        {enableEnergySystem && (
          <div className="rounded-3xl bg-[#fffafb] p-5 ring-1 ring-[#f0dce0] shadow-xs flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2 text-[#c83e37]">
              <Zap className="h-5 w-5 fill-current" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Energi Belajar</span>
            </div>
            <p className="text-4xl font-extrabold text-[#2b171b]">{snapshot.energy}</p>
            <p className="text-[11px] text-[#6f4e56]">
              Terisi otomatis setiap waktu agar ritme belajarmu tetap konsisten.
            </p>
          </div>
        )}
      </div>

      {toast && (
        <div className="rounded-2xl bg-[#005e5a] px-4 py-3 text-xs font-extrabold text-white flex items-center gap-2 shadow-sm">
          <Trophy className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[#c83e37]/10 px-4 py-3 text-xs font-semibold text-[#c83e37]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-14 text-center text-xs text-[#6f4e56] flex flex-col items-center gap-2">
          <RefreshCw className="h-5 w-5 animate-spin text-[#7d061d]" />
          <span>Memuat misi harian &amp; bulanan...</span>
        </div>
      ) : snapshot.quests.length === 0 ? (
        <div className="rounded-3xl bg-[#fffafb] p-8 text-center ring-1 ring-[#f0dce0] space-y-2">
          <p className="text-sm font-extrabold text-[#2b171b]">Belum Ada Misi Aktif</p>
          <p className="text-xs text-[#6f4e56]">
            Admin belum menambahkan template misi harian atau bulanan untuk bahasa ini.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {dailyQuests.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base sm:text-lg font-extrabold text-[#2b171b]">
                Misi Harian ({dailyQuests.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {dailyQuests.map(renderQuestCard)}
              </div>
            </section>
          )}

          {monthlyQuests.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base sm:text-lg font-extrabold text-[#2b171b]">
                Misi Bulanan ({monthlyQuests.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {monthlyQuests.map(renderQuestCard)}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  )
}
