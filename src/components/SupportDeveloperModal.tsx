'use client'

import Image from 'next/image'
import { Check, Copy, ExternalLink, Heart, Link2, QrCode, X } from 'lucide-react'
import { useState } from 'react'
import qrImage from '../assets/image/traktir/QR.png'

const DEFAULT_SAWERIA_URL = 'https://saweria.co/awanjapan'

export interface PublicDonationInfo {
  recipient?: string | null
  channel?: string | null
  supportUrl?: string | null
  qrImageUrl?: string | null
  message?: string | null
  isActive?: boolean
}

interface SupportDeveloperModalProps {
  source: 'level-complete' | 'navbar'
  donationInfo?: PublicDonationInfo | null
  onClose: () => void
}

function getSafeDonationUrl(raw?: string | null): string {
  const trimmed = (raw || '').trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return DEFAULT_SAWERIA_URL
}

function SupportDeveloperModal({
  source,
  donationInfo,
  onClose,
}: SupportDeveloperModalProps) {
  const [viewMode, setViewMode] = useState<'qr' | 'link'>('qr')
  const [copied, setCopied] = useState(false)
  const [customQrFailed, setCustomQrFailed] = useState(false)

  const levelCompleted = source === 'level-complete'
  const supportUrl = getSafeDonationUrl(donationInfo?.supportUrl)
  const customQrUrl = (() => {
    const raw = (donationInfo?.qrImageUrl || '').trim()
    if (!raw || customQrFailed) return null
    if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(raw)) return raw
    if (/^https?:\/\//i.test(raw) || (raw.startsWith('/') && !raw.startsWith('//'))) return raw
    return null
  })()
  const recipient = donationInfo?.recipient?.trim() || 'AwanNippon'
  const channel = donationInfo?.channel?.trim() || 'QRIS / Saweria Resmi'
  const description =
    donationInfo?.message?.trim() ||
    (levelCompleted
      ? 'Kalau AwanNippon membantumu belajar, kamu boleh traktir pengembang melalui QR Code atau tautan resmi di bawah ini.'
      : 'Dukunganmu membantu pengembangan fitur baru dan server AwanNippon. Sepenuhnya sukarela.')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(supportUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-developer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <section
        className="relative w-full max-w-lg space-y-4 rounded-3xl bg-[#fffafb] p-5 sm:p-7 text-center shadow-[0_25px_60px_-15px_rgba(74,18,25,0.45)] max-h-[92dvh] flex flex-col overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup popup dukungan"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] transition hover:bg-[#f2d6dc] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="space-y-1.5 px-6 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#7d061d]">
            <Heart className="h-3.5 w-3.5" />
            {levelCompleted ? 'Level 1 Selesai' : 'Dukung AwanNippon'}
          </span>
          <h2 id="support-developer-title" className="text-xl sm:text-2xl font-extrabold text-[#2b171b]">
            {levelCompleted ? 'Mantap! Semua tahap Hiragana dikuasai' : `Dukung ${recipient} | Saweria`}
          </h2>
          <p className="text-xs sm:text-sm text-[#6f4e56]">{description}</p>
        </header>

        {/* Mode Switcher: QR Code (default) vs Link Tautan */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#f9eaed] p-1 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('qr')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              viewMode === 'qr'
                ? 'bg-[#7d061d] text-white shadow-sm'
                : 'text-[#6f4e56] hover:text-[#2b171b]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan QR Code</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('link')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              viewMode === 'link'
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'text-[#6f4e56] hover:text-[#2b171b]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Klik Link Tautan</span>
          </button>
        </div>

        {/* Content Area (no blocked iframe!) */}
        <div className="rounded-2xl bg-[#f9eaed] p-4 sm:p-5 space-y-4">
          {viewMode === 'qr' ? (
            <div className="space-y-3">
              <div className="mx-auto inline-block rounded-2xl bg-white p-3 shadow-sm ring-1 ring-[#f0dce0]">
                {customQrUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={customQrUrl}
                    alt={`QR Code untuk mendukung ${recipient}`}
                    onError={() => setCustomQrFailed(true)}
                    className="mx-auto max-h-60 sm:max-h-64 w-auto rounded-xl object-contain"
                  />
                ) : (
                  <Image
                    src={qrImage}
                    alt={`QR Code Saweria untuk mendukung ${recipient}`}
                    className="mx-auto max-h-60 sm:max-h-64 w-auto rounded-xl object-contain"
                    sizes="(max-width: 640px) 72vw, 260px"
                    priority
                  />
                )}
              </div>
              <p className="text-[11px] font-medium text-[#6f4e56]">
                Arahkan kamera HP atau aplikasi e-wallet / mobile banking untuk memindai QR Code.
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-left">
              <div className="rounded-2xl bg-[#fffafb] p-4 ring-1 ring-[#f0dce0] space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#6f4e56]">Penerima</span>
                  <span className="font-bold text-[#2b171b] text-right">{recipient}</span>
                </div>
                <div className="h-px bg-[#f0dce0]" />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#6f4e56]">Saluran</span>
                  <span className="font-bold text-[#2b171b] text-right">{channel}</span>
                </div>
                <div className="h-px bg-[#f0dce0]" />
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#6f4e56]">
                    Tautan Resmi Saweria
                  </span>
                  <a
                    href={supportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block break-all rounded-xl bg-[#fdf4f5] px-3 py-2 text-xs font-bold text-[#7d061d] underline decoration-[#7d061d]/40 hover:bg-[#ffe9e8] transition"
                  >
                    {supportUrl}
                  </a>
                </div>
              </div>
              <p className="text-center text-[11px] text-[#6f4e56]">
                Halaman Saweria tidak bisa dibuka langsung di dalam popup (dibatasi keamanan browser), sehingga akan terbuka rapi di tab baru.
              </p>
            </div>
          )}

          {/* Direct Action Buttons available in both tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href={supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c83e37] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#b0342e]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka Halaman Saweria</span>
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#fffafb] px-4 py-2.5 text-xs font-bold text-[#7d061d] ring-1 ring-[#e2c8ce] transition hover:bg-[#f0dce0] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#005e5a]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Tautan Disalin!' : 'Salin Tautan'}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-[#7d061d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#610516] cursor-pointer shrink-0"
        >
          {levelCompleted ? 'Lanjut Belajar' : 'Tutup'}
        </button>
      </section>
    </div>
  )
}

export default SupportDeveloperModal
