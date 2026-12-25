'use client'

import { Edit3, Plus, RefreshCw, Snowflake, Sparkles, Trash2, Trophy } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import type { LanguageRow } from './types'

interface QuestRow {
  id: string
  code: string
  languageId: string | null
  period: 'daily' | 'monthly'
  metricType: string
  title: string
  subtitle: string | null
  targetValue: number
  rewardXp: number
  rewardFreeze: number
  chestTier: 'common' | 'rare' | 'jumbo'
  iconKey: string
  isActive: boolean
  sortOrder: number
  language?: { id: string; code: string; name: string; flagEmoji: string } | null
}

const METRIC_LABELS: Record<string, string> = {
  streak_start: 'Mulai Runtunan Hari Ini',
  sessions: 'Jumlah Sesi Belajar',
  minutes: 'Total Menit Belajar',
  xp: 'Total XP Terkumpul',
  speaking: 'Latihan Bicara / Ucapkan',
  perfect_round: 'Ronde Sempurna (100%)',
}

const CHEST_LABELS: Record<string, string> = {
  common: 'Peti Biasa',
  rare: 'Peti Langka',
  jumbo: 'Peti Jumbo',
}

const inputCls =
  'w-full rounded-xl border border-[#dfbfbe]/80 bg-[#fff0ef]/60 px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white focus:ring-2 focus:ring-[#7d061d]/10'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnOutline =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-3.5 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] disabled:opacity-50 cursor-pointer whitespace-nowrap'

export default function AdminQuestsTab({
  languages,
  onNotify,
}: {
  languages: LanguageRow[]
  onNotify: (msg: string, isError?: boolean) => void
}) {
  const confirm = useAdminConfirm()
  const [rows, setRows] = useState<QuestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [langFilter, setLangFilter] = useState('all')
  const [periodFilter, setPeriodFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<QuestRow | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [form, setForm] = useState({
    languageId: 'global',
    period: 'daily' as 'daily' | 'monthly',
    metricType: 'sessions',
    title: '',
    subtitle: '',
    targetValue: 2,
    rewardXp: 25,
    rewardFreeze: 0,
    chestTier: 'common' as 'common' | 'rare' | 'jumbo',
    sortOrder: 1,
    isActive: true,
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (langFilter !== 'all') params.set('lang', langFilter)
      if (periodFilter !== 'all') params.set('period', periodFilter)
      const res = await fetch(`/api/admin/quests?${params.toString()}`)
      const json = await res.json()
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Gagal memuat daftar misi.')
      }
      setRows(json.data ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }, [langFilter, periodFilter])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setForm({
      languageId: langFilter !== 'all' ? langFilter : 'global',
      period: periodFilter === 'monthly' ? 'monthly' : 'daily',
      metricType: 'sessions',
      title: '',
      subtitle: '',
      targetValue: 2,
      rewardXp: 25,
      rewardFreeze: 0,
      chestTier: 'common',
      sortOrder: rows.length + 1,
      isActive: true,
    })
    setModalOpen(true)
  }

  const openEdit = (q: QuestRow) => {
    setEditing(q)
    setForm({
      languageId: q.languageId ?? 'global',
      period: q.period,
      metricType: q.metricType,
      title: q.title,
      subtitle: q.subtitle ?? '',
      targetValue: q.targetValue,
      rewardXp: q.rewardXp,
      rewardFreeze: q.rewardFreeze,
      chestTier: q.chestTier,
      sortOrder: q.sortOrder,
      isActive: q.isActive,
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) {
      onNotify('Judul misi wajib diisi.', true)
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/quests', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Gagal menyimpan misi.')
      }
      onNotify(editing ? 'Misi berhasil diperbarui.' : 'Misi baru berhasil ditambahkan.')
      setModalOpen(false)
      await load()
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan misi.', true)
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (q: QuestRow) => {
    setBusyId(q.id)
    try {
      const res = await fetch('/api/admin/quests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: q.id, isActive: !q.isActive }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal mengubah status misi.')
      onNotify(q.isActive ? 'Misi dinonaktifkan.' : 'Misi diaktifkan.')
      await load()
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengubah status.', true)
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (q: QuestRow) => {
    const ok = await confirm({
      title: 'Hapus Misi?',
      message: `Misi "${q.title}" beserta catatan progres pemainnya akan dihapus permanen.`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(q.id)
    try {
      const res = await fetch(`/api/admin/quests?id=${encodeURIComponent(q.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.ok) throw new Error(json.message || 'Gagal menghapus misi.')
      onNotify('Misi berhasil dihapus.')
      await load()
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus misi.', true)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="rounded-full border border-[#dfbfbe] bg-white px-3.5 py-2 text-xs font-semibold text-[#251818]"
          >
            <option value="all">Semua Cakupan Bahasa</option>
            <option value="global">Global (Semua Bahasa)</option>
            {languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.flagEmoji} {l.name}
              </option>
            ))}
          </select>
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="rounded-full border border-[#dfbfbe] bg-white px-3.5 py-2 text-xs font-semibold text-[#251818]"
          >
            <option value="all">Semua Periode</option>
            <option value="daily">Misi Harian</option>
            <option value="monthly">Misi Bulanan</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={load} disabled={loading} className={btnOutline}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Tambah Misi
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white border border-[#dfbfbe]/50 p-10 flex justify-center">
          <JapanLoading message="Memuat daftar misi..." />
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-red-50 border border-red-200 p-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-red-800">{error}</p>
          <button type="button" onClick={load} className={btnOutline}>
            Coba Lagi
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#dfbfbe]/50 p-10 text-center space-y-3">
          <Trophy className="w-10 h-10 mx-auto text-[#9e2431]/50" />
          <p className="text-sm font-semibold text-[#251818]">Belum ada misi untuk filter ini.</p>
          <p className="text-xs text-[#584141]">
            Buat misi harian atau bulanan untuk mendorong kebiasaan belajar di semua bahasa.
          </p>
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Buat Misi Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((q) => (
            <div
              key={q.id}
              className={`rounded-3xl bg-white border p-5 space-y-3 transition ${
                q.isActive ? 'border-[#dfbfbe]/60' : 'border-[#dfbfbe]/30 opacity-65'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d]">
                      {q.period === 'monthly' ? 'Bulanan' : 'Harian'}
                    </span>
                    <span className="rounded-full bg-[#f0f7f6] px-2.5 py-0.5 text-[11px] font-bold text-[#005e5a]">
                      {q.language ? `${q.language.flagEmoji} ${q.language.name}` : 'Global (Semua Bahasa)'}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      {CHEST_LABELS[q.chestTier] ?? 'Peti Hadiah'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#251818]">{q.title}</h3>
                  {q.subtitle && <p className="text-xs text-[#584141]">{q.subtitle}</p>}
                </div>

                <button
                  type="button"
                  disabled={busyId === q.id}
                  onClick={() => handleToggle(q)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    q.isActive
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-neutral-100 text-neutral-600'
                  }`}
                >
                  {q.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#584141]">
                <span>
                  Target: <strong className="text-[#251818]">{q.targetValue}</strong> (
                  {METRIC_LABELS[q.metricType] ?? q.metricType})
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Sparkles className="w-3.5 h-3.5" /> +{q.rewardXp} XP
                </span>
                {q.rewardFreeze > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#005e5a]">
                    <Snowflake className="w-3.5 h-3.5" /> +{q.rewardFreeze} Pembeku Runtunan
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#f3e4e4]">
                <button
                  type="button"
                  disabled={busyId === q.id}
                  onClick={() => openEdit(q)}
                  className={btnOutline}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Ubah
                </button>
                <button
                  type="button"
                  disabled={busyId === q.id}
                  onClick={() => handleDelete(q)}
                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editing ? 'Ubah Misi' : 'Tambah Misi Baru'}
        subtitle="Atur target, cakupan bahasa, jenis peti hadiah, dan bonus XP."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#251818]">Judul Misi</label>
            <input
              required
              placeholder="Contoh: Selesaikan 3 latihan hari ini"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#251818]">Keterangan Singkat (Opsional)</label>
            <input
              placeholder="Contoh: Latih bahasa apa saja pilihanmu."
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Cakupan Bahasa</label>
              <select
                value={form.languageId}
                onChange={(e) => setForm({ ...form, languageId: e.target.value })}
                className={inputCls}
              >
                <option value="global">Global (Semua Bahasa)</option>
                {languages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.flagEmoji} {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Periode Misi</label>
              <select
                value={form.period}
                onChange={(e) =>
                  setForm({ ...form, period: e.target.value as 'daily' | 'monthly' })
                }
                className={inputCls}
              >
                <option value="daily">Misi Harian</option>
                <option value="monthly">Misi Bulanan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Jenis Target</label>
              <select
                value={form.metricType}
                onChange={(e) => setForm({ ...form, metricType: e.target.value })}
                className={inputCls}
              >
                {Object.entries(METRIC_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Jumlah Target</label>
              <input
                type="number"
                min={1}
                max={500}
                value={form.targetValue}
                onChange={(e) =>
                  setForm({ ...form, targetValue: Math.max(1, Number(e.target.value) || 1) })
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Jenis Peti Hadiah</label>
              <select
                value={form.chestTier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    chestTier: e.target.value as 'common' | 'rare' | 'jumbo',
                  })
                }
                className={inputCls}
              >
                <option value="common">Peti Biasa</option>
                <option value="rare">Peti Langka</option>
                <option value="jumbo">Peti Jumbo</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Hadiah XP</label>
              <input
                type="number"
                min={0}
                max={5000}
                value={form.rewardXp}
                onChange={(e) =>
                  setForm({ ...form, rewardXp: Math.max(0, Number(e.target.value) || 0) })
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Bonus Pembeku Runtunan</label>
              <input
                type="number"
                min={0}
                max={5}
                value={form.rewardFreeze}
                onChange={(e) =>
                  setForm({ ...form, rewardFreeze: Math.max(0, Number(e.target.value) || 0) })
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#251818] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 accent-[#7d061d]"
            />
            Aktifkan misi ini di aplikasi
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnOutline}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Buat Misi'}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  )
}
