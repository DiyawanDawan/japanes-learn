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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/60 backdrop-blur-sm p-4"
    >
      <section className="relative w-full max-w-md space-y-5 rounded-3xl bg-[#fffafb] p-6 shadow-[0_25px_60px_-15px_rgba(15,28,48,0.45)] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup profil"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] transition hover:bg-[#f2d6dc] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="space-y-1 pr-8">
          <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            道場 • Profil Dojo
          </span>
          <h2 id="profile-title" className="text-2xl font-bold text-[#2b171b]">
            Profil Pemain
          </h2>
        </header>

        <div className="rounded-2xl bg-[#f9eaed] p-4">
          <p className="font-bold text-[#9e2431]">{user.name}</p>
          <p className="mt-1 flex items-center gap-2 break-all text-sm text-[#6f4e56]">
            <Mail className="h-4 w-4 shrink-0" />
            {user.email}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#9e2431] p-4 text-white">
            <div className="flex items-center gap-2 text-[#f9d7de]">
              <Award className="h-4 w-4" />
              <span className="text-xs font-semibold">XP Terkumpul</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{progress.xp}</p>
          </div>
          <div className="rounded-2xl bg-[#b83b4a]/10 p-4 text-[#9e2431]">
            <div className="flex items-center gap-2 text-[#b83b4a]">
              <Trophy className="h-4 w-4" />
              <span className="text-xs font-semibold">Level Terbuka</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{progress.unlockedLevel} / 3</p>
          </div>
        </div>

        <p className="text-xs text-[#6f4e56]">
          {progress.completedLevels.length} level selesai. XP bertambah saat kamu mendapatkan skor
          dari latihan dan permainan.
        </p>
      </section>
    </div>
  )
}

export default ProfileModal
