'use client'

interface JapanLoadingProps {
  message?: string
  submessage?: string
  variant?: 'fullscreen' | 'inline'
}

export default function JapanLoading({
  message = 'Memuat data dojo...',
  submessage = '読み込み中 • ひらがな道場',
  variant = 'inline',
}: JapanLoadingProps) {
  if (variant === 'inline') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-10">
        <div className="relative h-12 w-12 flex items-center justify-center">
          <svg
            viewBox="0 0 64 64"
            className="absolute inset-0 h-full w-full animate-enso-rotate"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="#e7cdd2"
              strokeWidth="4"
            />
            <path
              d="M32 6 A26 26 0 1 1 10 46"
              fill="none"
              stroke="#9e2431"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo_awannippon.jpeg"
            alt="Logo AwanNippon"
            className="h-7 w-7 rounded-full object-cover border border-[#f0dce0] bg-white shadow-xs"
          />
        </div>
        <div className="text-center space-y-0.5">
          <p className="text-xs font-bold text-[#2b171b]">{message}</p>
          <p className="text-[10px] font-jp-sans tracking-[0.18em] text-[#9e2431]/75">
            読み込み中
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-washi relative overflow-hidden flex items-center justify-center p-6">
      {/* Subtle drifting sakura petals */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
        <span
          className="animate-sakura-drift absolute top-[26%] left-[34%] h-3.5 w-2.5 rounded-full bg-[#f4b6c2]/70"
          style={{ animationDelay: '0s' }}
        />
        <span
          className="animate-sakura-drift absolute top-[32%] right-[33%] h-3 w-2 rounded-full bg-[#e89ca9]/60"
          style={{ animationDelay: '1.2s' }}
        />
        <span
          className="animate-sakura-drift absolute top-[44%] left-[42%] h-2.5 w-2 rounded-full bg-[#f9cbd4]/75"
          style={{ animationDelay: '2.4s' }}
        />
        <span
          className="animate-sakura-drift absolute top-[38%] right-[40%] h-3 w-2 rounded-full bg-[#f4b6c2]/65"
          style={{ animationDelay: '3.1s' }}
        />
      </div>

      {/* Washi card */}
      <div className="relative z-10 w-full max-w-xs rounded-3xl border border-[#f0dce0] bg-[#fffafb]/95 px-8 py-9 text-center shadow-[0_24px_60px_-24px_rgba(158,36,49,0.28)] space-y-5">
        {/* Top Torii hairline */}
        <div className="mx-auto flex items-center justify-center gap-2 text-[#9e2431]/65" aria-hidden="true">
          <span className="h-[2px] w-8 rounded-full bg-[#9e2431]/30" />
          <span className="font-jp-serif text-[11px] tracking-[0.28em]">和紙</span>
          <span className="h-[2px] w-8 rounded-full bg-[#9e2431]/30" />
        </div>

        {/* Enso brush circle + Hanko stamp */}
        <div className="relative mx-auto h-24 w-24 flex items-center justify-center">
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 h-full w-full animate-enso-rotate"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#f2dde1"
              strokeWidth="5"
            />
            <path
              d="M50 8 A42 42 0 1 1 16 74"
              fill="none"
              stroke="#9e2431"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="14" cy="64" r="3" fill="#005e5a" />
          </svg>

          <div className="animate-float-slow h-12 w-12 rounded-xl bg-white shadow-[0_8px_18px_-6px_rgba(158,36,49,0.45)] flex items-center justify-center border border-[#f0dce0] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo_awannippon.jpeg"
              alt="Logo AwanNippon"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Titles */}
        <div className="space-y-1.5">
          <p className="font-jp-sans text-[11px] font-semibold tracking-[0.22em] text-[#9e2431]">
            {submessage}
          </p>
          <p className="text-sm font-bold text-[#2b171b]">{message}</p>
          <p className="text-[11px] text-[#6f4e56]">Mohon tunggu sebentar…</p>
        </div>

        {/* Brush progress bar */}
        <div className="mx-auto h-1.5 w-44 overflow-hidden rounded-full bg-[#f3dfe3]">
          <div className="animate-brush-slide h-full w-1/3 rounded-full bg-gradient-to-r from-[#9e2431] via-[#c74352] to-[#005e5a]" />
        </div>
      </div>
    </div>
  )
}
