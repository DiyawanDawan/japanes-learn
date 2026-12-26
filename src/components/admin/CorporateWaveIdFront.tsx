'use client'

import { useMemo } from 'react'
import { buildCode39Bars } from '@/lib/idCardBarcode'

export interface CorporateWaveIdFrontProps {
  name: string
  roleLabel: string
  memberCode: string
  avatarUrl?: string | null
  initials: string
  email?: string | null
  thirdLabel: string
  thirdValue: string
}

/**
 * Tall corporate lanyard ID card front inspired by a modern sweeping-wave badge,
 * styled in AwanNippon's signature brand palette:
 *   - Primary wave & avatar ring: Awan Crimson Dark (#7d061d)
 *   - Layered accent wave: Sakura (#fda8a8)
 *   - Background ribbons: Warm Washi Blush (#f7ecec)
 *   - Dot grids & typography: Ink (#251818) / Muted Ink (#584141)
 */
export function CorporateWaveBackdropSvg() {
  const dots = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        col: i % 2,
        row: Math.floor(i / 2),
      })),
    [],
  )

  return (
    <svg
      viewBox="0 0 260 412"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
      aria-hidden="true"
    >
      {/* Subtle diagonal geometric ribbons */}
      <polygon points="88,0 142,0 260,118 260,172" fill="#f7ecec" />
      <polygon points="0,126 0,188 188,376 246,376" fill="#f7ecec" opacity="0.7" />
      <polygon points="154,0 184,0 260,76 260,106" fill="#fff2f2" />
      <polygon points="0,248 0,296 116,412 164,412" fill="#fff2f2" />

      {/* Top secondary sakura accent wave (left sweep) */}
      <path d="M 0,16 L 146,16 C 92,20 42,32 0,58 Z" fill="#fda8a8" />
      {/* Top primary Awan Crimson wave */}
      <path
        d="M 0,0 L 260,0 L 260,54 C 216,14 176,8 130,8 C 84,8 44,14 0,54 Z"
        fill="#7d061d"
      />
      {/* Subtle lanyard slot guide inside top crimson curve */}
      <rect x="108" y="4" width="44" height="5.5" rx="2.75" fill="#ffffff" opacity="0.26" />

      {/* Bottom secondary sakura accent wave (right sweep) */}
      <path d="M 260,392 L 112,392 C 166,388 218,376 260,350 Z" fill="#fda8a8" />
      {/* Bottom primary Awan Crimson wave */}
      <path
        d="M 0,412 L 260,412 L 260,358 C 216,396 176,400 130,400 C 84,400 44,396 0,358 Z"
        fill="#7d061d"
      />

      {/* Left 2x7 dot-grid accent */}
      {dots.map((d) => (
        <circle
          key={`l-${d.row}-${d.col}`}
          cx={12 + d.col * 7.5}
          cy={116 + d.row * 7.5}
          r="1.45"
          fill="#584141"
          opacity="0.62"
        />
      ))}
      {/* Right 2x7 dot-grid accent */}
      {dots.map((d) => (
        <circle
          key={`r-${d.row}-${d.col}`}
          cx={240.5 + d.col * 7.5}
          cy={116 + d.row * 7.5}
          r="1.45"
          fill="#584141"
          opacity="0.62"
        />
      ))}
    </svg>
  )
}

export default function CorporateWaveIdFront({
  name,
  roleLabel,
  memberCode,
  avatarUrl,
  initials,
  email,
  thirdLabel,
  thirdValue,
}: CorporateWaveIdFrontProps) {
  const barcode = useMemo(() => buildCode39Bars(memberCode), [memberCode])

  return (
    <div className="relative flex-1 w-full h-full bg-white overflow-hidden flex flex-col items-center">
      {/* Decorative SVG layer: diagonal ribbons, top/bottom crimson+sakura waves, and 2x7 dot grids */}
      <CorporateWaveBackdropSvg />

      {/* Foreground content */}
      <div className="relative z-10 flex-1 w-full flex flex-col items-center px-5 pt-7 pb-9 text-center">
        {/* Top brand mark */}
        <div className="flex flex-col items-center gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo_awannippon.jpeg"
            alt="Logo AwanNippon"
            className="h-7 w-7 rounded-lg object-cover border border-[#f0dce0] bg-white shadow-sm"
          />
          <p className="text-[11px] font-extrabold tracking-wide text-[#251818] leading-none">
            AwanNippon
          </p>
        </div>

        {/* Circular crimson-ringed portrait avatar */}
        <div className="mt-3 h-28 w-28 rounded-full border-[3.5px] border-[#7d061d] bg-white p-0.5 shadow-[0_8px_20px_-10px_rgba(125,6,29,0.45)] shrink-0">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={name}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            <div className="h-full w-full rounded-full bg-[#ffe9e8] text-[#7d061d] text-3xl font-extrabold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>

        {/* Bold uppercase name & role */}
        <p className="mt-3 text-[15px] font-extrabold uppercase tracking-wide text-[#251818] leading-tight line-clamp-2 max-w-full">
          {name}
        </p>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7d061d]">
          {roleLabel}
        </p>

        {/* Clean 3-row aligned info block */}
        <div className="mt-3.5 w-full space-y-1 text-left text-[10px] px-1">
          <div className="grid grid-cols-[44px_8px_minmax(0,1fr)] items-center">
            <span className="font-bold text-[#584141]">ID No</span>
            <span className="text-[#8c7170]">:</span>
            <span className="font-mono font-bold text-[#251818] truncate">
              {memberCode}
            </span>
          </div>
          <div className="grid grid-cols-[44px_8px_minmax(0,1fr)] items-center">
            <span className="font-bold text-[#584141]">Email</span>
            <span className="text-[#8c7170]">:</span>
            <span className="font-medium text-[#251818] truncate">
              {email && email.trim() ? email : '-'}
            </span>
          </div>
          <div className="grid grid-cols-[44px_8px_minmax(0,1fr)] items-center">
            <span className="font-bold text-[#584141] truncate">{thirdLabel}</span>
            <span className="text-[#8c7170]">:</span>
            <span className="font-medium text-[#251818] truncate">
              {thirdValue}
            </span>
          </div>
        </div>

        {/* Real Code-39 Barcode + ID label */}
        <div className="mt-auto pt-3 w-[82%] flex flex-col items-center">
          <svg
            viewBox={`0 0 ${barcode.totalWidth} 32`}
            preserveAspectRatio="none"
            className="w-full h-8"
            role="img"
            aria-label={`Barcode ${memberCode}`}
          >
            {barcode.bars.map((bar, idx) => (
              <rect
                key={idx}
                x={bar.x}
                y={0}
                width={bar.w}
                height={32}
                fill="#1f1616"
              />
            ))}
          </svg>
          <p className="mt-0.5 font-mono text-[8px] font-bold tracking-[0.18em] text-[#584141]">
            {memberCode}
          </p>
        </div>
      </div>
    </div>
  )
}
