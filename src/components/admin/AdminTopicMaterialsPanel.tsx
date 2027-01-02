'use client'

import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Eye,
  EyeOff,
  Languages,
  Pencil,
  Plus,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import FuriganaText from '../FuriganaText'
import JapanLoading from './JapanLoading'
import SegmentAiEditorModal from './segment-ai/SegmentAiEditorModal'
import WordHintsEditor from './WordHintsEditor'
import type { WordHintEntry } from '@/types/curriculum'
import type { TopicMaterialRow } from './types'

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export interface TopicOption {
  id: string
  title: string
  sectionLabel?: string
}

export default function AdminTopicMaterialsPanel({
  topicId,
  topicTitle,
  sectionTitle,
  existingExerciseTypes = [],
  languageCode,
  availableTopics = [],
  canEdit = true,
  onNotify,
  onChanged,
}: {
  topicId: string
  topicTitle?: string
  sectionTitle?: string
  existingExerciseTypes?: string[]
  languageCode?: string
  availableTopics?: TopicOption[]
  canEdit?: boolean
  onNotify: (msg: string, isError?: boolean) => void
  onChanged?: (count: number) => void
}) {
  const confirm = useAdminConfirm()
  const isJapanese = (languageCode || '').toLowerCase() === 'ja'

  const [loading, setLoading] = useState(true)
  const [materials, setMaterials] = useState<TopicMaterialRow[]>([])
  const [saving, setSaving] = useState(false)
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [aiModalOpen, setAiModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    topicId,
    expression: '',
    kanjiForm: '',
    furigana: '',
    wordHints: [] as WordHintEntry[],
    contentType: 'auto' as 'auto' | 'character' | 'word' | 'sentence',
    reading: '',
    meaning: '',
    exampleNote: '',
    audioUrl: '',
    audioText: '',
    sortOrder: 1,
    isActive: true,
  })

  const onNotifyRef = useRef(onNotify)
  const onChangedRef = useRef(onChanged)
  useEffect(() => {
    onNotifyRef.current = onNotify
  }, [onNotify])
  useEffect(() => {
    onChangedRef.current = onChanged
  }, [onChanged])

  const loadMaterials = useCallback(
    async (notifyParent = false) => {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/admin/topic-materials?topicId=${encodeURIComponent(topicId)}`,
        )
        const json = await res.json()
        if (res.ok && json.ok) {
          const list: TopicMaterialRow[] = json.data ?? []
          setMaterials(list)
          setSelectedIds((prev) => prev.filter((id) => list.some((m) => m.id === id)))
          if (notifyParent) onChangedRef.current?.(list.length)
        } else {
          onNotifyRef.current(json.message || 'Gagal memuat daftar materi.', true)
        }
      } catch {
        onNotifyRef.current('Gagal terhubung ke server.', true)
      } finally {
        setLoading(false)
      }
    },
    [topicId],
  )

  useEffect(() => {
    loadMaterials(false)
  }, [loadMaterials])

  const openEdit = (row: TopicMaterialRow) => {
    setEditingId(row.id)
    setForm({
      topicId: row.topicId,
      expression: row.expression,
      kanjiForm: row.kanjiForm ?? '',
      furigana: row.furigana ?? '',
      wordHints: Array.isArray(row.wordHints) ? row.wordHints : [],
      contentType: row.contentType ?? 'auto',
      reading: row.reading ?? '',
      meaning: row.meaning,
      exampleNote: row.exampleNote ?? '',
      audioUrl: row.audioUrl ?? '',
      audioText: row.audioText ?? '',
      sortOrder: row.sortOrder,
      isActive: row.isActive,
    })
    setModalOpen(true)
  }

  const saveMaterial = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.expression.trim() || !form.meaning.trim()) {
      onNotify('Ungkapan/kalimat materi dan arti wajib diisi.', true)
      return
    }
    setSaving(true)
    try {
      const payload = editingId
        ? {
            id: editingId,
            topicId: form.topicId,
            expression: form.expression.trim(),
            kanjiForm: isJapanese ? form.kanjiForm.trim() || null : null,
            furigana: isJapanese ? form.furigana.trim() || null : null,
            wordHints: form.wordHints,
            contentType: form.contentType,
            reading: form.reading.trim() || null,
            meaning: form.meaning.trim(),
            exampleNote: form.exampleNote.trim() || null,
            audioUrl: form.audioUrl.trim() || null,
            audioText: form.audioText.trim() || null,
            sortOrder: form.sortOrder,
            isActive: form.isActive,
          }
        : {
            topicId,
            expression: form.expression.trim(),
            kanjiForm: isJapanese ? form.kanjiForm.trim() || null : null,
            furigana: isJapanese ? form.furigana.trim() || null : null,
            wordHints: form.wordHints,
            contentType: form.contentType,
            reading: form.reading.trim() || null,
            meaning: form.meaning.trim(),
            exampleNote: form.exampleNote.trim() || null,
            audioUrl: form.audioUrl.trim() || null,
            audioText: form.audioText.trim() || null,
            sortOrder: form.sortOrder,
            isActive: form.isActive,
          }

      const res = await fetch('/api/admin/topic-materials', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        const moved = editingId && form.topicId !== topicId
        onNotify(
          moved
            ? 'Materi berhasil dipindahkan ke pembahasan lain.'
            : editingId
              ? 'Materi berhasil diperbarui.'
              : 'Materi baru ditambahkan tanpa menimpa data lama.',
        )
        setModalOpen(false)
        await loadMaterials(true)
      } else {
        onNotify(json.message || 'Gagal menyimpan materi.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  const moveOrder = async (row: TopicMaterialRow, direction: 'up' | 'down') => {
    const res = await fetch('/api/admin/topic-materials', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, action: 'moveOrder', direction }),
    })
    if (res.ok) {
      await loadMaterials(true)
    } else {
      onNotify('Gagal mengubah urutan materi.', true)
    }
  }

  const toggleActive = async (row: TopicMaterialRow) => {
    const res = await fetch('/api/admin/topic-materials', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, isActive: !row.isActive }),
    })
    if (res.ok) {
      onNotify(`Materi ${!row.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`)
      await loadMaterials(true)
    } else {
      onNotify('Gagal mengubah status materi.', true)
    }
  }

  const deleteMaterial = async (row: TopicMaterialRow) => {
    const ok = await confirm({
      title: 'Hapus Materi',
      message: `Hapus materi "${row.expression}"? Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/topic-materials?id=${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify('Materi dihapus.')
      await loadMaterials(true)
    } else {
      onNotify(json.message || 'Gagal menghapus materi.', true)
    }
  }

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const bulkDeleteIds = async (ids: string[], label: string) => {
    if (ids.length === 0) return
    const ok = await confirm({
      title: 'Hapus Materi Massal',
      message: `${label} (${ids.length} materi)? Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: `Ya, Hapus ${ids.length} Materi`,
      tone: 'danger',
    })
    if (!ok) return
    setBulkBusy(true)
    try {
      const res = await fetch('/api/admin/topic-materials', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify(`${json.deletedCount ?? ids.length} materi berhasil dihapus.`)
        setSelectedIds([])
        setSelectMode(false)
        await loadMaterials(true)
      } else {
        onNotify(json.message || 'Gagal menghapus materi terpilih.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBulkBusy(false)
    }
  }

  const bulkSetActive = async (ids: string[], isActive: boolean) => {
    if (ids.length === 0) return
    setBulkBusy(true)
    try {
      const res = await fetch('/api/admin/topic-materials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action: 'setActive', isActive }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify(
          `${json.updatedCount ?? ids.length} materi ${isActive ? 'diaktifkan' : 'dinonaktifkan'}.`,
        )
        await loadMaterials(true)
      } else {
        onNotify(json.message || 'Gagal memperbarui status materi.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBulkBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[#7d061d] shrink-0" />
            <h5 className="text-xs font-bold text-[#251818] truncate">
              Materi Pembahasan{topicTitle ? ` • ${topicTitle}` : ''}
            </h5>
            <span className="rounded-full bg-[#fff0ef] px-2 py-0.5 text-[10px] font-bold text-[#7d061d] tabular-nums">
              {materials.length} Materi
            </span>
          </div>
        </div>
        {canEdit && (
        <div className="flex flex-wrap items-center gap-1.5">
          {materials.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.length === 1) {
                    const target = materials.find((m) => m.id === selectedIds[0])
                    if (target) {
                      openEdit(target)
                      return
                    }
                  }
                  setSelectMode((v) => {
                    const next = !v
                    if (!next) setSelectedIds([])
                    return next
                  })
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  selectMode
                    ? 'bg-[#7d061d] text-white'
                    : 'bg-[#faf3f4] text-[#251818] hover:bg-[#fff0ef]'
                }`}
              >
                <Pencil className="w-3 h-3" />
                {selectMode ? 'Selesai Edit' : 'Edit'}
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => {
                  if (selectedIds.length > 0) {
                    void bulkSetActive(selectedIds, false)
                    return
                  }
                  setSelectMode(true)
                  onNotify('Pilih materi yang ingin dinonaktifkan atau klik Nonaktifkan Semua.')
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#faf3f4] px-3 py-1.5 text-xs font-semibold text-[#584141] hover:bg-[#fff0ef] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <EyeOff className="w-3 h-3" />
                Nonaktifkan
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => {
                  if (selectedIds.length > 0) {
                    void bulkDeleteIds(selectedIds, 'Hapus materi yang dipilih')
                    return
                  }
                  setSelectMode(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                Hapus{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#005e5a] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#004a47] cursor-pointer whitespace-nowrap"
          >
            <Languages className="w-3 h-3" />
            Bantu Edit dengan AI
          </button>
          <Link href={`/admin/topics/${encodeURIComponent(topicId)}`} className={btnSoft}>
            <Plus className="w-3 h-3" />
            Tambah Materi
          </Link>
        </div>
        )}
      </div>

      {canEdit && selectMode && materials.length > 0 && (
        <div className="rounded-2xl bg-[#fff8f8] border border-[#dfbfbe]/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === materials.length ? [] : materials.map((m) => m.id),
                )
              }
              className="rounded-full bg-white border border-[#dfbfbe]/60 px-3 py-1 text-[11px] font-semibold text-[#251818] hover:bg-[#fff0ef] cursor-pointer"
            >
              {selectedIds.length === materials.length
                ? 'Batal Pilih Semua'
                : `Pilih Semua (${materials.length})`}
            </button>
            <span className="text-[11px] font-semibold text-[#584141] tabular-nums">
              {selectedIds.length} dipilih
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedIds.length > 0 ? (
              <>
                {selectedIds.length === 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = materials.find((m) => m.id === selectedIds[0])
                      if (target) openEdit(target)
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#7d061d] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit Terpilih
                  </button>
                )}
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void bulkSetActive(selectedIds, true)}
                  className="rounded-full bg-white border border-[#cde0df] px-2.5 py-1 text-[11px] font-semibold text-[#004441] hover:bg-[#eef7f6] disabled:opacity-50 cursor-pointer"
                >
                  Aktifkan ({selectedIds.length})
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void bulkSetActive(selectedIds, false)}
                  className="rounded-full bg-white border border-[#dfbfbe]/60 px-2.5 py-1 text-[11px] font-semibold text-[#584141] hover:bg-[#faf3f4] disabled:opacity-50 cursor-pointer"
                >
                  Nonaktifkan ({selectedIds.length})
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() =>
                    void bulkDeleteIds(selectedIds, 'Hapus materi yang dipilih')
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-red-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Hapus ({selectedIds.length})
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() =>
                    void bulkSetActive(
                      materials.map((m) => m.id),
                      true,
                    )
                  }
                  className="rounded-full bg-white border border-[#cde0df] px-2.5 py-1 text-[11px] font-semibold text-[#004441] hover:bg-[#eef7f6] disabled:opacity-50 cursor-pointer"
                >
                  Aktifkan Semua
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() =>
                    void bulkSetActive(
                      materials.map((m) => m.id),
                      false,
                    )
                  }
                  className="rounded-full bg-white border border-[#dfbfbe]/60 px-2.5 py-1 text-[11px] font-semibold text-[#584141] hover:bg-[#faf3f4] disabled:opacity-50 cursor-pointer"
                >
                  Nonaktifkan Semua
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() =>
                    void bulkDeleteIds(
                      materials.map((m) => m.id),
                      'Kosongkan seluruh materi di pembahasan ini',
                    )
                  }
                  className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  Hapus Semua
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <JapanLoading message="Memuat daftar materi..." />
      ) : materials.length === 0 ? (
        <div className="rounded-2xl bg-[#fff8f8] px-4 py-5 text-center space-y-2">
          <p className="text-xs font-semibold text-[#251818]">
            Pembahasan ini belum memiliki materi.
          </p>
          <p className="text-[11px] text-[#584141]">
            {canEdit
              ? 'Tambahkan ungkapan, kosakata, atau kalimat contoh secara berurutan.'
              : 'Belum ada materi pada pembahasan ini.'}
          </p>
          {canEdit && (
            <Link href={`/admin/topics/${encodeURIComponent(topicId)}`} className={btnSoft}>
              <Plus className="w-3 h-3" />
              Tambah Materi Pertama
            </Link>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#faf3f4]/70 divide-y divide-[#efe2e4] overflow-hidden">
          {materials.map((row, idx) => {
            const isChecked = selectedIds.includes(row.id)
            return (
            <div
              key={row.id}
              onClick={selectMode ? () => toggleSelectRow(row.id) : undefined}
              className={`px-3.5 py-2.5 flex items-start justify-between gap-2.5 transition ${
                selectMode ? 'cursor-pointer' : ''
              } ${
                isChecked
                  ? 'bg-[#fff0ef]'
                  : row.isActive
                    ? 'bg-white/90 hover:bg-white'
                    : 'bg-[#f6eff0] opacity-70'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {selectMode ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleSelectRow(row.id)
                    }}
                    aria-label={`Pilih ${row.expression}`}
                    className="mt-0.5 text-[#7d061d] shrink-0 cursor-pointer"
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4" />
                    ) : (
                      <Square className="w-4 h-4 text-[#8f7477]" />
                    )}
                  </button>
                ) : (
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#fff0ef] text-[10px] font-bold text-[#7d061d] tabular-nums">
                    {idx + 1}
                  </span>
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-xs font-bold text-[#251818] break-words">
                      {row.expression}
                    </p>
                    {row.reading && (
                      <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-[10px] font-medium text-[#7d061d]">
                        {row.reading}
                      </span>
                    )}
                    {!row.isActive && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        Nonaktif
                      </span>
                    )}
                    {(() => {
                      const hintCount = Array.isArray(row.wordHints) ? row.wordHints.length : 0
                      const isSentenceLike =
                        row.contentType === 'sentence' ||
                        (row.contentType === 'auto' && /\s/.test(row.expression.trim()))
                      if (hintCount === 0 && !isSentenceLike) return null
                      const cls =
                        hintCount > 0
                          ? 'bg-[#005e5a]/10 text-[#005e5a] hover:bg-[#005e5a]/20'
                          : 'bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100'
                      const label =
                        hintCount > 0 ? `Arti: ${hintCount} kata` : 'Belum ada arti'
                      if (!canEdit) {
                        return (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${cls}`}
                          >
                            {label}
                          </span>
                        )
                      }
                      return (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openEdit(row)
                          }}
                          title="Klik untuk mengatur petunjuk arti per kata"
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums transition cursor-pointer ${cls}`}
                        >
                          {label}
                        </button>
                      )
                    })()}
                  </div>
                  <p className="text-xs text-[#251818]/85">{row.meaning}</p>
                  {row.exampleNote && (
                    <p className="text-[11px] text-[#584141]">{row.exampleNote}</p>
                  )}
                  {(row.audioText || row.audioUrl) && (
                    <p className="inline-flex items-center gap-1 text-[10px] text-[#004441] font-medium">
                      <Volume2 className="w-3 h-3" />
                      {row.audioUrl ? 'Audio kustom terpasang' : `Audio TTS: ${row.audioText}`}
                    </p>
                  )}
                </div>
              </div>

              {canEdit && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation()
                    moveOrder(row, 'up')
                  }}
                  title="Naikkan urutan"
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === materials.length - 1}
                  onClick={(e) => {
                    e.stopPropagation()
                    moveOrder(row, 'down')
                  }}
                  title="Turunkan urutan"
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleActive(row)
                  }}
                  title={row.isActive ? 'Nonaktifkan materi' : 'Aktifkan materi'}
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                >
                  {row.isActive ? (
                    <Eye className="w-3.5 h-3.5 text-[#004441]" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    openEdit(row)
                  }}
                  title="Edit / Pindahkan materi"
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteMaterial(row)
                  }}
                  title="Hapus materi"
                  className="p-1 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              )}
            </div>
            )
          })}
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingId ? 'Ubah Materi' : 'Tambah Materi Baru'}
        subtitle={topicTitle ? `Pembahasan: ${topicTitle}` : undefined}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={saveMaterial} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              {isJapanese ? 'Ungkapan / Huruf / Kalimat *' : 'Ungkapan / Frasa / Kalimat *'}
            </label>
            <input
              required
              value={form.expression}
              onChange={(e) => setForm({ ...form, expression: e.target.value })}
              placeholder={isJapanese ? 'Contoh: おはようございます' : 'Contoh: Good morning'}
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              {isJapanese ? 'Cara Baca / Romaji (Opsional)' : 'Pelafalan / Cara Baca (Opsional)'}
            </label>
            <input
              value={form.reading}
              onChange={(e) => setForm({ ...form, reading: e.target.value })}
              placeholder={
                isJapanese ? 'Contoh: Ohayou gozaimasu' : 'Kosongkan jika tidak diperlukan'
              }
              className={inputCls}
            />
          </div>

          {isJapanese && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#fff8f7] border border-[#f0dce0] p-3">
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">
                  Bentuk Kanji (Opsional)
                </label>
                <input
                  value={form.kanjiForm}
                  onChange={(e) => setForm({ ...form, kanjiForm: e.target.value })}
                  placeholder="Contoh: 雨 / 食べる / 朝ご飯"
                  className={`${inputCls} font-jp-serif`}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">
                  Furigana di Atas Kanji (Opsional)
                </label>
                <input
                  value={form.furigana}
                  onChange={(e) => setForm({ ...form, furigana: e.target.value })}
                  placeholder="Contoh: 食[た]べる / 雨[あめ]"
                  className={`${inputCls} font-jp-serif`}
                />
              </div>
              {(form.kanjiForm.trim() || form.furigana.trim()) && (
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                    Pratinjau Furigana:
                  </span>
                  <FuriganaText
                    text={form.kanjiForm.trim() || form.expression.trim()}
                    furigana={form.furigana.trim() || form.expression.trim()}
                    className="font-jp-serif text-base font-bold text-[#251818]"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Jenis Materi
            </label>
            <select
              value={form.contentType}
              onChange={(e) =>
                setForm({
                  ...form,
                  contentType: e.target.value as
                    | 'auto'
                    | 'character'
                    | 'word'
                    | 'sentence',
                })
              }
              className={inputCls}
            >
              <option value="auto">Otomatis (materi lama)</option>
              <option value="character">Karakter / huruf</option>
              <option value="word">Kata</option>
              <option value="sentence">Kalimat</option>
            </select>
            <p className="mt-1 text-[10px] text-[#765e5e]">
              Mode audio pelan hanya tersedia untuk materi bertipe kalimat.
            </p>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Arti Indonesia *
            </label>
            <input
              required
              value={form.meaning}
              onChange={(e) => setForm({ ...form, meaning: e.target.value })}
              placeholder="Contoh: Selamat pagi"
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Catatan / Contoh Penggunaan (Opsional)
            </label>
            <textarea
              rows={2}
              value={form.exampleNote}
              onChange={(e) => setForm({ ...form, exampleNote: e.target.value })}
              placeholder={
                isJapanese
                  ? 'Contoh: あさ (asa = pagi)'
                  : 'Contoh: dipakai sebelum jam 12 siang'
              }
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">
                Teks Audio TTS (Opsional)
              </label>
              <input
                value={form.audioText}
                onChange={(e) => setForm({ ...form, audioText: e.target.value })}
                placeholder="Default ikut ungkapan"
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">
                URL Audio (Opsional)
              </label>
              <input
                value={form.audioUrl}
                onChange={(e) => setForm({ ...form, audioUrl: e.target.value })}
                placeholder="https://..."
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Urutan Tampil</label>
              <input
                type="number"
                min={1}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 1 })}
                className={inputCls}
              />
            </div>
          </div>

          {editingId && availableTopics.length > 1 && (
            <div className="rounded-2xl bg-[#fff8f8] p-3 space-y-1.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7d061d]">
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Pindahkan ke Pembahasan Lain (jika salah tempat)
              </label>
              <select
                value={form.topicId}
                onChange={(e) => setForm({ ...form, topicId: e.target.value })}
                className={inputCls}
              >
                {availableTopics.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.title}
                    {opt.sectionLabel ? ` (${opt.sectionLabel})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#251818] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            <span>Tampilkan di aplikasi</span>
          </label>

          <WordHintsEditor
            value={form.wordHints}
            onChange={(next) => setForm({ ...form, wordHints: next })}
            onAiKanjiSuggested={({ spacedSentence, kanjiSentence, furigana }) => {
              setForm((prev) => ({
                ...prev,
                expression: spacedSentence || prev.expression,
                kanjiForm: prev.kanjiForm.trim()
                  ? prev.kanjiForm
                  : kanjiSentence || prev.kanjiForm,
                furigana: prev.furigana.trim()
                  ? prev.furigana
                  : furigana || prev.furigana,
              }))
            }}
            sourceText={form.expression}
            kanjiSourceText={form.kanjiForm}
            meaningContext={form.meaning}
            languageCode={languageCode}
          />

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Materi'}
            </button>
          </div>
        </form>
      </AdminModal>

      {canEdit && (
        <SegmentAiEditorModal
          open={aiModalOpen}
          topicId={topicId}
          topicTitle={topicTitle || 'Segmen Pembahasan'}
          sectionTitle={sectionTitle}
          languageCode={languageCode}
          existingMaterials={materials}
          existingExerciseTypes={existingExerciseTypes}
          onClose={() => setAiModalOpen(false)}
          onApplied={() => {
            void loadMaterials(true)
          }}
          onNotify={onNotify}
        />
      )}
    </div>
  )
}
