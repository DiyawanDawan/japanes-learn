'use client'

import { Award, Mail, Trophy, X } from 'lucide-react'

interface ProfileModalProps {
  user: {
    name: string
    email: string
  }
  progress: {
    xp: number
    unlockedLevel: number
    completedLevels: number[]
  }
  onClose: () => void
}

function ProfileModal({ user, progress, onClose }: ProfileModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1c30]/60 backdrop-blur-sm p-4"
    >
      <section className="relative w-full max-w-md space-y-5 rounded-3xl bg-[#fffdf8] p-6 shadow-[0_25px_60px_-15px_rgba(15,28,48,0.45)] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup profil"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f6f1e7] text-[#1f2430] transition hover:bg-[#e9e1d2] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="space-y-1 pr-8">
          <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            道場 • Profil Dojo
          </span>
          <h2 id="profile-title" className="text-2xl font-bold text-[#1f2430]">
            Profil Pemain
          </h2>
        </header>

        <div className="rounded-2xl bg-[#f6f1e7] p-4">
          <p className="font-bold text-[#1d3557]">{user.name}</p>
          <p className="mt-1 flex items-center gap-2 break-all text-sm text-[#5d6473]">
            <Mail className="h-4 w-4 shrink-0" />
            {user.email}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#1d3557] p-4 text-white">
            <div className="flex items-center gap-2 text-[#cbd5e1]">
              <Award className="h-4 w-4" />
              <span className="text-xs font-semibold">XP Terkumpul</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{progress.xp}</p>
          </div>
          <div className="rounded-2xl bg-[#3f6a4f]/10 p-4 text-[#1d3557]">
            <div className="flex items-center gap-2 text-[#3f6a4f]">
              <Trophy className="h-4 w-4" />
              <span className="text-xs font-semibold">Level Terbuka</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{progress.unlockedLevel} / 3</p>
          </div>
        </div>

        <p className="text-xs text-[#5d6473]">
          {progress.completedLevels.length} level selesai. XP bertambah saat kamu mendapatkan skor
          dari latihan dan permainan.
        </p>
      </section>
    </div>
  )
}

export default ProfileModal
