'use client'

import { CorporateWaveBackdropSvg } from './CorporateWaveIdFront'

export interface CorporateWaveIdBackProps {
  memberCode: string
  qrUrl: string
  websiteLabel: string
  issuedLabel: string
  subjects?: string[]
  isStudent?: boolean
}

/**
 * Matching tall corporate lanyard ID card back side in AwanNippon brand waves.
 * Pairs seamlessly with CorporateWaveIdFront for interactive flip & double-sided print.
 */
export default function CorporateWaveIdBack({
  memberCode,
  qrUrl,
  websiteLabel,
  issuedLabel,
  subjects,
  isStudent = false,
}: CorporateWaveIdBackProps) {
  return (
    <div className="relative flex-1 w-full h-full bg-white overflow-hidden flex flex-col items-center">
      <CorporateWaveBackdropSvg />

      <div className="relative z-10 flex-1 w-full flex flex-col items-center px-5 pt-7 pb-9 text-center">
        {/* Top brand mark & tagline */}
        <div className="flex flex-col items-center gap-0.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo_awannippon.jpeg"
            alt="Logo AwanNippon"
            className="h-7 w-7 rounded-lg object-cover border border-[#f0dce0] bg-white shadow-sm"
          />
          <p className="mt-0.5 text-[11px] font-extrabold tracking-wide text-[#251818] leading-none">
            AwanNippon
          </p>
          <p className="text-[8.5px] font-medium text-[#584141]">
            Belajar Bahasa Lebih Seru
          </p>
        </div>

        {/* Crisp QR verification frame */}
        {qrUrl ? (
          <div className="mt-3 flex flex-col items-center gap-1">
            <div className="rounded-xl border-2 border-[#7d061d]/25 bg-white p-1.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrUrl}
                alt="QR Verifikasi Kartu Anggota"
                className="h-28 w-28"
              />
            </div>
            <span className="text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#7d061d]">
              Pindai untuk Verifikasi
            </span>
          </div>
        ) : (
          <div className="mt-3 h-28 w-28 rounded-xl border border-dashed border-[#dfbfbe] bg-[#fff8f7] flex items-center justify-center text-[9px] text-[#8c7170]">
            Memuat QR...
          </div>
        )}

        {/* Member ID pill */}
        <div className="mt-2 rounded-full border border-[#f0dce0] bg-[#fff8f7] px-3 py-0.5">
          <p className="font-mono text-[9.5px] font-extrabold tracking-wider text-[#251818]">
            ID: {memberCode}
          </p>
        </div>

        {subjects && subjects.length > 0 && (
          <p className="mt-1.5 text-[8.5px] font-semibold text-[#7d061d] truncate max-w-full">
            {isStudent ? 'Fokus: ' : 'Materi: '}
            {subjects.slice(0, 3).join(', ')}
          </p>
        )}

        {/* Lost-and-found / return notice box */}
        <div className="mt-auto w-full rounded-xl border border-[#f0d4d6] bg-[#fff6f6]/95 px-3 py-2 text-center space-y-0.5">
          <p className="text-[8px] font-extrabold uppercase tracking-[0.16em] text-[#7d061d]">
            Perhatian
          </p>
          <p className="text-[8.5px] leading-snug text-[#584141]">
            Kartu ini adalah milik resmi AwanNippon. Apabila menemukan kartu ini, harap kembalikan kepada pemilik atau hubungi kami melalui situs resmi.
          </p>
        </div>

        {/* Website & issued date */}
        <div className="mt-2 w-full flex items-center justify-between gap-2 text-[8.5px] px-0.5">
          <span className="font-bold text-[#7d061d] truncate">{websiteLabel}</span>
          <span className="font-medium text-[#584141] shrink-0">Terbit: {issuedLabel}</span>
        </div>
      </div>
    </div>
  )
}
