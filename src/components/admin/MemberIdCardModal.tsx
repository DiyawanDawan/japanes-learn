'use client'

import { Check, Copy, ExternalLink, Printer, RotateCw } from 'lucide-react'
import { useState } from 'react'
import AdminModal from './AdminModal'
import type { ManagedUser } from './types'

function roleInfo(role: ManagedUser['role']) {
  if (role === 'super_admin') {
    return {
      label: 'Admin AwanNippon',
      headerBg: 'bg-[#2b171b]',
      badgeBg: 'bg-[#2b171b] text-white',
      border: 'border-[#2b171b]/40',
    }
  }
  if (role === 'teacher') {
    return {
      label: 'Guru / Pengajar',
      headerBg: 'bg-[#005e5a]',
      badgeBg: 'bg-[#e6f3f2] text-[#005e5a]',
      border: 'border-[#005e5a]/35',
    }
  }
  return {
    label: 'Pelajar',
    headerBg: 'bg-[#7d061d]',
    badgeBg: 'bg-[#ffe9e8] text-[#7d061d]',
    border: 'border-[#7d061d]/30',
  }
}

function getInitials(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'A'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function languageLabel(code?: string | null) {
  const c = (code || 'ja').toLowerCase()
  if (c === 'en') return 'Bahasa Inggris'
  if (c === 'ko') return 'Bahasa Korea'
  if (c === 'zh') return 'Bahasa Mandarin'
  if (c === 'id') return 'Bahasa Indonesia'
  return 'Bahasa Jepang'
}

export default function MemberIdCardModal({
  user,
  onClose,
}: {
  user: ManagedUser | null
  onClose: () => void
}) {
  const [showBack, setShowBack] = useState(false)
  const [isLandscape, setIsLandscape] = useState(true)
  const [copied, setCopied] = useState(false)

  if (!user) return null

  const info = roleInfo(user.role)
  const memberCode = user.memberCode || `AN-${new Date(user.createdAt).getFullYear()}-${user.id.slice(-6).toUpperCase()}`
  const initials = getInitials(user.name)
  const joinedYear = new Date(user.createdAt).getFullYear()
  const issuedLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const verifyHref = `/verify/${encodeURIComponent(memberCode)}`
  const levelText = `Level ${user.progress?.unlockedLevel ?? 1}`
  const langAndLevel = `${languageLabel(user.activeLanguageCode)} — ${levelText}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(memberCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  }

  return (
    <AdminModal
      open={!!user}
      title="Kartu Anggota Digital"
      subtitle={`${user.name} • ${memberCode}`}
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Card Preview */}
        <div className="flex justify-center">
          <div
            onClick={() => setShowBack((v) => !v)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setShowBack((v) => !v)
              }
            }}
            className={`cursor-pointer select-none overflow-hidden rounded-2xl border-2 bg-white shadow-[0_18px_40px_-20px_rgba(74,18,25,0.4)] transition-transform duration-300 hover:scale-[1.01] ${info.border} ${
              isLandscape ? 'w-full max-w-[400px] aspect-[85.6/53.98]' : 'w-full max-w-[260px] aspect-[53.98/85.6]'
            } flex flex-col`}
          >
            {!showBack ? (
              <>
                <div className={`${info.headerBg} px-4 py-2.5 text-white flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center font-serif font-bold text-sm shrink-0">
                      雲
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold leading-tight truncate">AwanNippon</p>
                      <p className="text-[9px] font-semibold tracking-wider text-white/80">
                        KARTU ANGGOTA
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
                    会員証
                  </span>
                </div>

                <div
                  className={`flex-1 p-4 flex ${
                    isLandscape ? 'flex-row items-center gap-3.5' : 'flex-col items-center justify-center text-center gap-2.5'
                  }`}
                >
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className={`${isLandscape ? 'h-16 w-16' : 'h-20 w-20'} rounded-xl object-cover border border-[#dfbfbe] shrink-0`}
                    />
                  ) : (
                    <div
                      className={`${isLandscape ? 'h-16 w-16 text-lg' : 'h-20 w-20 text-2xl'} rounded-xl font-extrabold flex items-center justify-center shrink-0 ${info.badgeBg}`}
                    >
                      {initials}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-extrabold text-[#251818] truncate">
                      {user.name}
                    </p>
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${info.badgeBg}`}>
                      {info.label}
                    </span>
                    <p className="font-mono text-[11px] font-bold text-[#584141]">
                      {memberCode}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-bold text-[#251818] truncate">{langAndLevel}</span>
                  <span className="font-semibold text-[#584141] shrink-0">Sejak {joinedYear}</span>
                </div>
              </>
            ) : (
              <>
                <div className={`${info.headerBg} h-2 w-full`} />
                <div className="flex-1 p-4 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="flex items-center gap-2">
                    <div className={`h-6 w-6 rounded-md ${info.headerBg} text-white flex items-center justify-center text-xs font-serif font-bold`}>
                      雲
                    </div>
                    <p className="text-xs font-extrabold text-[#251818]">AwanNippon</p>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#584141] max-w-[260px]">
                    Kartu anggota digital resmi AwanNippon. Buka tautan verifikasi untuk memeriksa keaslian kartu ini.
                  </p>
                  <div className="rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3 py-2">
                    <p className="text-[10px] font-semibold text-[#584141]">Kode Verifikasi</p>
                    <p className="font-mono text-sm font-extrabold text-[#251818]">{memberCode}</p>
                  </div>
                </div>
                <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-bold text-[#7d061d] truncate">awannippon.vercel.app</span>
                  <span className="text-[#584141] shrink-0">Terbit: {issuedLabel}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-[#6f4e56]">
          {showBack ? 'Sisi Belakang' : 'Sisi Depan'} • Klik kartu untuk memutar
        </p>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setIsLandscape(true)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              isLandscape ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
            }`}
          >
            Mendatar
          </button>
          <button
            type="button"
            onClick={() => setIsLandscape(false)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              !isLandscape ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
            }`}
          >
            Tegak
          </button>
          <button
            type="button"
            onClick={() => setShowBack((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0ef] px-4 py-1.5 text-xs font-semibold text-[#251818] hover:bg-[#ffe9e8] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            {showBack ? 'Lihat Depan' : 'Putar Kartu'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#f0dce0] pt-4">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#005e5a]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Disalin' : 'Salin ID'}
          </button>
          <a
            href={verifyHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Halaman Verifikasi
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-bold text-white hover:bg-[#9e2431] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>
    </AdminModal>
  )
}
