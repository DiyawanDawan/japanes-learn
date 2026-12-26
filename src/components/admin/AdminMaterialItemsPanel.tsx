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
import type { MaterialItemRow } from './types'

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export interface MaterialOption {
  id: string
  title: string
  unitLabel?: string
}

const EXERCISE_TYPE_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'learn', label: 'Kenali Kartu' },
  { key: 'meaning', label: 'Pilihan Ganda' },
  { key: 'match', label: 'Pasangkan Kata' },
  { key: 'arrange', label: 'Susun Kalimat' },
  { key: 'listen', label: 'Dengar & Lengkapi' },
  { key: 'fill_blank', label: 'Lengkapi Kalimat' },
  { key: 'type_answer', label: 'Ketik Jawaban' },
]

const DEFAULT_MATERIAL_EXERCISES = [
  'learn',
  'meaning',
  'match',
  'arrange',
  'listen',
  'fill_blank',
  'type_answer',
]

const EMPTY_STRING_LIST: string[] = []
const EMPTY_MATERIAL_OPTIONS: MaterialOption[] = []

export default function AdminMaterialItemsPanel({
  materialId,
  materialTitle,
  languageCode,
  initialContentTypes = EMPTY_STRING_LIST,
  availableMaterials = EMPTY_MATERIAL_OPTIONS,
  onNotify,
  onChanged,
}: {
  materialId: string
  materialTitle?: string
  languageCode?: string
  initialContentTypes?: string[]
  availableMaterials?: MaterialOption[]
  onNotify: (msg: string, isError?: boolean) => void
  onChanged?: (count: number) => void
}) {
  const confirm = useAdminConfirm()
  const isJapanese = (languageCode || '').toLowerCase() === 'ja'

  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<MaterialItemRow[]>([])
  const [saving, setSaving] = useState(false)
  const contentTypesKey = initialContentTypes.join('|')
  const [exerciseTypes, setExerciseTypes] = useState<string[]>(() => {
    const valid = initialContentTypes.filter((k) =>
      EXERCISE_TYPE_OPTIONS.some((opt) => opt.key === k),
    )
    return valid.length > 0 ? valid : DEFAULT_MATERIAL_EXERCISES
  })
  const [savingExercises, setSavingExercises] = useState(false)

  useEffect(() => {
    const raw = contentTypesKey ? contentTypesKey.split('|') : EMPTY_STRING_LIST
    const valid = raw.filter((k) =>
      EXERCISE_TYPE_OPTIONS.some((opt) => opt.key === k),
    )
    setExerciseTypes(valid.length > 0 ? valid : DEFAULT_MATERIAL_EXERCISES)
  }, [materialId, contentTypesKey])

  const toggleExerciseType = (key: string) => {
    setExerciseTypes((prev) => {
      const has = prev.includes(key)
      if (has && prev.length === 1) {
        onNotify('Minimal harus memilih 1 tipe latihan.', true)
        return prev
      }
      return has ? prev.filter((k) => k !== key) : [...prev, key]
    })
  }

  const saveExerciseTypes = async () => {
    setSavingExercises(true)
    try {
      const res = await fetch('/api/admin/unit-items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: materialId,
          contentTypes: exerciseTypes,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify('Tipe latihan berhasil disimpan.')
        onChangedRef.current?.(items.length)
      } else {
        onNotify(json.message || 'Gagal menyimpan tipe latihan.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingExercises(false)
    }
  }

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    materialId,
    title: '',
    reading: '',
    meaning: '',
    exampleNote: '',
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

  const loadItems = useCallback(async (notifyParent = false) => {
    setLoading(true)
    try {
      const res = await fetch(
        `/api/admin/material-items?materialId=${encodeURIComponent(materialId)}`,
      )
      const json = await res.json()
      if (res.ok && json.ok) {
        const list: MaterialItemRow[] = json.data ?? []
        setItems(list)
        if (notifyParent) onChangedRef.current?.(list.length)
      } else {
        onNotifyRef.current(json.message || 'Gagal memuat daftar pembahasan.', true)
      }
    } catch {
      onNotifyRef.current('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [materialId])

  useEffect(() => {
    loadItems(false)
  }, [loadItems])

  const openCreate = () => {
    const nextOrder = items.reduce((m, it) => Math.max(m, it.sortOrder), 0) + 1
    setEditingId(null)
    setForm({
      materialId,
      title: '',
      reading: '',
      meaning: '',
      exampleNote: '',
      audioText: '',
      sortOrder: nextOrder,
      isActive: true,
    })
    setModalOpen(true)
  }

  const openEdit = (row: MaterialItemRow) => {
    setEditingId(row.id)
    setForm({
      materialId: row.materialId,
      title: row.title,
      reading: row.reading ?? '',
      meaning: row.meaning,
      exampleNote: row.exampleNote ?? '',
      audioText: row.audioText ?? '',
      sortOrder: row.sortOrder,
      isActive: row.isActive,
    })
    setModalOpen(true)
  }

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim() || !form.meaning.trim()) {
      onNotify('Ungkapan/judul dan arti wajib diisi.', true)
      return
    }
    setSaving(true)
    try {
      const payload = editingId
        ? {
            id: editingId,
            materialId: form.materialId,
            title: form.title.trim(),
            reading: form.reading.trim() || null,
            meaning: form.meaning.trim(),
            exampleNote: form.exampleNote.trim() || null,
            audioText: form.audioText.trim() || null,
            sortOrder: form.sortOrder,
            isActive: form.isActive,
          }
        : {
            materialId,
            title: form.title.trim(),
            reading: form.reading.trim() || null,
            meaning: form.meaning.trim(),
            exampleNote: form.exampleNote.trim() || null,
            audioText: form.audioText.trim() || null,
            sortOrder: form.sortOrder,
            isActive: form.isActive,
          }
      const res = await fetch('/api/admin/material-items', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        const moved = editingId && form.materialId !== materialId
        onNotify(
          moved
            ? 'Pembahasan berhasil dipindahkan ke materi utama lain.'
            : editingId
              ? 'Pembahasan berhasil diperbarui.'
              : 'Pembahasan baru ditambahkan.',
        )
        setModalOpen(false)
        await loadItems(true)
      } else {
        onNotify(json.message || 'Gagal menyimpan pembahasan.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  const moveOrder = async (row: MaterialItemRow, direction: 'up' | 'down') => {
    const res = await fetch('/api/admin/material-items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, action: 'moveOrder', direction }),
    })
    if (res.ok) {
      await loadItems(true)
    } else {
      onNotify('Gagal mengubah urutan pembahasan.', true)
    }
  }

  const toggleActive = async (row: MaterialItemRow) => {
    const res = await fetch('/api/admin/material-items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, isActive: !row.isActive }),
    })
    if (res.ok) {
      onNotify(`Pembahasan ${!row.isActive ? 'ditampilkan' : 'disembunyikan'}.`)
      await loadItems(true)
    } else {
      onNotify('Gagal mengubah status pembahasan.', true)
    }
  }

  const deleteItem = async (row: MaterialItemRow) => {
    const ok = await confirm({
      title: 'Hapus Pembahasan',
      message: `Hapus pembahasan "${row.title}"? Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/material-items?id=${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify('Pembahasan dihapus.')
      await loadItems(true)
    } else {
      onNotify(json.message || 'Gagal menghapus pembahasan.', true)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#7d061d] shrink-0" />
            <h4 className="text-sm font-bold text-[#251818] truncate">
              Daftar Pembahasan{materialTitle ? ` • ${materialTitle}` : ''}
            </h4>
            <span className="rounded-full bg-[#faf3f4] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d] tabular-nums">
              {items.length}
            </span>
          </div>
          <p className="text-[11px] text-[#584141] mt-0.5">
            Setiap baris tampil berurutan di aplikasi saat pengguna membuka materi ini.
          </p>
        </div>

        <button type="button" onClick={openCreate} className={btnPrimary}>
          <Plus className="w-3.5 h-3.5" />
          Tambah Pembahasan
        </button>
      </div>

      {/* Tipe Latihan Duolingo untuk Materi Ini */}
      <div className="rounded-2xl bg-[#faf3f4]/75 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#251818]">Tipe Latihan di Materi Ini</p>
            <p className="text-[11px] text-[#584141]">
              Pilih jenis soal yang akan muncul di setiap pelajaran (1 Pembahasan = 1 segmen cincin).
            </p>
          </div>
          <button
            type="button"
            disabled={savingExercises}
            onClick={saveExerciseTypes}
            className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-3 h-3" />
            {savingExercises ? 'Menyimpan...' : 'Simpan Tipe Latihan'}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EXERCISE_TYPE_OPTIONS.map((opt) => {
            const active = exerciseTypes.includes(opt.key)
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => toggleExerciseType(opt.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#7d061d] text-white'
                    : 'bg-white text-[#584141] hover:bg-[#fff0ef]'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {loading ? (
        <JapanLoading message="Memuat daftar pembahasan..." />
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-[#fff8f8] px-5 py-8 text-center space-y-3">
          <div className="mx-auto w-10 h-10 rounded-full bg-[#fff0ef] flex items-center justify-center text-[#7d061d]">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#251818]">Belum ada pembahasan di materi ini.</p>
            <p className="text-xs text-[#584141]">
              Tambahkan satu per satu — data lama tidak akan tertimpa.
            </p>
          </div>
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="w-3.5 h-3.5" />
            Tambah Pembahasan Pertama
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#faf3f4]/60 divide-y divide-[#efe2e4] overflow-hidden">
          {items.map((row, idx) => (
            <div
              key={row.id}
              className={`px-4 py-3 flex items-start justify-between gap-3 transition ${
                row.isActive ? 'bg-white/80 hover:bg-white' : 'bg-[#f6eff0] opacity-70'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#fff0ef] text-[11px] font-bold text-[#7d061d] tabular-nums">
                  {idx + 1}
                </span>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#251818] break-words">{row.title}</p>
                    {row.reading && (
                      <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-[11px] font-medium text-[#7d061d]">
                        {row.reading}
                      </span>
                    )}
                    {!row.isActive && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        Disembunyikan
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#251818]/85">{row.meaning}</p>
                  {row.exampleNote && (
                    <p className="text-[11px] text-[#584141]">{row.exampleNote}</p>
                  )}
                  {row.audioText && row.audioText !== row.title && (
                    <p className="inline-flex items-center gap-1 text-[10px] text-[#004441] font-medium">
                      <Volume2 className="w-3 h-3" />
                      Audio: {row.audioText}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveOrder(row, 'up')}
                  title="Naikkan urutan"
                  className="p-1.5 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveOrder(row, 'down')}
                  title="Turunkan urutan"
                  className="p-1.5 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(row)}
                  title={row.isActive ? 'Sembunyikan' : 'Tampilkan'}
                  className="p-1.5 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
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
                  title="Ubah / Pindahkan pembahasan"
                  className="p-1.5 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem(row)}
                  title="Hapus pembahasan"
                  className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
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
        title={editingId ? 'Ubah Pembahasan' : 'Tambah Pembahasan Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={saveItem} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              {isJapanese ? 'Ungkapan / Huruf Utama *' : 'Ungkapan / Frasa / Topik *'}
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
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
                isJapanese
                  ? 'Contoh: Ohayou gozaimasu'
                  : 'Kosongkan jika tidak perlu'
              }
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Arti / Penjelasan *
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
              Contoh / Catatan Penggunaan (Opsional)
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">
                Teks Audio TTS (Opsional)
              </label>
              <input
                value={form.audioText}
                onChange={(e) => setForm({ ...form, audioText: e.target.value })}
                placeholder="Default mengikuti ungkapan utama"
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

          {editingId && availableMaterials.length > 1 && (
            <div className="rounded-2xl bg-[#fff8f8] p-3 space-y-1.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7d061d]">
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Pindahkan ke Materi Utama Lain (jika salah tempat)
              </label>
              <select
                value={form.materialId}
                onChange={(e) => setForm({ ...form, materialId: e.target.value })}
                className={inputCls}
              >
                {availableMaterials.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.title}
                    {opt.unitLabel ? ` (${opt.unitLabel})` : ''}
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
              {saving ? 'Menyimpan...' : 'Simpan Pembahasan'}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  )
}
