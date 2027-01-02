'use client'

import { CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  SEGMENT_AI_DEFAULT_COUNT,
  type SegmentAiApplyResponse,
  type SegmentAiDraftMaterial,
  type SegmentAiMixPreference,
  type SegmentAiPreviewResponse,
  type SegmentAiProviderChoice,
  type SegmentAiSaveMode,
} from '@/lib/aiSegmentTypes'
import AdminModal from '../AdminModal'
import SegmentAiConfigModal from './SegmentAiConfigModal'
import SegmentAiDiffSummary from './SegmentAiDiffSummary'
import SegmentAiReviewTable from './SegmentAiReviewTable'

export interface SegmentAiEditorModalProps {
  open: boolean
  topicId: string
  topicTitle: string
  unitTitle?: string
  sectionTitle?: string
  languageCode?: string
  existingMaterials: Array<{ expression: string }>
  existingExerciseTypes?: string[]
  onClose: () => void
  onApplied: (result: SegmentAiApplyResponse) => void
  onNotify: (msg: string, isError?: boolean) => void
}

export default function SegmentAiEditorModal({
  open,
  topicId,
  topicTitle,
  unitTitle,
  sectionTitle,
  languageCode = 'ja',
  existingMaterials,
  existingExerciseTypes = [],
  onClose,
  onApplied,
  onNotify,
}: SegmentAiEditorModalProps) {
  const isJapanese = languageCode.toLowerCase() === 'ja'

  const [step, setStep] = useState<'config' | 'review'>('config')
  const [choices, setChoices] = useState<SegmentAiProviderChoice[]>([])
  const [choicesLoading, setChoicesLoading] = useState(false)
  const [provider, setProvider] = useState('auto')
  const [targetCount, setTargetCount] = useState(SEGMENT_AI_DEFAULT_COUNT)
  const [mixPreference, setMixPreference] =
    useState<SegmentAiMixPreference>('balanced')
  const [customInstruction, setCustomInstruction] = useState('')
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    msg: string
    tone: 'info' | 'busy' | 'error'
  } | null>(null)

  // Review state (strictly local until admin confirms & saves)
  const [rationale, setRationale] = useState('')
  const [exerciseRationale, setExerciseRationale] = useState('')
  const [usedFallback, setUsedFallback] = useState(false)
  const [drafts, setDrafts] = useState<SegmentAiDraftMaterial[]>([])
  const [oldExerciseTypes, setOldExerciseTypes] = useState<string[]>(
    existingExerciseTypes,
  )
  const [recommendedExerciseTypes, setRecommendedExerciseTypes] = useState<
    string[]
  >([])
  const [selectedExerciseTypes, setSelectedExerciseTypes] = useState<string[]>(
    existingExerciseTypes,
  )
  const [updateExerciseTypes, setUpdateExerciseTypes] = useState(true)
  const [saveMode, setSaveMode] = useState<SegmentAiSaveMode>('append')

  useEffect(() => {
    if (!open) return

    let alive = true
    setStep('config')
    setGenerating(false)
    setSaving(false)
    setNotice(null)
    setDrafts([])
    setRationale('')
    setExerciseRationale('')
    setUsedFallback(false)
    setSaveMode('append')
    setUpdateExerciseTypes(true)
    setOldExerciseTypes(existingExerciseTypes)
    setRecommendedExerciseTypes([])
    setSelectedExerciseTypes(existingExerciseTypes)
    setChoicesLoading(true)

    fetch('/api/admin/segment-ai/preview')
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return
        if (json?.ok && Array.isArray(json.choices)) {
          const list = json.choices as SegmentAiProviderChoice[]
          setChoices(list)
          setProvider((prev) =>
            list.some((c) => c.id === prev) ? prev : (list[0]?.id ?? 'auto'),
          )
        }
      })
      .catch(() => {
        if (!alive) return
        setNotice({
          msg: 'Tidak dapat memuat daftar layanan bantuan otomatis. Silakan coba lagi.',
          tone: 'error',
        })
      })
      .finally(() => {
        if (alive) setChoicesLoading(false)
      })

    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, topicId])

  const handleGeneratePreview = async () => {
    if (generating) return
    setGenerating(true)
    setNotice(null)

    try {
      const res = await fetch('/api/admin/segment-ai/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId,
          provider,
          targetCount,
          mixPreference,
          customInstruction: customInstruction.trim() || undefined,
        }),
      })
      const json = (await res.json().catch(() => null)) as
        | SegmentAiPreviewResponse
        | { ok?: false; busy?: boolean; message?: string }
        | null

      if (!res.ok || !json || !json.ok) {
        const isBusy = Boolean(
          (json && 'busy' in json && json.busy) || res.status === 429,
        )
        setNotice({
          msg:
            (json && 'message' in json && json.message) ||
            (isBusy
              ? 'Layanan bantuan otomatis sedang ramai. Silakan tunggu sebentar atau pilih alternatif lain.'
              : 'Belum berhasil menyusun draf materi. Silakan coba lagi.'),
          tone: isBusy ? 'busy' : 'error',
        })
        return
      }

      setRationale(json.rationale)
      setExerciseRationale(json.exerciseRationale || '')
      setUsedFallback(Boolean(json.usedFallback))
      setDrafts(json.drafts)
      setOldExerciseTypes(json.existingExerciseTypes)
      setRecommendedExerciseTypes(json.exerciseTypes)
      setSelectedExerciseTypes(json.exerciseTypes)
      setUpdateExerciseTypes(true)
      setSaveMode('append')
      setStep('review')
    } catch {
      setNotice({
        msg: 'Gagal terhubung ke server. Periksa koneksi lalu coba lagi.',
        tone: 'error',
      })
    } finally {
      setGenerating(false)
    }
  }

  const handleConfirmSave = async (confirmedReplace: boolean) => {
    if (saving) return

    const chosen = drafts.filter(
      (d) =>
        d.selected &&
        d.expression.trim().length > 0 &&
        d.meaning.trim().length > 0,
    )
    if (chosen.length === 0) {
      onNotify('Pilih minimal 1 baris materi yang lengkap sebelum menyimpan.', true)
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/admin/segment-ai/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId,
          mode: saveMode,
          confirmReplace: saveMode === 'replace' ? confirmedReplace : false,
          updateExerciseTypes,
          exerciseTypes: updateExerciseTypes ? selectedExerciseTypes : undefined,
          materials: chosen.map((d) => ({
            wordId: d.wordId,
            sentenceId: d.sentenceId,
            expression: d.expression.trim(),
            kanjiForm: isJapanese ? d.kanjiForm?.trim() || null : null,
            furigana: isJapanese ? d.furigana?.trim() || null : null,
            wordHints: d.wordHints,
            contentType: d.contentType,
            reading: d.reading.trim() || null,
            meaning: d.meaning.trim(),
            exampleNote: d.exampleNote.trim() || null,
            audioUrl: d.audioUrl,
            audioText: d.audioText.trim() || d.expression.trim(),
            isActive: true,
          })),
        }),
      })

      const json = (await res.json().catch(() => null)) as
        | SegmentAiApplyResponse
        | { ok?: false; message?: string }
        | null

      if (!res.ok || !json || !json.ok) {
        onNotify(
          (json && 'message' in json && json.message) ||
            'Gagal menyimpan draf materi ke database.',
          true,
        )
        return
      }

      const summaryMsg =
        json.mode === 'replace'
          ? `Isi segmen diperbarui: ${json.createdCount} materi baru menggantikan ${json.deletedCount} materi lama.`
          : json.skippedCount > 0
            ? `${json.createdCount} materi baru ditambahkan (${json.skippedCount} duplikat dilewati).`
            : `${json.createdCount} materi baru berhasil ditambahkan ke segmen.`

      onNotify(summaryMsg)
      onApplied(json)
      onClose()
    } catch {
      onNotify('Gagal terhubung ke server saat menyimpan materi.', true)
    } finally {
      setSaving(false)
    }
  }

  const existingExpressions = existingMaterials.map((m) => m.expression)

  return (
    <AdminModal
      open={open}
      maxWidthClass={step === 'review' ? 'max-w-5xl' : 'max-w-2xl'}
      title={
        step === 'config'
          ? `Bantu Edit dengan AI • ${topicTitle}`
          : `Tinjau Draf Materi • ${topicTitle}`
      }
      subtitle={
        step === 'config'
          ? 'Atur pilihan layanan dan jumlah materi. Hasil akan ditampilkan sebagai draf untuk ditinjau terlebih dahulu.'
          : 'Periksa, centang, dan ubah kolom secara langsung. Tidak ada perubahan tersimpan sebelum Anda menekan tombol Konfirmasi & Simpan.'
      }
      onClose={() => {
        if (saving) return
        onClose()
      }}
    >
      {step === 'config' ? (
        <SegmentAiConfigModal
          unitTitle={unitTitle}
          sectionTitle={sectionTitle}
          topicTitle={topicTitle}
          existingMaterialCount={existingMaterials.length}
          isJapanese={isJapanese}
          choices={choices}
          choicesLoading={choicesLoading}
          provider={provider}
          targetCount={targetCount}
          mixPreference={mixPreference}
          customInstruction={customInstruction}
          generating={generating}
          notice={notice}
          onChangeProvider={setProvider}
          onChangeTargetCount={setTargetCount}
          onChangeMixPreference={setMixPreference}
          onChangeCustomInstruction={setCustomInstruction}
          onCancel={onClose}
          onGenerate={() => void handleGeneratePreview()}
        />
      ) : (
        <div className="space-y-4">
          {/* Rationale Banner */}
          <div className="rounded-2xl bg-[#005e5a]/8 border border-[#005e5a]/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#004441]">
            <div className="flex items-start gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#005e5a] shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{rationale}</p>
            </div>
            {usedFallback && (
              <span className="rounded-full bg-white border border-[#005e5a]/25 px-2.5 py-0.5 text-[10px] font-bold text-[#004441] shrink-0">
                Memakai layanan cadangan
              </span>
            )}
          </div>

          <SegmentAiReviewTable
            drafts={drafts}
            existingExpressions={existingExpressions}
            isJapanese={isJapanese}
            disabled={saving}
            onChangeDrafts={setDrafts}
          />

          <SegmentAiDiffSummary
            existingCount={existingMaterials.length}
            drafts={drafts}
            oldExerciseTypes={oldExerciseTypes}
            recommendedExerciseTypes={recommendedExerciseTypes}
            exerciseRationale={exerciseRationale}
            selectedExerciseTypes={selectedExerciseTypes}
            updateExerciseTypes={updateExerciseTypes}
            saveMode={saveMode}
            saving={saving}
            onToggleUpdateExerciseTypes={setUpdateExerciseTypes}
            onChangeSelectedExerciseTypes={setSelectedExerciseTypes}
            onChangeSaveMode={setSaveMode}
            onBackToConfig={() => {
              setNotice(null)
              setStep('config')
            }}
            onCancel={onClose}
            onConfirmSave={(confirmed) => void handleConfirmSave(confirmed)}
          />
        </div>
      )}
    </AdminModal>
  )
}
