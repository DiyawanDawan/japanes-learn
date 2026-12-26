'use client'

import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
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
  languageCode,
  availableTopics = [],
  onNotify,
  onChanged,
}: {
  topicId: string
  topicTitle?: string
  languageCode?: string
  availableTopics?: TopicOption[]
  onNotify: (msg: string, isError?: boolean) => void
  onChanged?: (count: number) => void
}) {
  const confirm = useAdminConfirm()
  const isJapanese = (languageCode || '').toLowerCase() === 'ja'

  const [loading, setLoading] = useState(true)
  const [materials, setMaterials] = useState<TopicMaterialRow[]>([])
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    topicId,
    expression: '',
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

  const openCreate = () => {
    const nextOrder = materials.reduce((m, it) => Math.max(m, it.sortOrder), 0) + 1
    setEditingId(null)
    setForm({
      topicId,
      expression: '',
      reading: '',
      meaning: '',
      exampleNote: '',
      audioUrl: '',
      audioText: '',
      sortOrder: nextOrder,
      isActive: true,
    })
    setModalOpen(true)
  }

  const openEdit = (row: TopicMaterialRow) => {
    setEditingId(row.id)
    setForm({
      topicId: row.topicId,
      expression: row.expression,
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
      onNotify(`Materi ${!row.isActive ? 'ditampilkan' : 'disembunyikan'}.`)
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
        <button type="button" onClick={openCreate} className={btnSoft}>
          <Plus className="w-3 h-3" />
          Tambah Materi
        </button>
      </div>

      {loading ? (
        <JapanLoading message="Memuat daftar materi..." />
      ) : materials.length === 0 ? (
        <div className="rounded-2xl bg-[#fff8f8] px-4 py-5 text-center space-y-2">
          <p className="text-xs font-semibold text-[#251818]">
            Pembahasan ini belum memiliki materi.
          </p>
          <p className="text-[11px] text-[#584141]">
            Tambahkan ungkapan, kosakata, atau kalimat contoh secara berurutan.
          </p>
          <button type="button" onClick={openCreate} className={btnSoft}>
            <Plus className="w-3 h-3" />
            Tambah Materi Pertama
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#faf3f4]/70 divide-y divide-[#efe2e4] overflow-hidden">
          {materials.map((row, idx) => (
            <div
              key={row.id}
              className={`px-3.5 py-2.5 flex items-start justify-between gap-2.5 transition ${
                row.isActive ? 'bg-white/90 hover:bg-white' : 'bg-[#f6eff0] opacity-70'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#fff0ef] text-[10px] font-bold text-[#7d061d] tabular-nums">
                  {idx + 1}
                </span>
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
                        Disembunyikan
                      </span>
                    )}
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

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveOrder(row, 'up')}
                  title="Naikkan urutan"
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === materials.length - 1}
                  onClick={() => moveOrder(row, 'down')}
                  title="Turunkan urutan"
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(row)}
                  title={row.isActive ? 'Sembunyikan' : 'Tampilkan'}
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
                  onClick={() => openEdit(row)}
                  title="Ubah / Pindahkan materi"
                  className="p-1 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteMaterial(row)}
                  title="Hapus materi"
                  className="p-1 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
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
    </div>
  )
}
