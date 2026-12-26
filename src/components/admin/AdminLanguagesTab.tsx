'use client'

import { ArrowDown, ArrowUp, CheckCircle2, Eye, EyeOff, Globe, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import type { LanguageRow } from './types'

const inputCls =
  'w-full rounded-xl border border-[#e7cdd2] bg-white px-3.5 py-2.5 text-sm text-[#2b171b] outline-none focus:border-[#9e2431] focus:ring-2 focus:ring-[#9e2431]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#9e2431] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#821c27] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnOutline =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#2b171b] transition hover:bg-[#fff0ef] cursor-pointer whitespace-nowrap'

const PRESET_LANGUAGES = [
  { code: 'en', name: 'Bahasa Inggris', nativeName: 'English', flagEmoji: '🇺🇸', ttsLocale: 'en-US' },
  { code: 'ko', name: 'Bahasa Korea', nativeName: '한국어', flagEmoji: '🇰🇷', ttsLocale: 'ko-KR' },
  { code: 'zh', name: 'Bahasa Mandarin', nativeName: '中文', flagEmoji: '🇨🇳', ttsLocale: 'zh-CN' },
  { code: 'ar', name: 'Bahasa Arab', nativeName: 'العربية', flagEmoji: '🇸🇦', ttsLocale: 'ar-SA' },
  { code: 'de', name: 'Bahasa Jerman', nativeName: 'Deutsch', flagEmoji: '🇩🇪', ttsLocale: 'de-DE' },
]

export default function AdminLanguagesTab({
  onNotify,
  onLanguagesChanged,
  onSelectLanguage,
}: {
  onNotify: (msg: string, isError?: boolean) => void
  onLanguagesChanged?: () => void
  onSelectLanguage?: (code: string) => void
}) {
  const [rows, setRows] = useState<LanguageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LanguageRow | null>(null)
  const [form, setForm] = useState({
    code: '',
    name: '',
    nativeName: '',
    flagEmoji: '🌐',
    iconUrl: '',
    ttsLocale: 'en-US',
    sortOrder: 1,
    isActive: true,
    description: '',
    enableWritingCanvas: true,
    enableGojuon: true,
    enableKotoBlade: true,
    enableQuests: true,
    enableStreakFreeze: true,
    enableEnergySystem: false,
    enableSlowAudio: true,
    enableWordShare: true,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/languages')
      const json = await res.json()
      if (!json.ok) throw new Error(json.message || 'Gagal memuat daftar bahasa.')
      setRows(json.data ?? [])
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : 'Gagal memuat daftar bahasa.', true)
    } finally {
      setLoading(false)
    }
  }, [onNotify])

  useEffect(() => {
    load()
  }, [load])

  function openCreate() {
    setEditing(null)
    setForm({
      code: '',
      name: '',
      nativeName: '',
      flagEmoji: '🌐',
      iconUrl: '',
      ttsLocale: 'en-US',
      sortOrder: rows.length + 1,
      isActive: true,
      description: '',
      enableWritingCanvas: false,
      enableGojuon: false,
      enableKotoBlade: true,
      enableQuests: true,
      enableStreakFreeze: true,
      enableEnergySystem: false,
      enableSlowAudio: true,
      enableWordShare: true,
    })
    setModalOpen(true)
  }

  function openEdit(lang: LanguageRow) {
    setEditing(lang)
    setForm({
      code: lang.code,
      name: lang.name,
      nativeName: lang.nativeName,
      flagEmoji: lang.flagEmoji || '🌐',
      iconUrl: lang.iconUrl || '',
      ttsLocale: lang.ttsLocale || 'en-US',
      sortOrder: lang.sortOrder,
      isActive: lang.isActive,
      description: lang.description || '',
      enableWritingCanvas: lang.uiConfig?.enableWritingCanvas ?? lang.code === 'ja',
      enableGojuon: lang.uiConfig?.enableGojuon ?? lang.code === 'ja',
      enableKotoBlade: lang.uiConfig?.enableKotoBlade ?? true,
      enableQuests: lang.uiConfig?.enableQuests ?? true,
      enableStreakFreeze: lang.uiConfig?.enableStreakFreeze ?? true,
      enableEnergySystem: lang.uiConfig?.enableEnergySystem ?? false,
      enableSlowAudio: lang.uiConfig?.enableSlowAudio ?? true,
      enableWordShare: lang.uiConfig?.enableWordShare ?? true,
    })
    setModalOpen(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) {
      const normalizedCode = form.code.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
      if (!normalizedCode) {
        onNotify('Kode bahasa wajib diisi (huruf/angka, misal: en, ko).', true)
        return
      }
      if (rows.some((r) => r.code.toLowerCase() === normalizedCode)) {
        onNotify(`Kode bahasa "${normalizedCode}" sudah terdaftar. Gunakan kode lain.`, true)
        return
      }
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/languages', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editing
            ? {
                id: editing.id,
                name: form.name,
                nativeName: form.nativeName,
                flagEmoji: form.flagEmoji,
                iconUrl: form.iconUrl || null,
                ttsLocale: form.ttsLocale,
                sortOrder: form.sortOrder,
                isActive: form.isActive,
                description: form.description || null,
                uiConfig: {
                  enableWritingCanvas: form.enableWritingCanvas,
                  enableGojuon: form.enableGojuon,
                  enableKotoBlade: form.enableKotoBlade,
                  enableQuests: form.enableQuests,
                  enableStreakFreeze: form.enableStreakFreeze,
                  enableEnergySystem: form.enableEnergySystem,
                  enableSlowAudio: form.enableSlowAudio,
                  enableWordShare: form.enableWordShare,
                },
              }
            : {
                ...form,
                description: form.description || null,
                uiConfig: {
                  enableWritingCanvas: form.enableWritingCanvas,
                  enableGojuon: form.enableGojuon,
                  enableKotoBlade: form.enableKotoBlade,
                  enableQuests: form.enableQuests,
                  enableStreakFreeze: form.enableStreakFreeze,
                  enableEnergySystem: form.enableEnergySystem,
                  enableSlowAudio: form.enableSlowAudio,
                  enableWordShare: form.enableWordShare,
                },
              },
        ),
      })
      const json = await res.json()
      if (!json.ok) throw new Error(json.message || 'Gagal menyimpan bahasa.')
      onNotify(editing ? 'Bahasa berhasil diperbarui.' : 'Bahasa baru berhasil ditambahkan.')
      setModalOpen(false)
      await load()
      onLanguagesChanged?.()
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : 'Gagal menyimpan bahasa.', true)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(lang: LanguageRow) {
    try {
      const res = await fetch('/api/admin/languages', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lang.id, isActive: !lang.isActive }),
      })
      const json = await res.json()
      if (!json.ok) throw new Error(json.message || 'Gagal mengubah status bahasa.')
      onNotify(`${lang.name} ${!lang.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`)
      await load()
      onLanguagesChanged?.()
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : 'Gagal mengubah status bahasa.', true)
    }
  }

  async function moveOrder(lang: LanguageRow, dir: -1 | 1) {
    const idx = rows.findIndex((r) => r.id === lang.id)
    const targetIdx = idx + dir
    if (idx < 0 || targetIdx < 0 || targetIdx >= rows.length) return
    const sibling = rows[targetIdx]
    try {
      await Promise.all([
        fetch('/api/admin/languages', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: lang.id, sortOrder: sibling.sortOrder }),
        }),
        fetch('/api/admin/languages', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: sibling.id, sortOrder: lang.sortOrder }),
        }),
      ])
      await load()
      onLanguagesChanged?.()
    } catch {
      onNotify('Gagal mengubah urutan bahasa.', true)
    }
  }

  async function handleDelete(lang: LanguageRow) {
    if (!confirm(`Hapus bahasa "${lang.name}"? Semua materi dan stage di bahasa ini akan ikut terhapus.`)) {
      return
    }
    try {
      const res = await fetch(`/api/admin/languages?id=${encodeURIComponent(lang.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!json.ok) throw new Error(json.message || 'Gagal menghapus bahasa.')
      onNotify(`Bahasa ${lang.name} dihapus.`)
      await load()
      onLanguagesChanged?.()
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : 'Gagal menghapus bahasa.', true)
    }
  }

  if (loading) {
    return <JapanLoading message="Memuat daftar bahasa..." />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#f0dce0] bg-[#fffafb] p-5 shadow-sm">
        <div>
          <h2 className="text-base font-extrabold text-[#2b171b] flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#9e2431]" />
            Kelola Bahasa Pembelajaran
          </h2>
          <p className="mt-1 text-xs text-[#6f4e56]">
            Tambahkan bahasa baru (misal Bahasa Inggris, Korea, Mandarin), aktifkan/nonaktifkan, atau atur urutan tampil di aplikasi.
          </p>
        </div>
        <button type="button" onClick={openCreate} className={btnPrimary}>
          <Plus className="h-4 w-4" /> Tambah Bahasa
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#dfbfbe] bg-[#fffafb] p-10 text-center space-y-3">
          <p className="text-sm font-bold text-[#2b171b]">Belum ada bahasa pembelajaran.</p>
          <p className="text-xs text-[#6f4e56]">
            Tambahkan bahasa pertama agar kurikulum dan arena game dapat dikelola per bahasa.
          </p>
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="h-4 w-4" /> Tambah Bahasa Pertama
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.map((lang, idx) => (
          <div
            key={lang.id}
            className={`rounded-3xl border p-5 shadow-sm transition ${
              lang.isActive
                ? 'border-[#f0dce0] bg-[#fffafb]'
                : 'border-dashed border-[#dfbfbe] bg-[#fdf4f5]/60 opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#f9eaed]">
                  {lang.iconUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={lang.iconUrl}
                      alt={lang.name}
                      className="h-7 w-7 rounded object-cover"
                    />
                  ) : (
                    <LanguageFlagIcon
                      code={lang.code}
                      className="w-8 h-5.5 rounded-[3px] shadow-xs"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-[#2b171b] truncate">{lang.name}</h3>
                    <span className="rounded-full bg-[#f9eaed] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9e2431]">
                      {lang.code}
                    </span>
                    {lang.code === 'ja' && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        Default
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        lang.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {lang.isActive ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Aktif
                        </>
                      ) : (
                        'Nonaktif'
                      )}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6f4e56]">
                    {lang.nativeName} • TTS: <code className="text-[11px]">{lang.ttsLocale}</code> • Urutan #{lang.sortOrder}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  title="Naikkan urutan"
                  disabled={idx === 0}
                  onClick={() => moveOrder(lang, -1)}
                  className="rounded-lg p-1.5 text-[#6f4e56] hover:bg-[#f9eaed] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Turunkan urutan"
                  disabled={idx === rows.length - 1}
                  onClick={() => moveOrder(lang, 1)}
                  className="rounded-lg p-1.5 text-[#6f4e56] hover:bg-[#f9eaed] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {lang._count && (
              <div className="mt-4 grid grid-cols-5 gap-2 rounded-2xl bg-[#fdf4f5] p-3 text-center">
                {[
                  { label: 'Unit', val: lang._count.units },
                  { label: 'Huruf', val: lang._count.chars },
                  { label: 'Kosakata', val: lang._count.words },
                  { label: 'Kalimat', val: lang._count.sentences },
                  { label: 'Stage', val: lang._count.stages },
                ].map((stat) => (
                  <div key={stat.label}>
                    <p className="text-[10px] font-bold uppercase text-[#6f4e56]">{stat.label}</p>
                    <p className="text-sm font-extrabold text-[#2b171b] tabular-nums">{stat.val}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => openEdit(lang)} className={btnOutline}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(lang)}
                  className={btnOutline}
                >
                  {lang.isActive ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Nonaktifkan
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Aktifkan
                    </>
                  )}
                </button>
                {lang.code !== 'ja' && (
                  <button
                    type="button"
                    onClick={() => handleDelete(lang)}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                )}
              </div>

              {onSelectLanguage && (
                <button
                  type="button"
                  onClick={() => onSelectLanguage(lang.code)}
                  className="text-xs font-bold text-[#9e2431] hover:underline cursor-pointer"
                >
                  Kelola Materi →
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      )}

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Bahasa: ${editing.name}` : 'Tambah Bahasa Baru'}
        subtitle="Atur identitas bahasa, emoji bendera, dan locale suara (TTS)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6f4e56]">
                Template Cepat:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_LANGUAGES.map((preset) => (
                  <button
                    key={preset.code}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        ...preset,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-[#fff0ef] px-3 py-1 text-xs font-semibold text-[#2b171b] hover:bg-[#ffe9e8] cursor-pointer"
                  >
                    <LanguageFlagIcon code={preset.code} className="w-4 h-3 rounded-[2px] shrink-0" />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#6f4e56]">Kode Bahasa (ISO)</label>
              <input
                required
                disabled={Boolean(editing)}
                placeholder="misal: en, ko, zh"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toLowerCase() }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#6f4e56]">Kode Bendera / Fallback</label>
              <div className="flex items-center gap-2">
                <LanguageFlagIcon code={form.code} className="w-7 h-5 rounded-[3px] shrink-0" />
                <input
                  required
                  placeholder="en / ja"
                  value={form.flagEmoji}
                  onChange={(e) => setForm((f) => ({ ...f, flagEmoji: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#6f4e56]">Nama Bahasa (Indonesia)</label>
              <input
                required
                placeholder="misal: Bahasa Inggris"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#6f4e56]">Nama Asli (Native Name)</label>
              <input
                required
                placeholder="misal: English"
                value={form.nativeName}
                onChange={(e) => setForm((f) => ({ ...f, nativeName: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#6f4e56]">TTS Locale (Suara)</label>
              <input
                required
                placeholder="en-US / ja-JP"
                value={form.ttsLocale}
                onChange={(e) => setForm((f) => ({ ...f, ttsLocale: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#6f4e56]">Urutan Tampil</label>
              <input
                type="number"
                min={1}
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 1 }))}
                className={inputCls}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#2b171b] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="h-4 w-4 accent-[#9e2431]"
            />
            Aktifkan bahasa ini agar tampil di aplikasi mobile
          </label>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#6f4e56]">
              Deskripsi Singkat (opsional, tampil di Tentang Aplikasi)
            </label>
            <input
              placeholder="Pelajari kosakata, frasa, dan percakapan sehari-hari..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="rounded-2xl border border-[#f0dce0] bg-[#fdf4f5] p-3.5 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6f4e56]">
              Kontrol Fitur UI di Aplikasi Mobile
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-semibold text-[#2b171b]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableWritingCanvas}
                  onChange={(e) => setForm((f) => ({ ...f, enableWritingCanvas: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Kanvas Menulis
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableGojuon}
                  onChange={(e) => setForm((f) => ({ ...f, enableGojuon: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Tabel Gojūon
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableKotoBlade}
                  onChange={(e) => setForm((f) => ({ ...f, enableKotoBlade: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                KotoBlade RPG
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableQuests}
                  onChange={(e) => setForm((f) => ({ ...f, enableQuests: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Misi &amp; Hadiah
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableStreakFreeze}
                  onChange={(e) => setForm((f) => ({ ...f, enableStreakFreeze: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Pembeku Runtunan
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableSlowAudio}
                  onChange={(e) => setForm((f) => ({ ...f, enableSlowAudio: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Audio Lambat
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableWordShare}
                  onChange={(e) => setForm((f) => ({ ...f, enableWordShare: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Bagikan Kartu
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enableEnergySystem}
                  onChange={(e) => setForm((f) => ({ ...f, enableEnergySystem: e.target.checked }))}
                  className="h-4 w-4 accent-[#9e2431]"
                />
                Sistem Energi (Opsional)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnOutline}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Bahasa'}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  )
}
