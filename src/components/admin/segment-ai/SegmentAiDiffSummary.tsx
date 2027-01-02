'use client'

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Save,
} from 'lucide-react'
import { useMemo } from 'react'
import type {
  SegmentAiDraftMaterial,
  SegmentAiSaveMode,
} from '@/lib/aiSegmentTypes'
import {
  formatExerciseLabel,
  isCustomExerciseToken,
  TREE_EXERCISE_OPTIONS,
} from '@/lib/exerciseTypes'
import { useAdminConfirm } from '../AdminConfirmDialog'

export interface SegmentAiDiffSummaryProps {
  existingCount: number
  drafts: SegmentAiDraftMaterial[]
  oldExerciseTypes: string[]
  recommendedExerciseTypes: string[]
  exerciseRationale?: string
  selectedExerciseTypes: string[]
  updateExerciseTypes: boolean
  saveMode: SegmentAiSaveMode
  saving: boolean
  onToggleUpdateExerciseTypes: (next: boolean) => void
  onChangeSelectedExerciseTypes: (next: string[]) => void
  onChangeSaveMode: (next: SegmentAiSaveMode) => void
  onBackToConfig: () => void
  onCancel: () => void
  onConfirmSave: (confirmedReplace: boolean) => void
}

export default function SegmentAiDiffSummary({
  existingCount,
  drafts,
  oldExerciseTypes,
  recommendedExerciseTypes,
  exerciseRationale,
  selectedExerciseTypes,
  updateExerciseTypes,
  saveMode,
  saving,
  onToggleUpdateExerciseTypes,
  onChangeSelectedExerciseTypes,
  onChangeSaveMode,
  onBackToConfig,
  onCancel,
  onConfirmSave,
}: SegmentAiDiffSummaryProps) {
  const confirm = useAdminConfirm()

  const stats = useMemo(() => {
    const checked = drafts.filter((d) => d.selected)
    const validChecked = checked.filter(
      (d) => d.expression.trim().length > 0 && d.meaning.trim().length > 0,
    )
    const needsCheckSelected = validChecked.filter(
      (d) => d.status === 'needs_check',
    ).length
    const duplicateExistingSelected = validChecked.filter((d) =>
      d.warnings.some((w) => w.code === 'duplicate_existing'),
    ).length
    const estimatedAdded = Math.max(
      0,
      validChecked.length - duplicateExistingSelected,
    )
    const estimatedFinalCount =
      saveMode === 'replace'
        ? validChecked.length
        : existingCount + estimatedAdded

    return {
      checkedCount: checked.length,
      validCount: validChecked.length,
      invalidCheckedCount: checked.length - validChecked.length,
      needsCheckSelected,
      duplicateExistingSelected,
      estimatedAdded,
      estimatedFinalCount,
    }
  }, [drafts, existingCount, saveMode])

  const oldSet = useMemo(() => new Set(oldExerciseTypes), [oldExerciseTypes])
  const recommendedSet = useMemo(
    () => new Set(recommendedExerciseTypes),
    [recommendedExerciseTypes],
  )
  const customOldTokens = useMemo(
    () => oldExerciseTypes.filter(isCustomExerciseToken),
    [oldExerciseTypes],
  )

  const toggleExercise = (key: string) => {
    const exists = selectedExerciseTypes.includes(key)
    if (exists && selectedExerciseTypes.length <= 1) return
    onChangeSelectedExerciseTypes(
      exists
        ? selectedExerciseTypes.filter((k) => k !== key)
        : [...selectedExerciseTypes, key],
    )
  }

  const handleSaveClick = async () => {
    if (saving || stats.validCount === 0) return

    if (saveMode === 'replace') {
      const ok = await confirm({
        title: 'Ganti Seluruh Materi Segmen?',
        message: `Mode Ganti Isi Segmen akan menghapus ${existingCount} materi lama pada segmen ini dan menggantinya dengan ${stats.validCount} materi baru yang Anda pilih.\nPastikan seluruh baris sudah ditinjau sebelum melanjutkan.`,
        confirmLabel: `Ya, Ganti dengan ${stats.validCount} Materi`,
        cancelLabel: 'Batal',
        tone: 'warning',
        icon: 'warning',
      })
      if (!ok) return
      onConfirmSave(true)
      return
    }

    onConfirmSave(false)
  }

  return (
    <div className="space-y-3.5 pt-2 border-t border-[#f0dce0]">
      {/* Diff Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-[#f0dce0] bg-[#fff8f7] px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
            Materi Saat Ini
          </p>
          <p className="text-lg font-extrabold text-[#251818] tabular-nums">
            {existingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#f0dce0] bg-[#fff8f7] px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
            Draf Dipilih Siap Simpan
          </p>
          <p className="text-lg font-extrabold text-[#005e5a] tabular-nums">
            {stats.validCount}
            {stats.invalidCheckedCount > 0 && (
              <span className="ml-1.5 text-[11px] font-semibold text-amber-800">
                ({stats.invalidCheckedCount} belum lengkap)
              </span>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[#005e5a]/25 bg-[#005e5a]/8 px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#004441]">
            Perkiraan Total Akhir
          </p>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-[#6f4e56] tabular-nums">
              {existingCount}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#005e5a]" />
            <span className="text-lg font-extrabold text-[#004441] tabular-nums">
              {stats.estimatedFinalCount}
            </span>
            <span className="text-[10px] font-semibold text-[#004441]">
              ({saveMode === 'replace' ? 'Ganti' : `+${stats.estimatedAdded} baru`})
            </span>
          </div>
        </div>
      </div>

      {/* Save Mode Selector (Append vs Replace) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => onChangeSaveMode('append')}
          className={`rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-50 ${
            saveMode === 'append'
              ? 'border-[#005e5a] bg-[#005e5a]/8'
              : 'border-[#f0dce0] bg-white hover:bg-[#fff8f7]'
          }`}
        >
          <p
            className={`text-xs font-bold ${
              saveMode === 'append' ? 'text-[#004441]' : 'text-[#251818]'
            }`}
          >
            Tambahkan (Append) — Disarankan
          </p>
          <p className="text-[11px] text-[#584141] mt-0.5">
            Pertahankan materi lama dan tambahkan materi baru yang dipilih (duplikat otomatis dilewati).
          </p>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => onChangeSaveMode('replace')}
          className={`rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-50 ${
            saveMode === 'replace'
              ? 'border-amber-500 bg-amber-50'
              : 'border-[#f0dce0] bg-white hover:bg-[#fff8f7]'
          }`}
        >
          <p
            className={`text-xs font-bold ${
              saveMode === 'replace' ? 'text-amber-950' : 'text-[#251818]'
            }`}
          >
            Ganti Isi Segmen (Replace)
          </p>
          <p className="text-[11px] text-[#584141] mt-0.5">
            Hapus {existingCount} materi lama pada segmen ini lalu isi ulang seluruhnya dengan draf terpilih.
          </p>
        </button>
      </div>

      {/* Exercise Types Diff & AI Recommendation */}
      <div className="rounded-2xl border border-[#f0dce0] bg-[#fffafb] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#251818] cursor-pointer">
            <input
              type="checkbox"
              disabled={saving}
              checked={updateExerciseTypes}
              onChange={(e) => onToggleUpdateExerciseTypes(e.target.checked)}
            />
            <span>Ikut perbarui Jenis Latihan Segmen</span>
          </label>
          {updateExerciseTypes && recommendedExerciseTypes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  onChangeSelectedExerciseTypes([...recommendedExerciseTypes])
                }
                className="rounded-full bg-[#005e5a]/10 border border-[#005e5a]/25 px-2.5 py-0.5 text-[10px] font-bold text-[#004441] hover:bg-[#005e5a]/20 cursor-pointer"
              >
                Pakai Rekomendasi AI
              </button>
              {oldExerciseTypes.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    onChangeSelectedExerciseTypes([...oldExerciseTypes])
                  }
                  className="rounded-full bg-white border border-[#e7cdd2] px-2.5 py-0.5 text-[10px] font-semibold text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                >
                  Samakan Saat Ini
                </button>
              )}
            </div>
          )}
        </div>

        {/* Side-by-side comparison: Current vs AI Recommendation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-xl bg-white border border-[#f0dce0] px-3 py-2 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
              Saat Ini ({oldExerciseTypes.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {oldExerciseTypes.length > 0 ? (
                oldExerciseTypes.map((k) => (
                  <span
                    key={k}
                    className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-[10px] font-semibold text-[#584141]"
                  >
                    {formatExerciseLabel(k)}
                  </span>
                ))
              ) : (
                <span className="text-[#9a737c]">Belum diatur</span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#005e5a]/6 border border-[#005e5a]/25 px-3 py-2 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#004441]">
              Rekomendasi AI ({recommendedExerciseTypes.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {recommendedExerciseTypes.length > 0 ? (
                recommendedExerciseTypes.map((k) => {
                  const isAdded = !oldSet.has(k)
                  return (
                    <span
                      key={k}
                      className="rounded-full bg-[#005e5a] px-2 py-0.5 text-[10px] font-bold text-white"
                    >
                      {formatExerciseLabel(k)}
                      {isAdded ? ' +Baru' : ''}
                    </span>
                  )
                })
              ) : (
                <span className="text-[#584141]">Mengikuti pengaturan saat ini</span>
              )}
            </div>
            {exerciseRationale && (
              <p className="text-[10px] text-[#004441] leading-snug pt-0.5">
                {exerciseRationale}
              </p>
            )}
          </div>
        </div>

        {updateExerciseTypes && (
          <div className="space-y-1.5 pt-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
              Sesuaikan Pilihan yang Akan Disimpan ({selectedExerciseTypes.length} aktif):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TREE_EXERCISE_OPTIONS.map((opt) => {
                const active = selectedExerciseTypes.includes(opt.key)
                const isAdded = active && !oldSet.has(opt.key)
                const isAiPick = recommendedSet.has(opt.key)
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={saving}
                    onClick={() => toggleExercise(opt.key)}
                    title={
                      isAiPick
                        ? 'Direkomendasikan AI berdasarkan isi draf materi'
                        : undefined
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-[#7d061d] text-white'
                        : isAiPick
                          ? 'bg-[#005e5a]/10 text-[#004441] border border-[#005e5a]/30 hover:bg-[#005e5a]/20'
                          : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    }`}
                  >
                    {opt.label}
                    {isAdded ? ' +Baru' : ''}
                  </button>
                )
              })}
              {customOldTokens.map((tok) => {
                const active = selectedExerciseTypes.includes(tok)
                return (
                  <button
                    key={tok}
                    type="button"
                    disabled={saving}
                    onClick={() => toggleExercise(tok)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-[#004441] text-white'
                        : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    }`}
                  >
                    {formatExerciseLabel(tok)}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Soft Warning if any selected rows still marked Perlu Cek */}
      {stats.needsCheckSelected > 0 && (
        <p className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-900">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            Ada {stats.needsCheckSelected} baris terpilih yang masih bertanda &ldquo;Perlu Cek&rdquo;. Anda tetap dapat menyimpannya atau meninjaunya terlebih dahulu di tabel atas.
          </span>
        </p>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={saving}
          onClick={onBackToConfig}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#faf3f4] px-3.5 py-2 text-xs font-semibold text-[#584141] transition hover:bg-[#fff0ef] hover:text-[#251818] disabled:opacity-50 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Ubah Pengaturan / Buat Ulang
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving || stats.validCount === 0}
            onClick={() => void handleSaveClick()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#9e2431] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Menyimpan ke Database...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                Konfirmasi &amp; Simpan ke Database ({stats.validCount})
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
