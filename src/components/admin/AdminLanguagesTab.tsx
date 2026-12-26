'use client'

import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Eye, EyeOff, Globe, Lock, MessageSquarePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { CommentQuickModal } from './AdminCommentsPanel'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import type { LanguageRow } from './types'

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnOutline =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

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
  const adminConfirm = useAdminConfirm()
  const [rows, setRows] = useState<LanguageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LanguageRow | null>(null)
  const [commentTarget, setCommentTarget] = useState<LanguageRow | null>(null)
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
    const ok = await adminConfirm({
      title: 'Hapus Bahasa',
      message: `Hapus bahasa "${lang.name}"? Semua materi dan stage di bahasa ini akan ikut terhapus.`,
      confirmLabel: 'Ya, Hapus Bahasa',
      tone: 'danger',
    })
    if (!ok) {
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
      {rows.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#fff0ef] text-[#7d061d]">
            <Globe className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold text-[#251818]">Belum ada bahasa pembelajaran.</p>
          <p className="text-xs text-[#584141]">
            Tambahkan bahasa pertama agar kurikulum dan arena game dapat dikelola per bahasa.
          </p>
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="h-4 w-4" /> Tambah Bahasa Pertama
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#f3e5e7] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="w-4 h-4 text-[#7d061d]" />
              <h2 className="text-sm font-bold text-[#251818]">
                Daftar Bahasa Pembelajaran
              </h2>
              <span className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d] tabular-nums">
                {rows.length} Bahasa
              </span>
            </div>
            <button type="button" onClick={openCreate} className={btnPrimary}>
              <Plus className="w-3.5 h-3.5" />
              Tambah Bahasa
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#faf3f4] text-[#584141] text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 w-24">Urut</th>
                  <th className="px-4 py-3">Bahasa</th>
                  <th className="px-4 py-3">TTS Locale</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Huruf</th>
                  <th className="px-4 py-3">Kosakata</th>
                  <th className="px-4 py-3">Kalimat</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3e5e7]">
                {rows.map((lang, idx) => (
                  <tr
                    key={lang.id}
                    className={`transition hover:bg-[#fff8f8] ${!lang.isActive ? 'opacity-70' : ''}`}
                  >
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-1">
                        <span className="inline-flex h-6 min-w-7 px-1.5 items-center justify-center rounded-full bg-[#fff0ef] text-[11px] font-bold text-[#7d061d] tabular-nums">
                          #{lang.sortOrder}
                        </span>
                        {rows.length > 1 && Boolean(lang.permissions?.canEditLanguage) && (
                          <div className="flex items-center ml-0.5">
                            <button
                              type="button"
                              title="Naikkan urutan"
                              disabled={idx === 0}
                              onClick={() => moveOrder(lang, -1)}
                              className="p-0.5 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Turunkan urutan"
                              disabled={idx === rows.length - 1}
                              onClick={() => moveOrder(lang, 1)}
                              className="p-0.5 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#faf3f4]">
                          {lang.iconUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={lang.iconUrl}
                              alt={lang.name}
                              className="h-6 w-6 rounded object-cover"
                            />
                          ) : (
                            <LanguageFlagIcon
                              code={lang.code}
                              className="w-6 h-4 rounded-[2px] shadow-xs"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-[#251818]">
                              {lang.name}
                            </span>
                            <span className="rounded-full bg-[#fff0ef] px-2 py-0.5 text-[10px] font-bold uppercase text-[#7d061d]">
                              {lang.code}
                            </span>
                            {lang.code === 'ja' && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                Default
                              </span>
                            )}
                            {lang.permissions && (
                              <span
                                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  lang.permissions.relation === 'owner' ||
                                  lang.permissions.relation === 'super_admin'
                                    ? 'bg-[#004441]/10 text-[#004441]'
                                    : lang.permissions.relation === 'collaborator_full' ||
                                        lang.permissions.relation === 'collaborator_scoped'
                                      ? 'bg-sky-50 text-sky-800'
                                      : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {lang.permissions.relation === 'readonly_teacher' && (
                                  <Lock className="w-2.5 h-2.5 shrink-0" />
                                )}
                                {lang.permissions.relation === 'super_admin'
                                  ? 'Super Admin'
                                  : lang.permissions.relation === 'owner'
                                    ? 'Milik Anda'
                                    : lang.permissions.relation === 'collaborator_full'
                                      ? 'Kolaborator Penuh'
                                      : lang.permissions.relation === 'collaborator_scoped'
                                        ? 'Kolaborator Terbatas'
                                        : 'Lihat Saja'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#584141] mt-0.5">
                            {lang.nativeName}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <code className="rounded-md bg-[#faf3f4] px-2 py-0.5 text-[11px] font-medium text-[#251818]">
                        {lang.ttsLocale}
                      </code>
                    </td>

                    <td className="px-4 py-3.5 align-middle font-bold text-[#251818] tabular-nums">
                      {lang._count?.units ?? 0}
                    </td>
                    <td className="px-4 py-3.5 align-middle font-bold text-[#251818] tabular-nums">
                      {lang._count?.chars ?? 0}
                    </td>
                    <td className="px-4 py-3.5 align-middle font-bold text-[#251818] tabular-nums">
                      {lang._count?.words ?? 0}
                    </td>
                    <td className="px-4 py-3.5 align-middle font-bold text-[#251818] tabular-nums">
                      {lang._count?.sentences ?? 0}
                    </td>
                    <td className="px-4 py-3.5 align-middle font-bold text-[#251818] tabular-nums">
                      {lang._count?.stages ?? 0}
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          lang.isActive
                            ? 'bg-[#004441]/10 text-[#004441]'
                            : 'bg-gray-200 text-gray-700'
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
                    </td>

                    <td className="px-4 py-3.5 align-middle text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {(!lang.permissions || lang.permissions.canEditLanguage) && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleActive(lang)}
                              title={lang.isActive ? 'Nonaktifkan bahasa' : 'Aktifkan bahasa'}
                              aria-label={lang.isActive ? 'Nonaktifkan bahasa' : 'Aktifkan bahasa'}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] transition cursor-pointer"
                            >
                              {lang.isActive ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(lang)}
                              title="Edit bahasa"
                              aria-label="Edit bahasa"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] transition cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {lang.code !== 'ja' &&
                          (!lang.permissions || lang.permissions.canDeleteLanguage) && (
                            <button
                              type="button"
                              onClick={() => handleDelete(lang)}
                              title="Hapus bahasa"
                              aria-label="Hapus bahasa"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-700 hover:bg-red-100 transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => setCommentTarget(lang)}
                          title="Beri komentar atau saran"
                          aria-label="Beri komentar atau saran"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] transition cursor-pointer"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                        </button>
                        {onSelectLanguage && (
                          <button
                            type="button"
                            onClick={() => onSelectLanguage(lang.code)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9e2431] transition whitespace-nowrap cursor-pointer"
                          >
                            {lang.permissions && !lang.permissions.canEditLanguage
                              ? 'Lihat Kurikulum'
                              : 'Kelola Materi'}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

      <CommentQuickModal
        open={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        languageId={commentTarget?.id}
        langCode={commentTarget?.code}
        targetType="language"
        targetId={commentTarget?.id ?? ''}
        targetLabel={commentTarget?.name ?? ''}
        onNotify={onNotify}
      />
    </div>
  )
}
