'use client'

import { CheckCircle2, Globe, X } from 'lucide-react'
import type { LanguageUiConfig } from '@/types/curriculum'

export interface PublicLanguageOption {
  id: string
  code: string
  name: string
  nativeName: string
  flagEmoji: string
  ttsLocale: string
  isActive?: boolean
  sortOrder?: number
  uiConfig?: Partial<LanguageUiConfig> | null
}

export default function LanguagePickerModal({
  open,
  isOnboarding = false,
  languages,
  activeCode,
  onSelect,
  onClose,
}: {
  open: boolean
  isOnboarding?: boolean
  languages: PublicLanguageOption[]
  activeCode: string
  onSelect: (code: string) => void
  onClose: () => void
}) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Bahasa Belajar"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#e7cdd2] bg-[#fffafb] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f9eaed] text-[#9e2431]">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#2b171b]">
                {isOnboarding ? 'Pilih Bahasa Belajar' : 'Ganti Bahasa Belajar'}
              </h2>
              <p className="text-xs text-[#6f4e56]">
                {isOnboarding
                  ? 'Pilih bahasa yang ingin Anda pelajari. Anda bisa menggantinya kapan saja.'
                  : 'Materi, stage arena, dan progres belajar akan menyesuaikan bahasa yang dipilih.'}
              </p>
            </div>
          </div>
          {!isOnboarding && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="rounded-full p-1.5 text-[#6f4e56] hover:bg-[#f9eaed] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
          {languages.map((lang) => {
            const selected = lang.code === activeCode
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => onSelect(lang.code)}
                className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  selected
                    ? 'border-[#9e2431] bg-[#f9eaed]/70 shadow-sm'
                    : 'border-[#e7cdd2] bg-white hover:bg-[#fdf4f5]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fff0ef] text-2xl">
                    {lang.flagEmoji}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#2b171b] truncate">{lang.name}</span>
                      {lang.code === 'ja' && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6f4e56]">
                      {lang.nativeName} • {lang.code.toUpperCase()}
                    </p>
                  </div>
                </div>
                {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#9e2431]" />}
              </button>
            )
          })}
        </div>

        {isOnboarding && (
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#9e2431] py-2.5 text-xs font-bold text-white hover:bg-[#821c27] transition cursor-pointer"
          >
            Mulai Belajar
          </button>
        )}
      </div>
    </div>
  )
}
