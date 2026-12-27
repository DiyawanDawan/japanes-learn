'use client'

import { Flame, Snowflake, X } from 'lucide-react'

const WEEK_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

interface StreakCelebrationModalProps {
  streakDays: number
  weekDays: boolean[]
  freezeCount: number
  usedFreeze?: boolean
  onClose: () => void
  onOpenQuests?: () => void
}

export default function StreakCelebrationModal({
  streakDays,
  weekDays,
  freezeCount,
  usedFreeze = false,
  onClose,
  onOpenQuests,
}: StreakCelebrationModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3a0f16]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Perayaan Daily Streak"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl bg-[#fffafb] p-7 text-center shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div
          className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full shadow-md ${
            usedFreeze
              ? 'bg-[#e6f0f7] text-[#2f5d7c]'
              : 'bg-gradient-to-br from-[#c83e37] to-[#7d061d] text-white'
          }`}
        >
          {usedFreeze ? (
            <Snowflake className="h-10 w-10" />
          ) : (
            <Flame className="h-10 w-10 animate-pulse" />
          )}
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#c83e37]">
            {usedFreeze ? 'Streak Diselamatkan!' : 'Streak Harian Aktif!'}
          </p>
          <h3 className="text-3xl font-extrabold text-[#2b171b]">{streakDays} Hari</h3>
          <p className="text-xs text-[#6f4e56]">
            {usedFreeze
              ? 'Pelindung Streak otomatis menjaga konsistensimu hari ini.'
              : 'Kerja bagus! Belajar sedikit setiap hari membuat hafalan jauh lebih kuat.'}
          </p>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {WEEK_LABELS.map((label, idx) => {
            const active = Boolean(weekDays[idx])
            return (
              <div
                key={label}
                className={`rounded-xl py-2 text-[10px] font-extrabold ${
                  active ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                }`}
              >
                {label}
              </div>
            )
          })}
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eef4f8] px-3.5 py-1.5 text-xs font-bold text-[#2f5d7c]">
          <Snowflake className="h-3.5 w-3.5" />
          <span>Pelindung Streak tersedia: {freezeCount}</span>
        </div>

        <div className="flex flex-col gap-2">
          {onOpenQuests && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenQuests()
              }}
              className="w-full rounded-2xl bg-[#7d061d] py-3 text-xs font-extrabold text-white hover:bg-[#610516] cursor-pointer"
            >
              Lihat Misi &amp; Hadiah
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-[#f9eaed] py-2.5 text-xs font-bold text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
          >
            Lanjutkan Belajar
          </button>
        </div>
      </div>
    </div>
  )
}
