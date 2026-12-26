'use client'

import { ArrowLeft, Lock, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { RequestAccessModal } from '@/components/admin/AdminCollaboratorsTab'
import { useAdminConfirm } from '@/components/admin/AdminConfirmDialog'
import AdminModal from '@/components/admin/AdminModal'
import JapanLoading from '@/components/admin/JapanLoading'
import AdminShell from '@/components/admin/AdminShell'
import { SCRIPT_META, type JapaneseScript } from '@/lib/japaneseScript'
import type {
  LanguagePermissions,
  LearningSectionRow,
  LearningUnitItemRow,
  LearningUnitRow,
} from '@/components/admin/types'

const inputCls =
  'w-full rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b] outline-none focus:border-[#9e2431] focus:ring-2 focus:ring-[#9e2431]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9e2431] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#821c27] disabled:opacity-50 cursor-pointer'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f9eaed] px-3 py-1.5 text-xs font-semibold text-[#6f4e56] hover:bg-[#f0d3d9] cursor-pointer'

export default function AdminUnitDetailPage() {
  const confirm = useAdminConfirm()
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const unitId = params?.id ?? ''

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null)

  const [unit, setUnit] = useState<LearningUnitRow | null>(null)
  const [languageInfo, setLanguageInfo] = useState<{
    id: string
    code: string
    name: string
    flagEmoji?: string
  } | null>(null)
  const [permissions, setPermissions] = useState<LanguagePermissions | null>(null)
  const [requestModalOpen, setRequestModalOpen] = useState(false)
  const [sections, setSections] = useState<LearningSectionRow[]>([])
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableScripts, setAvailableScripts] = useState<JapaneseScript[]>([])
  const [availableWordCategories, setAvailableWordCategories] = useState<string[]>([])
  const [availableSentenceLevels, setAvailableSentenceLevels] = useState<number[]>([])

  const [unitForm, setUnitForm] = useState({
    sectionId: '',
    unitNumber: 1,
    jpTag: '',
    title: '',
    subtitle: '',
    guidebookText: '',
    accentColor: '#9e2431',
    kind: 'learn' as 'learn' | 'game',
    sequentialLock: true,
    isActive: true,
    order: 1,
  })

  const [itemSearch, setItemSearch] = useState('')
  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [itemForm, setItemForm] = useState({
    sectionKey: '',
    stepNumber: 1,
    title: '',
    subtitle: '',
    materialNotes: '',
    contentType: 'chars' as 'chars' | 'words' | 'sentences',
    scripts: [] as string[],
    groups: [] as string[],
    wordCategories: [] as string[],
    sentenceLevels: [] as number[],
    iconKey: 'book',
    minUnlockedLevel: 1,
    totalParts: 4,
    partLabels: 'Kenali, Latih, Ulang, Ujian',
    isActive: true,
    order: 1,
  })

  const notify = (msg: string, isError = false) => {
    setToast({ msg, isError })
    window.setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(async () => {
    if (!unitId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/units/${encodeURIComponent(unitId)}`)
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message || 'Gagal memuat detail unit.')
        return
      }
      const u = json.data as LearningUnitRow
      setUnit(u)
      setLanguageInfo(json.language ?? null)
      setPermissions(json.permissions ?? null)
      setSections(json.sections ?? [])
      setAvailableGroups(json.availableGroups ?? [])
      setAvailableScripts(json.availableScripts ?? [])
      setAvailableWordCategories(json.availableWordCategories ?? [])
      setAvailableSentenceLevels(json.availableSentenceLevels ?? [])
      setUnitForm({
        sectionId: u.sectionId ?? '',
        unitNumber: u.unitNumber,
        jpTag: u.jpTag,
        title: u.title,
        subtitle: u.subtitle,
        guidebookText: u.guidebookText ?? '',
        accentColor: u.accentColor,
        kind: u.kind === 'game' ? 'game' : 'learn',
        sequentialLock: u.sequentialLock ?? u.kind !== 'game',
        isActive: u.isActive,
        order: u.order,
      })
    } catch {
      setError('Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }, [unitId])

  useEffect(() => {
    load()
  }, [load])

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/admin/units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: unitId, ...unitForm }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        notify('Perubahan unit berhasil disimpan.')
        load()
      } else {
        notify(json.message || 'Gagal menyimpan unit.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  const openEditItem = (item: LearningUnitItemRow) => {
    setEditingItemId(item.id)
    setItemForm({
      sectionKey: item.sectionKey,
      stepNumber: item.stepNumber,
      title: item.title,
      subtitle: item.subtitle,
      materialNotes: item.materialNotes ?? '',
      contentType:
        item.contentType === 'words' || item.contentType === 'sentences'
          ? item.contentType
          : 'chars',
      scripts: [...(item.scripts ?? [])],
      groups: [...(item.groups ?? [])],
      wordCategories: [...(item.wordCategories ?? [])],
      sentenceLevels: [...(item.sentenceLevels ?? [])],
      iconKey: item.iconKey,
      minUnlockedLevel: item.minUnlockedLevel,
      totalParts: item.totalParts || 4,
      partLabels: (item.partLabels ?? []).join(', '),
      isActive: item.isActive,
      order: item.order,
    })
    setItemModalOpen(true)
  }

  const openNewItem = () => {
    const nextOrder = (unit?.items.length ?? 0) + 1
    setEditingItemId(null)
    setItemForm({
      sectionKey: '',
      stepNumber: nextOrder,
      title: '',
      subtitle: '',
      materialNotes: '',
      contentType: 'chars',
      scripts: [],
      groups: [],
      wordCategories: [],
      sentenceLevels: [],
      iconKey: 'book',
      minUnlockedLevel: 1,
      totalParts: 4,
      partLabels: 'Kenali, Latih, Ulang, Ujian',
      isActive: true,
      order: nextOrder,
    })
    setItemModalOpen(true)
  }

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/unit-items', {
      method: editingItemId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        editingItemId
          ? { id: editingItemId, unitId, ...itemForm }
          : { unitId, ...itemForm },
      ),
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      notify(editingItemId ? 'Materi diperbarui.' : 'Materi ditambahkan.')
      setItemModalOpen(false)
      load()
    } else {
      notify(json.message || 'Gagal menyimpan materi.', true)
    }
  }

  const deleteItem = async (item: LearningUnitItemRow) => {
    const ok = await confirm({
      title: 'Hapus Materi',
      message: `Hapus materi "${item.title}"?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/unit-items?id=${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      notify('Materi dihapus.')
      load()
    } else {
      notify(json.message || 'Gagal menghapus materi.', true)
    }
  }

  const canEdit = Boolean(permissions?.canEditLanguage)

  const filteredItems = (unit?.items ?? []).filter((item) => {
    const term = itemSearch.trim().toLowerCase()
    if (!term) return true
    return (
      item.title.toLowerCase().includes(term) ||
      item.sectionKey.toLowerCase().includes(term) ||
      item.subtitle.toLowerCase().includes(term)
    )
  })

  return (
    <AdminShell
      activeTab={unitForm.kind === 'game' ? 'games' : 'units'}
      title={unit?.title ?? 'Detail Unit'}
      subtitle={`Pengaturan lengkap unit & daftar ${unitForm.kind === 'game' ? 'stage game' : 'materi'} di dalamnya.`}
      headerActions={
        <>
          <Link href={`/admin?tab=${unitForm.kind === 'game' ? 'games' : 'units'}`} className={btnSoft}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Daftar {unitForm.kind === 'game' ? 'Game' : 'Unit'}
          </Link>
          <button type="button" onClick={load} className={btnSoft}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {toast && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
              toast.isError
                ? 'bg-red-50 text-red-800 border border-red-200'
                : 'bg-[#005e5a]/10 text-[#005e5a] border border-[#005e5a]/25'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#f0dce0] bg-white p-4">
            <JapanLoading message="Memuat detail unit..." />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 space-y-3 text-sm text-red-800">
            <p className="font-bold">{error}</p>
            <button type="button" onClick={() => router.push('/admin')} className={btnSoft}>
              Kembali ke Dashboard
            </button>
          </div>
        ) : (
          <>
            {!canEdit && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin untuk mengubah{' '}
                    {unitForm.kind === 'game' ? 'Arena Game' : 'Unit'} ini.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(true)}
                  className="rounded-full bg-amber-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  Minta Akses
                </button>
              </div>
            )}

            <form
              onSubmit={saveUnit}
              className="rounded-3xl border border-[#f0dce0] bg-white p-6 space-y-4"
            >
              <fieldset disabled={!canEdit} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#2b171b]">Informasi Unit</h2>
                {!canEdit && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0">
                    <Lock className="w-3 h-3" />
                    Lihat Saja
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">No. Unit</label>
                  <input
                    type="number"
                    min={1}
                    value={unitForm.unitNumber}
                    onChange={(e) => setUnitForm({ ...unitForm, unitNumber: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={unitForm.order}
                    onChange={(e) => setUnitForm({ ...unitForm, order: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Kategori Halaman</label>
                  <select
                    value={unitForm.kind}
                    onChange={(e) => {
                      const next = e.target.value === 'game' ? 'game' : 'learn'
                      setUnitForm({ ...unitForm, kind: next, sequentialLock: next === 'learn' })
                    }}
                    className={inputCls}
                  >
                    <option value="learn">Belajar (Kurikulum)</option>
                    <option value="game">Game (Arena)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Warna Aksen</label>
                  <input
                    type="color"
                    value={unitForm.accentColor}
                    onChange={(e) => setUnitForm({ ...unitForm, accentColor: e.target.value })}
                    className="h-[38px] w-full rounded-xl border border-[#e7cdd2] bg-white p-1"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Judul Unit</label>
                  <input
                    required
                    value={unitForm.title}
                    onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Tag JP</label>
                  <input
                    value={unitForm.jpTag}
                    onChange={(e) => setUnitForm({ ...unitForm, jpTag: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Bagian Induk</label>
                  <select
                    value={unitForm.sectionId}
                    onChange={(e) => setUnitForm({ ...unitForm, sectionId: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">(Tanpa Bagian)</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        Bagian {s.sectionNumber}: {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Deskripsi</label>
                  <input
                    value={unitForm.subtitle}
                    onChange={(e) => setUnitForm({ ...unitForm, subtitle: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Buku Panduan Unit</label>
                  <textarea
                    rows={2}
                    value={unitForm.guidebookText}
                    onChange={(e) => setUnitForm({ ...unitForm, guidebookText: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs font-semibold text-[#2b171b]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unitForm.sequentialLock}
                      onChange={(e) =>
                        setUnitForm({ ...unitForm, sequentialLock: e.target.checked })
                      }
                    />
                    Kunci Bertahap
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unitForm.isActive}
                      onChange={(e) => setUnitForm({ ...unitForm, isActive: e.target.checked })}
                    />
                    Aktif di Aplikasi
                  </label>
                </div>
                {canEdit && (
                  <button type="submit" disabled={saving} className={btnPrimary}>
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Menyimpan...' : 'Simpan Unit'}
                  </button>
                )}
              </div>
              </fieldset>
            </form>

            <section className="rounded-3xl border border-[#f0dce0] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-[#2b171b]">
                  Daftar {unitForm.kind === 'game' ? 'Stage' : 'Materi'} di Unit Ini ({unit?.items.length ?? 0})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Cari materi / key..."
                    className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#9e2431]"
                  />
                  {canEdit && (
                    <button type="button" onClick={openNewItem} className={btnPrimary}>
                      <Plus className="w-3.5 h-3.5" />
                      Tambah {unitForm.kind === 'game' ? 'Stage' : 'Materi'}
                    </button>
                  )}
                </div>
              </div>
              {filteredItems.length === 0 ? (
                <p className="rounded-xl bg-[#fdf4f5] p-4 text-xs text-[#6f4e56]">
                  Tidak ada materi yang cocok.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#f0dce0] bg-[#fdf8f9] px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#2b171b]">
                          #{item.stepNumber} {item.title}{' '}
                          <span className="ml-1 rounded-full bg-[#f4e4e7] px-2 py-0.5 text-[10px] font-mono text-[#6f4e56]">
                            {item.sectionKey}
                          </span>
                          {(item.scripts ?? []).map((sc) => {
                            const meta = SCRIPT_META[sc as JapaneseScript]
                            if (!meta) return null
                            return (
                              <span
                                key={sc}
                                className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeCls}`}
                              >
                                {meta.label}
                              </span>
                            )
                          })}
                        </p>
                        <p className="text-xs text-[#6f4e56] truncate">{item.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!canEdit && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0">
                            <Lock className="w-3 h-3" />
                            Lihat Saja
                          </span>
                        )}
                        <Link
                          href={`/admin/items/${encodeURIComponent(item.id)}`}
                          className={btnSoft}
                        >
                          {canEdit ? 'Detail & Edit' : 'Lihat Detail'}
                        </Link>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => deleteItem(item)}
                            className="rounded-xl bg-red-50 p-2 text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <AdminModal
        open={itemModalOpen}
        title={editingItemId ? `Edit Materi: ${itemForm.title}` : 'Tambah Materi Baru'}
        onClose={() => setItemModalOpen(false)}
      >
        <form onSubmit={saveItem} className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="text-[11px] font-semibold text-[#6f4e56]">Judul Materi</label>
              <input
                required
                value={itemForm.title}
                onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#6f4e56]">Mode / Key</label>
              <input
                required
                value={itemForm.sectionKey}
                onChange={(e) => setItemForm({ ...itemForm, sectionKey: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#6f4e56]">Jenis Konten</label>
              <select
                value={itemForm.contentType}
                onChange={(e) =>
                  setItemForm({
                    ...itemForm,
                    contentType: e.target.value as 'chars' | 'words' | 'sentences',
                  })
                }
                className={inputCls}
              >
                <option value="chars">Huruf (Kana)</option>
                <option value="words">Kosakata (Kata)</option>
                <option value="sentences">Susun Kalimat</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Subjudul</label>
            <input
              value={itemForm.subtitle}
              onChange={(e) => setItemForm({ ...itemForm, subtitle: e.target.value })}
              className={inputCls}
            />
          </div>
          {availableScripts.length > 1 && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[#6f4e56]">
                Aksara (kosongkan = semua aksara)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableScripts.map((sc) => {
                  const active = itemForm.scripts.includes(sc)
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() =>
                        setItemForm((p) => ({
                          ...p,
                          scripts: p.scripts.includes(sc)
                            ? p.scripts.filter((x) => x !== sc)
                            : [...p.scripts, sc],
                        }))
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                        active ? 'bg-[#251818] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                      }`}
                    >
                      {SCRIPT_META[sc].label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {itemForm.contentType === 'chars' && (
            <div className="flex flex-wrap gap-1.5">
              {availableGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() =>
                    setItemForm((p) => ({
                      ...p,
                      groups: p.groups.includes(g)
                        ? p.groups.filter((x) => x !== g)
                        : [...p.groups, g],
                    }))
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    itemForm.groups.includes(g)
                      ? 'bg-[#9e2431] text-white'
                      : 'bg-[#f9eaed] text-[#6f4e56]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
          {itemForm.contentType === 'words' && (
            <div className="flex flex-wrap gap-1.5">
              {availableWordCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() =>
                    setItemForm((p) => ({
                      ...p,
                      wordCategories: p.wordCategories.includes(c)
                        ? p.wordCategories.filter((x) => x !== c)
                        : [...p.wordCategories, c],
                    }))
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    itemForm.wordCategories.includes(c)
                      ? 'bg-[#005e5a] text-white'
                      : 'bg-[#f9eaed] text-[#6f4e56]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          {itemForm.contentType === 'sentences' && (
            <div className="flex flex-wrap gap-1.5">
              {availableSentenceLevels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() =>
                    setItemForm((p) => ({
                      ...p,
                      sentenceLevels: p.sentenceLevels.includes(lvl)
                        ? p.sentenceLevels.filter((x) => x !== lvl)
                        : [...p.sentenceLevels, lvl],
                    }))
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    itemForm.sentenceLevels.includes(lvl)
                      ? 'bg-[#6d28d9] text-white'
                      : 'bg-[#f9eaed] text-[#6f4e56]'
                  }`}
                >
                  Level {lvl}
                </button>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setItemModalOpen(false)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              {editingItemId ? 'Simpan Materi' : 'Tambah Materi'}
            </button>
          </div>
        </form>
      </AdminModal>

      <RequestAccessModal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        languageId={languageInfo?.id}
        langCode={languageInfo?.code}
        languageName={languageInfo?.name}
        defaultScope="full_language"
        onNotify={notify}
        onSubmitted={() => void load()}
      />
    </AdminShell>
  )
}
