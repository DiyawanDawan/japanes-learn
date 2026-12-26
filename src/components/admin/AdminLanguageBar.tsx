'use client'

import { Globe } from 'lucide-react'
import LanguageFlagIcon from './LanguageFlagIcon'
import type { LanguageRow } from './types'

export function AdminLanguageBadge({ language }: { language?: LanguageRow | null }) {
  if (!language) return null
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-[#fff0ef] px-3 py-1 text-xs font-bold text-[#7d061d]">
      <LanguageFlagIcon code={language.code} className="w-4 h-3 rounded-[2px] shrink-0" />
      <span>{language.name}</span>
      <span className="text-[10px] font-semibold uppercase text-[#6f4e56]">({language.code})</span>
    </span>
  )
}

export default function AdminLanguageBar({
  languages,
  selectedCode,
  onChange,
  contextLabel = 'Menampilkan data untuk bahasa:',
}: {
  languages: LanguageRow[]
  selectedCode: string
  onChange: (code: string) => void
  contextLabel?: string
}) {
  const active = languages.find((l) => l.code === selectedCode) ?? languages[0]

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f0dce0] bg-[#fffafb] px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f9eaed] text-[#9e2431]">
          {active ? (
            <LanguageFlagIcon code={active.code} className="w-5 h-3.5 rounded-[2px]" />
          ) : (
            <Globe className="h-4 w-4" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6f4e56]">
            {contextLabel}
          </p>
          <p className="text-xs font-semibold text-[#2b171b] truncate">
            {active
              ? `${active.name} (${active.nativeName})${active.isActive ? '' : ' • Nonaktif'}`
              : 'Memuat daftar bahasa...'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="admin-lang-select" className="text-xs font-bold text-[#6f4e56] whitespace-nowrap">
          Pilih Bahasa:
        </label>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfbfbe] bg-white px-2.5 py-1.5">
          <LanguageFlagIcon code={selectedCode} className="w-4 h-3 rounded-[2px] shrink-0" />
          <select
            id="admin-lang-select"
            value={selectedCode}
            onChange={(e) => onChange(e.target.value)}
            className="bg-transparent text-xs font-bold text-[#2b171b] outline-none cursor-pointer"
          >
            {languages.map((lang) => (
              <option key={lang.id} value={lang.code}>
                {lang.name} ({lang.code.toUpperCase()})
                {!lang.isActive ? ' [Nonaktif]' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}
