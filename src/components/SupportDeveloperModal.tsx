'use client'

import Image from 'next/image'
import { ExternalLink, Heart, X } from 'lucide-react'
import qrImage from '../assets/image/traktir/QR.png'

const SAWERIA_URL =
  'https://saweria.co/awanjapan'

interface SupportDeveloperModalProps {
  source: 'level-complete' | 'navbar'
  onClose: () => void
}

function SupportDeveloperModal({ source, onClose }: SupportDeveloperModalProps) {
  const levelCompleted = source === 'level-complete'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-developer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1c30]/65 p-4 backdrop-blur-sm"
    >
      <section className="relative w-full max-w-lg space-y-5 rounded-3xl bg-[#fffdf8] p-6 text-center shadow-[0_25px_60px_-15px_rgba(15,28,48,0.45)] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup popup dukungan"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f6f1e7] text-[#1f2430] transition hover:bg-[#e9e1d2] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="space-y-2 px-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3f6a4f]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#3f6a4f]">
            <Heart className="h-3.5 w-3.5" />
              {levelCompleted ? 'Level 1 Selesai' : 'Dukung Pengembang'}
          </span>
          <h2 id="support-developer-title" className="text-2xl font-bold text-[#1f2430]">
              {levelCompleted ? 'Mantap! Semua tahap Hiragana dikuasai' : 'Dukung Hiragana Dojo'}
          </h2>
          <p className="text-sm text-[#5d6473]">
              {levelCompleted
                ? 'Kalau Hiragana Dojo membantumu belajar, kamu boleh traktir pengembang untuk mendukung pengembangan fitur baru.'
                : 'Kalau kamu menikmati Hiragana Dojo, kamu boleh traktir pengembang untuk mendukung pengembangan fitur baru.'}{' '}
              Dukungan sepenuhnya sukarela.
          </p>
        </header>

        <div className="rounded-2xl bg-[#f6f1e7] p-3">
          <Image
            src={qrImage}
            alt="QR Saweria Awan Japan untuk traktir pembuat Hiragana Dojo"
            className="mx-auto max-h-72 w-auto rounded-xl object-contain"
            sizes="(max-width: 640px) 70vw, 280px"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href={SAWERIA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#c83e37] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#b0342e]"
          >
            <Heart className="h-4 w-4" />
            Buka Saweria
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-[#1d3557] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#162842] cursor-pointer"
          >
            {levelCompleted ? 'Lanjut Belajar' : 'Tutup'}
          </button>
        </div>
      </section>
    </div>
  )
}

export default SupportDeveloperModal
