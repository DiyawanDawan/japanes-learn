'use client'

import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  ListChecks,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { tokenizeExpressionForWordBank } from '@/components/learning/exerciseBoards'
import {
  buildCustomExerciseToken,
  CUSTOM_BASE_MODE_OPTIONS,
  formatExerciseLabel,
  isCustomExerciseToken,
  parseExerciseToken,
  TREE_EXERCISE_OPTIONS,
} from '@/lib/exerciseTypes'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import AdminTopicMaterialsPanel, { type TopicOption } from './AdminTopicMaterialsPanel'
import JapanLoading from './JapanLoading'
import type { SectionTopicRow } from './types'

export { TREE_EXERCISE_OPTIONS }

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export interface SectionOption {
  id: string
  title: string
  unitLabel?: string
}

export default function AdminSectionTopicsPanel({
  sectionId,
  sectionTitle,
  themeColor = '#7d061d',
  languageCode,
  initialTopicId,
  availableSections = [],
  availableTopics = [],
  canEdit = true,
  onNotify,
  onChanged,
}: {
  sectionId: string
  sectionTitle?: string
  themeColor?: string
  languageCode?: string
  initialTopicId?: string
  availableSections?: SectionOption[]
  availableTopics?: TopicOption[]
  canEdit?: boolean
  onNotify: (msg: string, isError?: boolean) => void
  onChanged?: () => void
}) {
  const confirm = useAdminConfirm()

  const [loading, setLoading] = useState(true)
  const [topics, setTopics] = useState<SectionTopicRow[]>([])
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(initialTopicId ?? null)
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    sectionId,
    title: '',
    subtitle: '',
    exerciseTypes: ['word_bank', 'multiple_choice', 'match_pairs'] as string[],
    xpReward: 20,
    sortOrder: 1,
    isActive: true,
  })
  const [customModalOpen, setCustomModalOpen] = useState(false)
  const [customModalLabel, setCustomModalLabel] = useState('')
  const [customModalMode, setCustomModalMode] = useState('type_answer')
  const [customInlineTopicId, setCustomInlineTopicId] = useState<string | null>(null)
  const [customInlineLabel, setCustomInlineLabel] = useState('')
  const [customInlineMode, setCustomInlineMode] = useState('type_answer')

  const onNotifyRef = useRef(onNotify)
  const onChangedRef = useRef(onChanged)
  useEffect(() => {
    onNotifyRef.current = onNotify
  }, [onNotify])
  useEffect(() => {
    onChangedRef.current = onChanged
  }, [onChanged])

  const loadTopics = useCallback(
    async (notifyParent = false) => {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/admin/section-topics?sectionId=${encodeURIComponent(sectionId)}`,
        )
        const json = await res.json()
        if (res.ok && json.ok) {
          const list: SectionTopicRow[] = json.data ?? []
          setTopics(list)
          setExpandedTopicId((prev) =>
            prev && list.some((t) => t.id === prev)
              ? prev
              : initialTopicId && list.some((t) => t.id === initialTopicId)
                ? initialTopicId
                : (list[0]?.id ?? null),
          )
          if (notifyParent) onChangedRef.current?.()
        } else {
          onNotifyRef.current(json.message || 'Gagal memuat daftar pembahasan.', true)
        }
      } catch {
        onNotifyRef.current('Gagal terhubung ke server.', true)
      } finally {
        setLoading(false)
      }
    },
    [initialTopicId, sectionId],
  )

  useEffect(() => {
    loadTopics(false)
  }, [loadTopics])

  const openCreate = () => {
    const nextOrder = topics.reduce((m, t) => Math.max(m, t.sortOrder), 0) + 1
    setEditingId(null)
    setForm({
      sectionId,
      title: '',
      subtitle: '',
      exerciseTypes: ['word_bank', 'multiple_choice', 'match_pairs'],
      xpReward: 20,
      sortOrder: nextOrder,
      isActive: true,
    })
    setModalOpen(true)
  }

  const openEdit = (row: SectionTopicRow) => {
    setEditingId(row.id)
    setForm({
      sectionId: row.sectionId,
      title: row.title,
      subtitle: row.subtitle ?? '',
      exerciseTypes:
        row.exerciseTypes && row.exerciseTypes.length > 0
          ? row.exerciseTypes
          : ['word_bank', 'multiple_choice', 'match_pairs'],
      xpReward: row.xpReward,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
    })
    setModalOpen(true)
  }

  const toggleFormExercise = (key: string) => {
    setForm((prev) => {
      const has = prev.exerciseTypes.includes(key)
      if (has && prev.exerciseTypes.length === 1) {
        onNotify('Minimal harus memilih 1 jenis latihan.', true)
        return prev
      }
      return {
        ...prev,
        exerciseTypes: has
          ? prev.exerciseTypes.filter((k) => k !== key)
          : [...prev.exerciseTypes, key],
      }
    })
  }

  const quickToggleTopicExercise = async (row: SectionTopicRow, key: string) => {
    const current =
      row.exerciseTypes && row.exerciseTypes.length > 0
        ? row.exerciseTypes
        : ['audio_card', 'multiple_choice']
    const has = current.includes(key)
    if (has && current.length === 1) {
      onNotify('Minimal harus aktif 1 jenis latihan.', true)
      return
    }
    const next = has ? current.filter((k) => k !== key) : [...current, key]
    const res = await fetch('/api/admin/section-topics', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, exerciseTypes: next }),
    })
    if (res.ok) {
      setTopics((prev) => prev.map((t) => (t.id === row.id ? { ...t, exerciseTypes: next } : t)))
      onNotify('Jenis latihan pembahasan diperbarui.')
      onChangedRef.current?.()
    } else {
      onNotify('Gagal mengubah jenis latihan.', true)
    }
  }

  const quickAddCustomExercise = async (row: SectionTopicRow) => {
    const token = buildCustomExerciseToken(customInlineMode, customInlineLabel)
    if (!token) {
      onNotify('Nama jenis custom wajib diisi.', true)
      return
    }
    const current =
      row.exerciseTypes && row.exerciseTypes.length > 0
        ? row.exerciseTypes
        : ['word_bank', 'multiple_choice']
    if (current.some((k) => k.toLowerCase() === token.toLowerCase())) {
      onNotify('Jenis latihan custom ini sudah ada di pembahasan.', true)
      return
    }
    const next = [...current, token]
    const res = await fetch('/api/admin/section-topics', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, exerciseTypes: next }),
    })
    if (res.ok) {
      setTopics((prev) => prev.map((t) => (t.id === row.id ? { ...t, exerciseTypes: next } : t)))
      setCustomInlineLabel('')
      setCustomInlineTopicId(null)
      onNotify(`Jenis custom "${formatExerciseLabel(token)}" ditambahkan.`)
      onChangedRef.current?.()
    } else {
      onNotify('Gagal menambahkan jenis custom.', true)
    }
  }

  const addCustomToForm = () => {
    const token = buildCustomExerciseToken(customModalMode, customModalLabel)
    if (!token) {
      onNotify('Nama jenis custom wajib diisi.', true)
      return
    }
    if (form.exerciseTypes.some((k) => k.toLowerCase() === token.toLowerCase())) {
      onNotify('Jenis custom tersebut sudah ditambahkan.', true)
      return
    }
    setForm((prev) => ({ ...prev, exerciseTypes: [...prev.exerciseTypes, token] }))
    setCustomModalLabel('')
    setCustomModalOpen(false)
  }

  const saveTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) {
      onNotify('Judul pembahasan wajib diisi.', true)
      return
    }
    setSaving(true)
    try {
      const payload = editingId
        ? {
            id: editingId,
            sectionId: form.sectionId,
            title: form.title.trim(),
            subtitle: form.subtitle.trim() || null,
            exerciseTypes: form.exerciseTypes,
            xpReward: form.xpReward,
            sortOrder: form.sortOrder,
            isActive: form.isActive,
          }
        : {
            sectionId,
            title: form.title.trim(),
            subtitle: form.subtitle.trim() || null,
            exerciseTypes: form.exerciseTypes,
            xpReward: form.xpReward,
            sortOrder: form.sortOrder,
            isActive: form.isActive,
          }

      const res = await fetch('/api/admin/section-topics', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        const moved = editingId && form.sectionId !== sectionId
        onNotify(
          moved
            ? 'Pembahasan berhasil dipindahkan ke bagian lain.'
            : editingId
              ? 'Pembahasan diperbarui.'
              : 'Pembahasan baru ditambahkan.',
        )
        setModalOpen(false)
        if (!editingId && json.data?.id) {
          setExpandedTopicId(json.data.id)
        }
        await loadTopics(true)
      } else {
        onNotify(json.message || 'Gagal menyimpan pembahasan.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  const moveOrder = async (row: SectionTopicRow, direction: 'up' | 'down') => {
    const res = await fetch('/api/admin/section-topics', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, action: 'moveOrder', direction }),
    })
    if (res.ok) {
      await loadTopics(true)
    } else {
      onNotify('Gagal mengubah urutan pembahasan.', true)
    }
  }

  const toggleActive = async (row: SectionTopicRow) => {
    const res = await fetch('/api/admin/section-topics', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, isActive: !row.isActive }),
    })
    if (res.ok) {
      onNotify(`Pembahasan ${!row.isActive ? 'diaktifkan' : 'disembunyikan'}.`)
      await loadTopics(true)
    } else {
      onNotify('Gagal mengubah status pembahasan.', true)
    }
  }

  const deleteTopic = async (row: SectionTopicRow) => {
    const ok = await confirm({
      title: 'Hapus Pembahasan',
      message: `Hapus pembahasan "${row.title}" beserta seluruh materi di dalamnya?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/section-topics?id=${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify('Pembahasan dihapus.')
      await loadTopics(true)
    } else {
      onNotify(json.message || 'Gagal menghapus pembahasan.', true)
    }
  }

  return (
    <div className="space-y-3 pt-2 border-t border-[#f3e5e7]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ListChecks className="w-4 h-4 shrink-0" style={{ color: themeColor }} />
            <h4 className="text-sm font-bold text-[#251818] truncate">
              Pembahasan (Segmen Ring){sectionTitle ? ` • ${sectionTitle}` : ''}
            </h4>
            <span className="rounded-full bg-[#faf3f4] px-2.5 py-0.5 text-[11px] font-bold text-[#584141] tabular-nums">
              {topics.length} Segmen
            </span>
          </div>
          <p className="text-[11px] text-[#584141] mt-0.5">
            Setiap pembahasan membentuk 1 segmen pada cincin progres node ini.
          </p>
        </div>

        {canEdit && (
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="w-3.5 h-3.5" />
            Tambah Pembahasan
          </button>
        )}
      </div>

      {loading ? (
        <JapanLoading message="Memuat daftar pembahasan..." />
      ) : topics.length === 0 ? (
        <div className="rounded-2xl bg-[#fff8f8] px-5 py-6 text-center space-y-2.5">
          <p className="text-sm font-bold text-[#251818]">
            Bagian ini belum punya pembahasan (segmen ring).
          </p>
          <p className="text-xs text-[#584141]">
            {canEdit
              ? 'Tambahkan pembahasan pertama agar node ini memiliki sesi belajar dan latihan di aplikasi.'
              : 'Belum ada pembahasan yang ditambahkan oleh pemilik bahasa.'}
          </p>
          {canEdit && (
            <button type="button" onClick={openCreate} className={btnSoft}>
              <Plus className="w-3.5 h-3.5" />
              Tambah Pembahasan Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {topics.map((topic, idx) => {
            const expanded = expandedTopicId === topic.id
            const matCount = topic._count?.materials ?? topic.materials?.length ?? 0
            const exList = topic.exerciseTypes ?? []
            const activeModes = new Set(exList.map((tok) => parseExerciseToken(tok).baseMode))
            const activeMaterials = (topic.materials ?? []).filter((m) => m.isActive !== false)
            const allSingleCharMaterials =
              activeMaterials.length > 0 &&
              activeMaterials.every(
                (m) =>
                  m.contentType === 'character' ||
                  tokenizeExpressionForWordBank(m.expression).length < 2,
              )
            const skippedSingleCharLabels: string[] = []
            if (allSingleCharMaterials) {
              if (activeModes.has('word_bank')) skippedSingleCharLabels.push('Susun Kata/Kalimat')
              if (activeModes.has('fill_blank')) skippedSingleCharLabels.push('Lengkapi Kalimat')
            }

            return (
              <div
                key={topic.id}
                className={`rounded-2xl transition ${
                  expanded ? 'bg-[#faf3f4]/80' : 'bg-[#faf3f4]/50 hover:bg-[#faf3f4]/80'
                } ${!topic.isActive ? 'opacity-70' : ''}`}
              >
                <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedTopicId(expanded ? null : topic.id)}
                    className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="mt-0.5 text-[#7d061d] shrink-0">
                      {expanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white tabular-nums"
                          style={{ backgroundColor: themeColor }}
                        >
                          Segmen {idx + 1}
                        </span>
                        <p className="text-xs font-bold text-[#251818] truncate">
                          {topic.title}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            matCount > 0
                              ? 'bg-[#004441]/10 text-[#004441]'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {matCount > 0 ? `${matCount} Materi` : 'Kosong — perlu diisi'}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#584141] tabular-nums">
                          +{topic.xpReward} XP
                        </span>
                        {!topic.isActive && (
                          <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-700">
                            Disembunyikan
                          </span>
                        )}
                      </div>

                      {topic.subtitle && (
                        <p className="text-[11px] text-[#584141] truncate">{topic.subtitle}</p>
                      )}

                      {exList.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {exList.map((key) => (
                            <span
                              key={key}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                isCustomExerciseToken(key)
                                  ? 'bg-[#004441]/10 text-[#004441]'
                                  : 'bg-white/90 text-[#584141]'
                              }`}
                            >
                              {formatExerciseLabel(key)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {!canEdit && (
                      <span
                        title="Akses hanya lihat (Read Only)"
                        className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                      >
                        <Lock className="w-3 h-3" />
                        Lihat Saja
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedTopicId(expanded ? null : topic.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#7d061d] hover:bg-[#fff0ef] cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3" />
                      {expanded ? 'Tutup Materi' : canEdit ? `Isi Materi (${matCount})` : `Lihat Materi (${matCount})`}
                    </button>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveOrder(topic, 'up')}
                          title="Naikkan urutan"
                          className="p-1.5 rounded-full text-[#584141] hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === topics.length - 1}
                          onClick={() => moveOrder(topic, 'down')}
                          title="Turunkan urutan"
                          className="p-1.5 rounded-full text-[#584141] hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(topic)}
                          title={topic.isActive ? 'Sembunyikan' : 'Tampilkan'}
                          className="p-1.5 rounded-full text-[#584141] hover:bg-white cursor-pointer"
                        >
                          {topic.isActive ? (
                            <Eye className="w-3.5 h-3.5 text-[#004441]" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(topic)}
                          title="Edit pembahasan & jenis latihan"
                          className="p-1.5 rounded-full text-[#584141] hover:bg-white cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTopic(topic)}
                          title="Hapus pembahasan"
                          className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="px-4 pb-4 pt-1 space-y-3">
                    {/* Pilihan Cepat Jenis Latihan */}
                    {canEdit && (
                    <div className="rounded-2xl bg-white/90 px-3.5 py-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#251818]">
                          Jenis Latihan Aktif:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {TREE_EXERCISE_OPTIONS.map((opt) => {
                            const active = exList.includes(opt.key)
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => quickToggleTopicExercise(topic, opt.key)}
                                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                                  active
                                    ? 'bg-[#7d061d] text-white'
                                    : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            )
                          })}
                          {exList.filter(isCustomExerciseToken).map((tok) => {
                            const parsed = parseExerciseToken(tok)
                            return (
                              <button
                                key={tok}
                                type="button"
                                title={`Mode: ${formatExerciseLabel(parsed.baseMode)} (klik untuk hapus)`}
                                onClick={() => quickToggleTopicExercise(topic, tok)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#005e5a] cursor-pointer"
                              >
                                <span>{parsed.label}</span>
                                <X className="w-2.5 h-2.5 opacity-80" />
                              </button>
                            )
                          })}
                          <button
                            type="button"
                            onClick={() =>
                              setCustomInlineTopicId((prev) =>
                                prev === topic.id ? null : topic.id,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#004441]/30 bg-[#eef7f6] px-2.5 py-1 text-[10px] font-semibold text-[#004441] hover:bg-[#d8eeec] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            Custom
                          </button>
                        </div>
                      </div>

                      {customInlineTopicId === topic.id && (
                        <div className="rounded-xl bg-[#faf3f4] p-2.5 flex flex-wrap items-center gap-2">
                          <input
                            value={customInlineLabel}
                            onChange={(e) => setCustomInlineLabel(e.target.value)}
                            placeholder="Nama custom (mis. Dikte Romaji / Dialog)"
                            className="flex-1 min-w-[160px] rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]/60"
                          />
                          <select
                            value={customInlineMode}
                            onChange={(e) => setCustomInlineMode(e.target.value)}
                            className="rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]/60"
                          >
                            {CUSTOM_BASE_MODE_OPTIONS.map((m) => (
                              <option key={m.key} value={m.key}>
                                Mode: {m.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void quickAddCustomExercise(topic)}
                            className="rounded-lg bg-[#004441] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#005e5a] cursor-pointer"
                          >
                            + Tambah
                          </button>
                        </div>
                      )}

                      {skippedSingleCharLabels.length > 0 && (
                        <div className="flex items-start gap-2 rounded-xl bg-amber-50/90 border border-amber-200/80 px-3 py-2 text-[11px] text-amber-900">
                          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
                          <span>
                            Seluruh materi di segmen ini berupa 1 huruf. Mode{' '}
                            <strong>{skippedSingleCharLabels.join(' & ')}</strong>{' '}
                            otomatis dilewati di aplikasi dan tidak akan dialihkan ke Ketik Jawaban.
                          </span>
                        </div>
                      )}
                    </div>
                    )}

                    <div className="rounded-2xl bg-white p-3.5">
                      <AdminTopicMaterialsPanel
                        topicId={topic.id}
                        topicTitle={topic.title}
                        sectionTitle={sectionTitle}
                        existingExerciseTypes={exList}
                        languageCode={languageCode}
                        availableTopics={availableTopics}
                        canEdit={canEdit}
                        onNotify={onNotify}
                        onChanged={() => loadTopics(true)}
                      />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingId ? 'Edit Pembahasan' : 'Tambah Pembahasan Baru'}
        subtitle={sectionTitle ? `Bagian: ${sectionTitle}` : undefined}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={saveTopic} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Judul Pembahasan (Segmen Ring) *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: 1.1 Sapaan Waktu"
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Subjudul Singkat (Opsional)
            </label>
            <input
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="Contoh: Sapaan pagi, siang, malam"
              className={inputCls}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-[#584141]">
                Jenis Latihan di Pembahasan Ini
              </label>
              <button
                type="button"
                onClick={() => setCustomModalOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-[#004441]/30 bg-[#eef7f6] px-2.5 py-0.5 text-[10px] font-semibold text-[#004441] hover:bg-[#d8eeec] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Jenis Custom
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TREE_EXERCISE_OPTIONS.map((opt) => {
                const active = form.exerciseTypes.includes(opt.key)
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleFormExercise(opt.key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
              {form.exerciseTypes.filter(isCustomExerciseToken).map((tok) => {
                const parsed = parseExerciseToken(tok)
                return (
                  <button
                    key={tok}
                    type="button"
                    title={`Mode: ${formatExerciseLabel(parsed.baseMode)} (klik untuk hapus)`}
                    onClick={() => toggleFormExercise(tok)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-3 py-1 text-xs font-semibold text-white hover:bg-[#005e5a] cursor-pointer"
                  >
                    <span>{parsed.label}</span>
                    <X className="w-3 h-3 opacity-80" />
                  </button>
                )
              })}
            </div>

            {customModalOpen && (
              <div className="rounded-xl bg-[#faf3f4] p-2.5 space-y-2">
                <p className="text-[11px] font-semibold text-[#004441]">
                  Tambah Jenis Latihan / Pembahasan Custom
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={customModalLabel}
                    onChange={(e) => setCustomModalLabel(e.target.value)}
                    placeholder="Nama jenis custom (mis. Dikte Cepat)"
                    className="flex-1 min-w-[160px] rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]/60"
                  />
                  <select
                    value={customModalMode}
                    onChange={(e) => setCustomModalMode(e.target.value)}
                    className="rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]/60"
                  >
                    {CUSTOM_BASE_MODE_OPTIONS.map((m) => (
                      <option key={m.key} value={m.key}>
                        Mode: {m.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addCustomToForm}
                    className="rounded-lg bg-[#004441] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005e5a] cursor-pointer"
                  >
                    + Tambah
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Hadiah XP</label>
              <input
                type="number"
                min={0}
                max={500}
                value={form.xpReward}
                onChange={(e) => setForm({ ...form, xpReward: Number(e.target.value) || 0 })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Urutan Segmen</label>
              <input
                type="number"
                min={1}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 1 })}
                className={inputCls}
              />
            </div>
          </div>

          {editingId && availableSections.length > 1 && (
            <div className="rounded-2xl bg-[#fff8f8] p-3 space-y-1.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7d061d]">
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Pindahkan ke Bagian Lain
              </label>
              <select
                value={form.sectionId}
                onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
                className={inputCls}
              >
                {availableSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.title}
                    {sec.unitLabel ? ` (${sec.unitLabel})` : ''}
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
            <span>Aktif di aplikasi</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Pembahasan'}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  )
}
