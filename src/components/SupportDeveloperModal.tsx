'use client'

import Image from 'next/image'
import { Heart, QrCode, X } from 'lucide-react'
import { useState } from 'react'
import qrImage from '../assets/image/traktir/QR.png'

const SAWERIA_URL = 'https://saweria.co/awanjapan'

interface SupportDeveloperModalProps {
  source: 'level-complete' | 'navbar'
  onClose: () => void
}

function SupportDeveloperModal({ source, onClose }: SupportDeveloperModalProps) {
  const [viewMode, setViewMode] = useState<'saweria' | 'qr'>('saweria')
  const levelCompleted = source === 'level-complete'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-developer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/65 p-4 backdrop-blur-sm"
    >
      <section className="relative w-full max-w-2xl space-y-4 rounded-3xl bg-[#fffafb] p-5 sm:p-7 text-center shadow-[0_25px_60px_-15px_rgba(74,18,25,0.45)] max-h-[90dvh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup popup dukungan"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] transition hover:bg-[#f2d6dc] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="space-y-1.5 px-6 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#b83b4a]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#b83b4a]">
            <Heart className="h-3.5 w-3.5" />
            {levelCompleted ? 'Level 1 Selesai' : 'Dukung AwanNippon'}
          </span>
          <h2 id="support-developer-title" className="text-xl sm:text-2xl font-bold text-[#2b171b]">
            {levelCompleted ? 'Mantap! Semua tahap Hiragana dikuasai' : 'Dukung AwanNippon | Saweria'}
          </h2>
          <p className="text-xs sm:text-sm text-[#6f4e56]">
            {levelCompleted
              ? 'Kalau AwanNippon membantumu belajar, kamu boleh traktir pengembang langsung di bawah ini.'
              : 'Dukunganmu membantu pengembangan fitur baru di AwanNippon. Sepenuhnya sukarela.'}
          </p>
        </header>

        {/* Mode Switcher: Saweria Embedded vs QR Code */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#f9eaed] p-1 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('saweria')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              viewMode === 'saweria'
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'text-[#6f4e56] hover:text-[#2b171b]'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Saweria Langsung</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('qr')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              viewMode === 'qr'
                ? 'bg-[#9e2431] text-white shadow-sm'
                : 'text-[#6f4e56] hover:text-[#2b171b]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Code Saweria</span>
          </button>
        </div>

        {/* Embedded Content (no new tab) */}
        <div className="flex-1 min-h-0 overflow-hidden rounded-2xl bg-[#f9eaed] p-2 sm:p-3">
          {viewMode === 'saweria' ? (
            <iframe
              src={SAWERIA_URL}
              title="Dukung AwanNippon | Saweria"
              className="w-full h-[50dvh] min-h-[340px] rounded-xl bg-white"
              loading="lazy"
            />
          ) : (
            <div className="py-2">
              <Image
                src={qrImage}
                alt="QR Saweria Awan Japan untuk traktir pembuat AwanNippon"
                className="mx-auto max-h-72 w-auto rounded-xl object-contain"
                sizes="(max-width: 640px) 70vw, 280px"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-[#9e2431] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#821c27] cursor-pointer shrink-0"
        >
          {levelCompleted ? 'Lanjut Belajar' : 'Tutup'}
        </button>
      </section>
    </div>
  )
}

export default SupportDeveloperModal
