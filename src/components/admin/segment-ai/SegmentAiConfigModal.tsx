'use client'

import { BookOpen, Languages, Loader2, ShieldCheck } from 'lucide-react'
import {
  SEGMENT_AI_MAX_COUNT,
  SEGMENT_AI_MAX_INSTRUCTION_LEN,
  SEGMENT_AI_MIN_COUNT,
  type SegmentAiMixPreference,
  type SegmentAiProviderChoice,
} from '@/lib/aiSegmentTypes'

export interface SegmentAiConfigPanelProps {
  unitTitle?: string
  sectionTitle?: string
  topicTitle: string
  existingMaterialCount: number
  isJapanese: boolean
  choices: SegmentAiProviderChoice[]
  choicesLoading?: boolean
  provider: string
  targetCount: number
  mixPreference: SegmentAiMixPreference
  customInstruction: string
  generating: boolean
  notice: { msg: string; tone: 'info' | 'busy' | 'error' } | null
  onChangeProvider: (next: string) => void
  onChangeTargetCount: (next: number) => void
  onChangeMixPreference: (next: SegmentAiMixPreference) => void
  onChangeCustomInstruction: (next: string) => void
  onCancel: () => void
  onGenerate: () => void
}

const QUICK_COUNTS = [10, 12, 15] as const

const MIX_OPTIONS: ReadonlyArray<{
  key: SegmentAiMixPreference
  label: string
  desc: string
}> = [
  {
    key: 'balanced',
    label: 'Seimbang',
    desc: 'Campuran kata & kalimat sesuai judul segmen',
  },
  {
    key: 'vocab_focus',
    label: 'Fokus Kosakata',
    desc: 'Mayoritas kosakata inti bab + contoh pendek',
  },
  {
    key: 'sentence_focus',
    label: 'Fokus Kalimat',
    desc: 'Mayoritas kalimat pola bab & tanya-jawab',
  },
  {
    key: 'with_characters',
    label: 'Termasuk Karakter',
    desc: 'Tambahkan 1–3 karakter/huruf pendukung',
  },
]

export default function SegmentAiConfigModal({
  unitTitle,
  sectionTitle,
  topicTitle,
  existingMaterialCount,
  isJapanese,
  choices,
  choicesLoading = false,
  provider,
  targetCount,
  mixPreference,
  customInstruction,
  generating,
  notice,
  onChangeProvider,
  onChangeTargetCount,
  onChangeMixPreference,
  onChangeCustomInstruction,
  onCancel,
  onGenerate,
}: SegmentAiConfigPanelProps) {
  const noProviderAvailable = !choicesLoading && choices.length === 0

  return (
    <div className="space-y-4">
      {/* Segment Context Summary */}
      <div className="rounded-2xl bg-[#fff8f7] border border-[#f0dce0] px-4 py-3 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#7d061d] shrink-0" />
            <p className="text-xs font-extrabold text-[#251818] truncate">
              {topicTitle}
            </p>
          </div>
          <span className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d] tabular-nums shrink-0">
            {existingMaterialCount} materi saat ini
          </span>
        </div>
        {(unitTitle || sectionTitle) && (
          <p className="text-[11px] text-[#584141] truncate">
            {[unitTitle, sectionTitle].filter(Boolean).join(' • ')}
          </p>
        )}
        <p className="flex items-center gap-1.5 text-[11px] text-[#004441] font-medium pt-0.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#005e5a] shrink-0" />
          <span>
            Tahap ini hanya membuat draf pratinjau. Anda dapat meninjau, memilih, dan mengedit setiap baris sebelum disimpan.
          </span>
        </p>
      </div>

      {/* Provider & Target Count */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="segment-ai-provider"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#584141]"
          >
            Sumber Bantuan Otomatis
          </label>
          <select
            id="segment-ai-provider"
            value={provider}
            disabled={generating || choicesLoading || noProviderAvailable}
            onChange={(e) => onChangeProvider(e.target.value)}
            className="w-full rounded-xl border border-[#e7cdd2] bg-[#faf3f4] px-3.5 py-2.5 text-sm font-semibold text-[#251818] outline-none transition focus:border-[#7d061d] focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15 disabled:opacity-60"
          >
            {choicesLoading ? (
              <option value="auto">Memuat daftar layanan...</option>
            ) : noProviderAvailable ? (
              <option value="auto">Belum ada layanan aktif di server</option>
            ) : (
              choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))
            )}
          </select>
          <p className="text-[11px] text-[#6f4e56]">
            Pilihan Otomatis akan beralih ke alternatif bila layanan utama sedang ramai.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="segment-ai-target-count"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#584141]"
          >
            Target Jumlah Materi
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_COUNTS.map((n) => {
              const active = targetCount === n
              return (
                <button
                  key={n}
                  type="button"
                  disabled={generating}
                  onClick={() => onChangeTargetCount(n)}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold tabular-nums transition cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-[#7d061d] text-white'
                      : 'bg-[#faf3f4] text-[#251818] hover:bg-[#fff0ef]'
                  }`}
                >
                  {n} materi
                </button>
              )
            })}
            <input
              id="segment-ai-target-count"
              type="number"
              min={SEGMENT_AI_MIN_COUNT}
              max={SEGMENT_AI_MAX_COUNT}
              disabled={generating}
              value={targetCount}
              onChange={(e) => {
                const raw = Number(e.target.value)
                if (!Number.isFinite(raw)) return
                onChangeTargetCount(
                  Math.max(SEGMENT_AI_MIN_COUNT, Math.min(SEGMENT_AI_MAX_COUNT, Math.round(raw))),
                )
              }}
              aria-label="Jumlah materi kustom"
              className="w-20 rounded-xl border border-[#e7cdd2] bg-[#faf3f4] px-3 py-2 text-sm font-bold text-center text-[#251818] tabular-nums outline-none focus:border-[#7d061d] focus:bg-white"
            />
          </div>
          <p className="text-[11px] text-[#6f4e56]">
            Disarankan minimal 10 materi agar variasi kuis dan latihan mencukupi (batas {SEGMENT_AI_MIN_COUNT}–{SEGMENT_AI_MAX_COUNT}).
          </p>
        </div>
      </div>

      {/* Composition Preference */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#584141]">
          Komposisi Jenis Materi
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MIX_OPTIONS.map((opt) => {
            const active = mixPreference === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                disabled={generating}
                onClick={() => onChangeMixPreference(opt.key)}
                className={`rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'border-[#7d061d] bg-[#fff0ef]'
                    : 'border-[#f0dce0] bg-white hover:bg-[#fff8f7]'
                }`}
              >
                <p
                  className={`text-xs font-bold ${
                    active ? 'text-[#7d061d]' : 'text-[#251818]'
                  }`}
                >
                  {opt.label}
                </p>
                <p className="text-[11px] text-[#584141] mt-0.5">{opt.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Optional Admin Instruction */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="segment-ai-instruction"
            className="text-[11px] font-bold uppercase tracking-wider text-[#584141]"
          >
            Instruksi Tambahan (Opsional)
          </label>
          <span className="text-[10px] font-semibold text-[#6f4e56] tabular-nums">
            {customInstruction.length}/{SEGMENT_AI_MAX_INSTRUCTION_LEN}
          </span>
        </div>
        <textarea
          id="segment-ai-instruction"
          rows={3}
          maxLength={SEGMENT_AI_MAX_INSTRUCTION_LEN}
          disabled={generating}
          value={customInstruction}
          onChange={(e) =>
            onChangeCustomInstruction(
              e.target.value.slice(0, SEGMENT_AI_MAX_INSTRUCTION_LEN),
            )
          }
          placeholder={
            isJapanese
              ? 'Contoh: Fokuskan ulasan pada kosakata profesi, nama negara, dan 3 kalimat tanya sopan Bab 1.'
              : 'Contoh: Fokuskan pada ungkapan perkenalan diri dan 3 kalimat tanya sederhana.'
          }
          className="w-full rounded-xl border border-[#e7cdd2] bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:border-[#7d061d] focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15 disabled:opacity-60"
        />
      </div>

      {/* Notice / Busy Banner */}
      {notice && (
        <p
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
            notice.tone === 'error'
              ? 'bg-red-50 text-red-800 border border-red-200'
              : notice.tone === 'busy'
                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                : 'bg-[#005e5a]/10 text-[#004441] border border-[#005e5a]/20'
          }`}
        >
          {notice.msg}
        </p>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#f0dce0]">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={generating || choicesLoading || noProviderAvailable}
          onClick={onGenerate}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#004a47] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Menyusun draf materi sesuai bab...
            </>
          ) : (
            <>
              <Languages className="w-3.5 h-3.5" />
              Buat Draf Preview
            </>
          )}
        </button>
      </div>
    </div>
  )
}
