'use client'

import { CloudOff, RefreshCw } from 'lucide-react'

interface SakuraOfflineBannerProps {
  isOffline: boolean
  pendingCount: number
  syncing: boolean
  onRetrySync: () => void
}

export default function SakuraOfflineBanner({
  isOffline,
  pendingCount,
  syncing,
  onRetrySync,
}: SakuraOfflineBannerProps) {
  if (!isOffline && pendingCount <= 0) return null

  return (
    <div className="mx-auto w-full max-w-7xl px-3 sm:px-6 mb-3">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#fff0ef] px-4 py-2.5 ring-1 ring-[#e8cdd3] shadow-xs"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7d061d] text-white">
            <span className="font-jp-serif text-xs font-bold">桜</span>
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#fffafb] text-[#c83e37]"
            >
              <CloudOff className="h-2.5 w-2.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#7d061d]">
              {isOffline
                ? 'オフライン • Mode Offline Aktif'
                : 'Menyinkronkan Progres Tersimpan'}
            </p>
            <p className="text-[11px] text-[#6f4e56] truncate">
              {pendingCount > 0
                ? `${pendingCount} progres menunggu koneksi untuk disinkronkan otomatis.`
                : 'Materi dari cache lokal tetap bisa dipelajari.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={syncing || isOffline}
          onClick={onRetrySync}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#7d061d] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#610516] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Menyinkronkan...' : 'Coba Sinkron'}</span>
        </button>
      </div>
    </div>
  )
}
