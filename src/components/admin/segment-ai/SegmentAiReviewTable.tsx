'use client'

import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type {
  SegmentAiContentType,
  SegmentAiDraftMaterial,
  SegmentAiDraftStatus,
} from '@/lib/aiSegmentTypes'
import {
  deriveDraftStatus,
  evaluateDraftWarnings,
  extractLookupKeys,
} from '@/lib/ai/segmentDraftValidator'
import FuriganaText from '../../FuriganaText'

export interface SegmentAiReviewTableProps {
  drafts: SegmentAiDraftMaterial[]
  existingExpressions: string[]
  isJapanese: boolean
  disabled?: boolean
  onChangeDrafts: (next: SegmentAiDraftMaterial[]) => void
}

type StatusFilter = 'all' | SegmentAiDraftStatus

const fieldCls =
  'w-full rounded-lg border border-[#e7cdd2] bg-[#fff8f7] px-2.5 py-1.5 text-xs text-[#251818] outline-none transition focus:border-[#7d061d] focus:bg-white'

function recomputeDraftStatuses(
  rows: SegmentAiDraftMaterial[],
  existingExpressions: string[],
  isJapanese: boolean,
): SegmentAiDraftMaterial[] {
  const existingKeys = new Set<string>()
  for (const expr of existingExpressions) {
    for (const k of extractLookupKeys(expr)) existingKeys.add(k)
  }

  const seenDraftKeys = new Set<string>()
  return rows.map((row) => {
    const keys = extractLookupKeys(row.expression)
    const isDuplicateExisting = keys.some((k) => existingKeys.has(k))
    const isDuplicateInDraft = keys.some((k) => seenDraftKeys.has(k))
    for (const k of keys) seenDraftKeys.add(k)

    const warnings = evaluateDraftWarnings({
      expression: row.expression,
      contentType: row.contentType,
      reading: row.reading,
      meaning: row.meaning,
      exampleNote: row.exampleNote,
      audioText: row.audioText,
      audioWasCleaned: false,
      isDuplicateExisting,
      isDuplicateInDraft,
      isJapanese,
    })

    const status = deriveDraftStatus({
      wordId: row.wordId,
      sentenceId: row.sentenceId,
      warnings,
    })

    return { ...row, warnings, status }
  })
}

function StatusBadge({ status }: { status: SegmentAiDraftStatus }) {
  if (status === 'bank_fk') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#005e5a]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#004441] whitespace-nowrap">
        <Database className="w-3 h-3" />
        Dari Bank (FK)
      </span>
    )
  }
  if (status === 'needs_check') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3" />
        Perlu Cek
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-0.5 text-[10px] font-bold text-[#6f4e56] whitespace-nowrap">
      <CheckCircle2 className="w-3 h-3" />
      Baru
    </span>
  )
}

export default function SegmentAiReviewTable({
  drafts,
  existingExpressions,
  isJapanese,
  disabled = false,
  onChangeDrafts,
}: SegmentAiReviewTableProps) {
  const [filter, setFilter] = useState<StatusFilter>('all')

  const counts = useMemo(() => {
    let selected = 0
    let bankFk = 0
    let brandNew = 0
    let needsCheck = 0
    for (const d of drafts) {
      if (d.selected) selected++
      if (d.status === 'bank_fk') bankFk++
      else if (d.status === 'new') brandNew++
      else needsCheck++
    }
    return { selected, bankFk, brandNew, needsCheck }
  }, [drafts])

  const visibleDrafts = useMemo(() => {
    if (filter === 'all') return drafts
    return drafts.filter((d) => d.status === filter)
  }, [drafts, filter])

  const allSelected = drafts.length > 0 && counts.selected === drafts.length

  const updateRow = (
    tempId: string,
    patch: Partial<SegmentAiDraftMaterial>,
    recheck = true,
  ) => {
    const updated = drafts.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d))
    onChangeDrafts(
      recheck
        ? recomputeDraftStatuses(updated, existingExpressions, isJapanese)
        : updated,
    )
  }

  const removeRow = (tempId: string) => {
    const filtered = drafts.filter((d) => d.tempId !== tempId)
    onChangeDrafts(recomputeDraftStatuses(filtered, existingExpressions, isJapanese))
  }

  const addManualRow = () => {
    const nextRow: SegmentAiDraftMaterial = {
      tempId: `manual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      selected: true,
      status: 'new',
      wordId: null,
      sentenceId: null,
      expression: '',
      kanjiForm: null,
      furigana: null,
      contentType: 'word',
      reading: '',
      meaning: '',
      exampleNote: '',
      audioUrl: null,
      audioText: '',
      warnings: [],
    }
    onChangeDrafts(
      recomputeDraftStatuses([...drafts, nextRow], existingExpressions, isJapanese),
    )
    setFilter('all')
  }

  const toggleAll = (checked: boolean) => {
    onChangeDrafts(drafts.map((d) => ({ ...d, selected: checked })))
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#fff4f5] border border-[#f0dce0] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#251818] cursor-pointer">
            <input
              type="checkbox"
              disabled={disabled || drafts.length === 0}
              checked={allSelected}
              onChange={(e) => toggleAll(e.target.checked)}
            />
            <span>
              Pilih Semua ({counts.selected}/{drafts.length})
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { key: 'all', label: `Semua (${drafts.length})` },
                { key: 'bank_fk', label: `Dari Bank (${counts.bankFk})` },
                { key: 'new', label: `Baru (${counts.brandNew})` },
                { key: 'needs_check', label: `Perlu Cek (${counts.needsCheck})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#7d061d] text-white'
                      : 'bg-white text-[#584141] border border-[#f0dce0] hover:bg-[#fff0ef]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={addManualRow}
          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e7cdd2] px-3 py-1 text-[11px] font-bold text-[#7d061d] hover:bg-[#fff0ef] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Tambah Baris
        </button>
      </div>

      {/* Editable Draft Rows */}
      <div className="space-y-2.5 max-h-[44vh] overflow-y-auto pr-1">
        {visibleDrafts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#e7cdd2] bg-[#fffafb] px-4 py-8 text-center text-xs font-semibold text-[#6f4e56]">
            Tidak ada baris materi pada filter ini.
          </div>
        ) : (
          visibleDrafts.map((row, idx) => (
            <div
              key={row.tempId}
              className={`rounded-2xl border p-3 space-y-2 transition ${
                row.status === 'needs_check'
                  ? 'border-amber-300 bg-amber-50/40'
                  : row.selected
                    ? 'border-[#005e5a]/35 bg-white'
                    : 'border-[#f0dce0] bg-[#fffafb] opacity-75'
              }`}
            >
              {/* Row Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={row.selected}
                    aria-label={`Pilih baris ${idx + 1}: ${row.expression}`}
                    onChange={(e) =>
                      updateRow(row.tempId, { selected: e.target.checked }, false)
                    }
                  />
                  <span className="text-[11px] font-bold text-[#6f4e56] tabular-nums">
                    #{idx + 1}
                  </span>
                  <StatusBadge status={row.status} />
                  {isJapanese && (row.kanjiForm || row.furigana) && (
                    <span className="rounded-lg bg-[#fff8f7] border border-[#f0dce0] px-2 py-0.5">
                      <FuriganaText
                        text={row.kanjiForm || row.expression}
                        furigana={row.furigana || row.expression}
                        className="font-jp-serif text-xs font-bold text-[#251818]"
                      />
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeRow(row.tempId)}
                  title="Hapus baris dari draf"
                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Hapus
                </button>
              </div>

              {/* Inline Editable Fields */}
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-12 sm:col-span-4">
                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                    Ungkapan / Kalimat *
                  </label>
                  <input
                    disabled={disabled}
                    value={row.expression}
                    onChange={(e) =>
                      updateRow(row.tempId, {
                        expression: e.target.value,
                        wordId: null,
                        sentenceId: null,
                      })
                    }
                    placeholder="Ungkapan target"
                    className={`${fieldCls} ${isJapanese ? 'font-jp-sans font-bold' : 'font-semibold'}`}
                  />
                </div>
                <div className="col-span-6 sm:col-span-2">
                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                    Tipe
                  </label>
                  <select
                    disabled={disabled}
                    value={row.contentType}
                    onChange={(e) =>
                      updateRow(row.tempId, {
                        contentType: e.target.value as SegmentAiContentType,
                      })
                    }
                    className={fieldCls}
                  >
                    <option value="character">Huruf</option>
                    <option value="word">Kosakata</option>
                    <option value="sentence">Kalimat</option>
                  </select>
                </div>
                <div className="col-span-6 sm:col-span-3">
                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                    Bacaan
                  </label>
                  <input
                    disabled={disabled}
                    value={row.reading}
                    onChange={(e) => updateRow(row.tempId, { reading: e.target.value })}
                    placeholder={isJapanese ? 'gakusei' : 'Fonetik'}
                    className={fieldCls}
                  />
                </div>
                <div className="col-span-12 sm:col-span-3">
                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                    Arti Indonesia *
                  </label>
                  <input
                    disabled={disabled}
                    value={row.meaning}
                    onChange={(e) => updateRow(row.tempId, { meaning: e.target.value })}
                    placeholder="Arti tanpa bocoran bacaan"
                    className={fieldCls}
                  />
                </div>

                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                    Teks Audio (TTS)
                  </label>
                  <input
                    disabled={disabled}
                    value={row.audioText}
                    onChange={(e) => updateRow(row.tempId, { audioText: e.target.value })}
                    placeholder="Teks bersih untuk dibacakan suara"
                    className={`${fieldCls} ${isJapanese ? 'font-jp-sans' : ''}`}
                  />
                </div>
                <div className="col-span-12 sm:col-span-7">
                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                    Catatan Singkat
                  </label>
                  <input
                    disabled={disabled}
                    value={row.exampleNote}
                    onChange={(e) =>
                      updateRow(row.tempId, { exampleNote: e.target.value })
                    }
                    placeholder="Penjelasan singkat untuk pemula"
                    className={fieldCls}
                  />
                </div>

                {isJapanese && (
                  <>
                    <div className="col-span-6">
                      <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                        Kanji (opsional)
                      </label>
                      <input
                        disabled={disabled}
                        value={row.kanjiForm ?? ''}
                        onChange={(e) =>
                          updateRow(
                            row.tempId,
                            { kanjiForm: e.target.value.trim() || null },
                            false,
                          )
                        }
                        placeholder="Contoh: 学生"
                        className={`${fieldCls} font-jp-serif`}
                      />
                    </div>
                    <div className="col-span-6">
                      <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                        Furigana (opsional)
                      </label>
                      <input
                        disabled={disabled}
                        value={row.furigana ?? ''}
                        onChange={(e) =>
                          updateRow(
                            row.tempId,
                            { furigana: e.target.value.trim() || null },
                            false,
                          )
                        }
                        placeholder="Contoh: 学生[がくせい]"
                        className={`${fieldCls} font-jp-serif`}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Warnings */}
              {row.warnings.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {row.warnings.map((w, wIdx) => (
                    <span
                      key={`${w.code}-${wIdx}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-100/80 px-2 py-0.5 text-[10px] font-semibold text-amber-950"
                    >
                      <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                      {w.message}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
