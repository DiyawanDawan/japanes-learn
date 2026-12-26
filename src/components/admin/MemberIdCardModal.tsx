'use client'

import { Check, Copy, Download, ExternalLink, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  downloadMemberIdCardPdf,
  generateQrDataUrl,
} from '@/lib/idCardPdf'
import AdminModal from './AdminModal'
import CorporateWaveIdBack from './CorporateWaveIdBack'
import CorporateWaveIdFront from './CorporateWaveIdFront'
import type { ManagedUser } from './types'

function roleInfo(role: ManagedUser['role']) {
  if (role === 'super_admin') {
    return {
      label: 'Admin AwanNippon',
      headerBg: 'bg-[#7d061d]',
      badgeBg: 'bg-[#7d061d] text-white',
      border: 'border-[#7d061d]/40',
    }
  }
  if (role === 'teacher') {
    return {
      label: 'Guru / Pengajar',
      headerBg: 'bg-[#7d061d]',
      badgeBg: 'bg-[#9e2431]/12 text-[#7d061d]',
      border: 'border-[#7d061d]/35',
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
  if (c === 'de') return 'Bahasa Jerman'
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
  const [isLandscape, setIsLandscape] = useState(false)
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [qrUrl, setQrUrl] = useState('')

  const memberCode = user
    ? user.memberCode ||
      `AN-${new Date(user.createdAt).getFullYear()}-${user.id.slice(-6).toUpperCase()}`
    : ''

  const verifyPath = `/verify/${encodeURIComponent(memberCode)}`
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://awannippon.vercel.app'
  const verifyFullUrl = `${origin}${verifyPath}`
  const websiteLabel = origin.replace(/^https?:\/\//, '')

  useEffect(() => {
    if (!user || !memberCode) return
    let alive = true
    generateQrDataUrl(verifyFullUrl)
      .then((url) => {
        if (alive) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user, memberCode, verifyFullUrl])

  if (!user) return null

  const info = roleInfo(user.role)
  const initials = getInitials(user.name)
  const joinedYear = new Date(user.createdAt).getFullYear()
  const issuedLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const levelText = `Level ${user.progress?.unlockedLevel ?? 1}`
  const langName = languageLabel(user.activeLanguageCode)
  const langAndLevel = `${langName} - ${levelText}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(memberCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  }

  const idCardLanguageValue =
    user.activeLanguages && user.activeLanguages.length > 1
      ? (() => {
          const shortNames = user.activeLanguages.map((c) =>
            languageLabel(c).replace(/^Bahasa\s+/i, ''),
          )
          return `${shortNames.slice(0, 2).join(', ')}${shortNames.length > 2 ? ` +${shortNames.length - 2}` : ''}`
        })()
      : user.activeLanguages && user.activeLanguages.length === 1
        ? languageLabel(user.activeLanguages[0])
        : langName

  const handleDownloadPdf = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      await downloadMemberIdCardPdf(
        {
          name: user.name,
          role: user.role,
          memberCode,
          avatarUrl: user.avatarUrl,
          email: user.email,
          languageName: idCardLanguageValue,
          levelLabel: levelText,
          joinedYear,
          issuedDateLabel: issuedLabel,
          verifyUrl: verifyFullUrl,
          websiteLabel,
        },
        isLandscape,
      )
    } finally {
      setDownloading(false)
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
            className={`cursor-pointer select-none overflow-hidden rounded-[22px] border-2 bg-white shadow-[0_22px_50px_-20px_rgba(74,18,25,0.42)] transition-transform duration-300 hover:scale-[1.015] ${info.border} ${
              isLandscape
                ? 'w-full max-w-[400px] aspect-[85.6/53.98]'
                : 'w-full max-w-[264px] aspect-[53.98/85.6]'
            } flex flex-col`}
          >
            {!showBack ? (
              isLandscape ? (
                <>
                  <div className={`${info.headerBg} px-4 py-2.5 text-white flex items-center justify-between gap-2`}>
                    <div className="flex items-center gap-2 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/logo_awannippon.jpeg"
                        alt="Logo AwanNippon"
                        className="h-7 w-7 rounded-lg object-cover bg-white shrink-0"
                      />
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

                  <div className="flex-1 p-4 flex flex-row items-center gap-3.5">
                    {user.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="h-16 w-16 rounded-xl object-cover border border-[#dfbfbe] shrink-0"
                      />
                    ) : (
                      <div
                        className={`h-16 w-16 text-lg rounded-xl font-extrabold flex items-center justify-center shrink-0 ${info.badgeBg}`}
                      >
                        {initials}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-extrabold text-[#251818] truncate">{user.name}</p>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${info.badgeBg}`}
                      >
                        {info.label}
                      </span>
                      <p className="font-mono text-[11px] font-bold text-[#584141]">{memberCode}</p>
                    </div>
                  </div>

                  <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-[#251818] truncate">{langAndLevel}</span>
                    <span className="font-semibold text-[#584141] shrink-0">Sejak {joinedYear}</span>
                  </div>
                </>
              ) : (
                <CorporateWaveIdFront
                  name={user.name}
                  roleLabel={info.label}
                  memberCode={memberCode}
                  avatarUrl={user.avatarUrl}
                  initials={initials}
                  email={user.email}
                  thirdLabel="Bahasa"
                  thirdValue={idCardLanguageValue}
                />
              )
            ) : isLandscape ? (
              <>
                <div className={`${info.headerBg} h-2 w-full`} />
                <div className="flex-1 p-4 flex flex-row items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 text-left space-y-1.5">
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/logo_awannippon.jpeg"
                        alt="Logo AwanNippon"
                        className="h-6 w-6 rounded-md object-cover bg-white border border-[#dfbfbe] shrink-0"
                      />
                      <p className="text-xs font-extrabold text-[#251818]">AwanNippon</p>
                    </div>
                    <p className="text-[10px] leading-relaxed text-[#584141]">
                      Kartu anggota resmi AwanNippon. Apabila menemukan kartu ini, harap kembalikan ke pemilik atau hubungi situs resmi.
                    </p>
                    <p className="font-mono text-[10px] font-extrabold text-[#251818]">
                      ID: {memberCode}
                    </p>
                  </div>

                  {qrUrl ? (
                    <div className="shrink-0 flex flex-col items-center gap-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrUrl}
                        alt="QR Verifikasi Kartu Anggota"
                        className="h-20 w-20 rounded-lg border border-[#dfbfbe] bg-white p-1"
                      />
                      <span className="text-[9px] font-bold text-[#584141]">Pindai Verifikasi</span>
                    </div>
                  ) : null}
                </div>
                <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-bold text-[#7d061d] truncate">{websiteLabel}</span>
                  <span className="text-[#584141] shrink-0">Terbit: {issuedLabel}</span>
                </div>
              </>
            ) : (
              <CorporateWaveIdBack
                memberCode={memberCode}
                qrUrl={qrUrl}
                websiteLabel={websiteLabel}
                issuedLabel={issuedLabel}
                subjects={user.teachingSubjects}
                isStudent={user.role === 'student'}
              />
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
            href={verifyPath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Verifikasi QR
          </a>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading ? 'Menyiapkan PDF...' : 'Unduh Kartu (PDF)'}
          </button>
        </div>
      </div>
    </AdminModal>
  )
}
