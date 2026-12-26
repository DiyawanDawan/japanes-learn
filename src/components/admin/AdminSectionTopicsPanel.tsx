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
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import AdminTopicMaterialsPanel, { type TopicOption } from './AdminTopicMaterialsPanel'
import JapanLoading from './JapanLoading'
import type { SectionTopicRow } from './types'

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export const TREE_EXERCISE_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'audio_card', label: 'Kartu Audio' },
  { key: 'multiple_choice', label: 'Pilihan Ganda' },
  { key: 'word_bank', label: 'Susun Kata/Kalimat' },
  { key: 'listening', label: 'Listening' },
  { key: 'review_quiz', label: 'Kuis Campuran' },
]

const EXERCISE_LABEL_MAP = new Map<string, string>(
  TREE_EXERCISE_OPTIONS.map((o) => [o.key, o.label] as const),
)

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
  availableSections = [],
  availableTopics = [],
  onNotify,
  onChanged,
}: {
  sectionId: string
  sectionTitle?: string
  themeColor?: string
  languageCode?: string
  availableSections?: SectionOption[]
  availableTopics?: TopicOption[]
  onNotify: (msg: string, isError?: boolean) => void
  onChanged?: () => void
}) {
  const confirm = useAdminConfirm()

  const [loading, setLoading] = useState(true)
  const [topics, setTopics] = useState<SectionTopicRow[]>([])
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    sectionId,
    title: '',
    subtitle: '',
    exerciseTypes: ['audio_card', 'multiple_choice'] as string[],
    xpReward: 20,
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
            prev && list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? null),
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
    [sectionId],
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
      exerciseTypes: ['audio_card', 'multiple_choice'],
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
          : ['audio_card', 'multiple_choice'],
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
      onNotify('Jenis latihan pembahasan diperbarui.')
      await loadTopics(true)
    } else {
      onNotify('Gagal mengubah jenis latihan.', true)
    }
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

        <button type="button" onClick={openCreate} className={btnPrimary}>
          <Plus className="w-3.5 h-3.5" />
          Tambah Pembahasan
        </button>
      </div>

      {loading ? (
        <JapanLoading message="Memuat daftar pembahasan..." />
      ) : topics.length === 0 ? (
        <div className="rounded-2xl bg-[#fff8f8] px-5 py-6 text-center space-y-2.5">
          <p className="text-sm font-bold text-[#251818]">
            Bagian ini belum punya pembahasan (segmen ring).
          </p>
          <p className="text-xs text-[#584141]">
            Tambahkan pembahasan pertama agar node ini memiliki sesi belajar dan latihan di aplikasi.
          </p>
          <button type="button" onClick={openCreate} className={btnSoft}>
            <Plus className="w-3.5 h-3.5" />
            Tambah Pembahasan Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {topics.map((topic, idx) => {
            const expanded = expandedTopicId === topic.id
            const matCount = topic._count?.materials ?? topic.materials?.length ?? 0
            const exList = topic.exerciseTypes ?? []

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
                              className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-medium text-[#584141]"
                            >
                              {EXERCISE_LABEL_MAP.get(key) ?? key}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedTopicId(expanded ? null : topic.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#7d061d] hover:bg-[#fff0ef] cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3" />
                      {expanded ? 'Tutup Materi' : `Isi Materi (${matCount})`}
                    </button>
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
                  </div>
                </div>

                {expanded && (
                  <div className="px-4 pb-4 pt-1 space-y-3">
                    {/* Pilihan Cepat Jenis Latihan */}
                    <div className="rounded-2xl bg-white/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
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
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white p-3.5">
                      <AdminTopicMaterialsPanel
                        topicId={topic.id}
                        topicTitle={topic.title}
                        languageCode={languageCode}
                        availableTopics={availableTopics}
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

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-[#584141]">
              Jenis Latihan di Pembahasan Ini
            </label>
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
            </div>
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
