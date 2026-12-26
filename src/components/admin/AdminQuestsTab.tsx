'use client'

import { ChevronDown, Globe, Plus, Trash2, Trophy } from 'lucide-react'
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
  canEdit?: boolean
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

function formatTargetLabel(q: QuestRow): string {
  switch (q.metricType) {
    case 'streak_start':
      return `${q.targetValue}x Runtunan`
    case 'sessions':
      return `${q.targetValue}x Sesi Belajar`
    case 'minutes':
      return `${q.targetValue} Menit`
    case 'xp':
      return `${q.targetValue} XP`
    case 'speaking':
      return `${q.targetValue}x Bicara`
    case 'perfect_round':
      return `${q.targetValue}x Ronde 100%`
    default:
      return `${q.targetValue}x`
  }
}

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] hover:bg-[#ffe4e2] disabled:opacity-50 cursor-pointer whitespace-nowrap'

export default function AdminQuestsTab({
  languages,
  onNotify,
}: {
  languages: LanguageRow[]
  onNotify: (msg: string, isError?: boolean) => void
}) {
  const confirm = useAdminConfirm()
  const [rows, setRows] = useState<QuestRow[]>([])
  const [canCreateQuest, setCanCreateQuest] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [langFilter, setLangFilter] = useState('all')
  const [periodFilter, setPeriodFilter] = useState<'all' | 'daily' | 'monthly'>('all')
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
      const res = await fetch(`/api/admin/quests?${params.toString()}`)
      const json = await res.json()
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Gagal memuat daftar misi.')
      }
      setRows(json.data ?? [])
      if (typeof json.canCreate === 'boolean') setCanCreateQuest(json.canCreate)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }, [langFilter])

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

  const dailyCount = rows.filter((r) => r.period === 'daily').length
  const monthlyCount = rows.filter((r) => r.period === 'monthly').length
  const filteredRows =
    periodFilter === 'all' ? rows : rows.filter((r) => r.period === periodFilter)

  return (
    <div className="space-y-5">
      {/* Header tunggal Stitch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">Misi &amp; Hadiah</h2>
          <p className="text-xs text-[#584141]">
            Atur misi harian, bulanan, hadiah XP, peti hadiah, dan pembeku runtunan.
          </p>
        </div>

        {canCreateQuest && (
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Tambah Misi
          </button>
        )}
      </div>

      {!canCreateQuest && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
          <strong>Mode Lihat Saja</strong> — Anda hanya dapat menambah atau mengubah misi pada bahasa yang Anda miliki atau memiliki akses kolaborator penuh.
        </div>
      )}

      {/* Filter Periode (kiri) + Dropdown Bahasa (kanan) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
          {(
            [
              ['all', `Semua (${rows.length})`],
              ['daily', `Harian (${dailyCount})`],
              ['monthly', `Bulanan (${monthlyCount})`],
            ] as const
          ).map(([key, label]) => {
            const active = periodFilter === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setPeriodFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#7d061d] text-white shadow-sm'
                    : 'text-[#584141] hover:bg-[#fff0ef] hover:text-[#251818]'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="relative inline-flex items-center rounded-full bg-white shadow-sm px-3.5 py-2">
          <Globe className="w-3.5 h-3.5 text-[#7d061d] shrink-0 mr-2 pointer-events-none" />
          <select
            aria-label="Filter Cakupan Bahasa"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="appearance-none bg-transparent pr-5 text-xs font-semibold text-[#251818] outline-none cursor-pointer"
          >
            <option value="all">Semua Bahasa</option>
            <option value="global">Global (Semua Bahasa)</option>
            {languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.code.toUpperCase()})
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#584141] pointer-events-none -ml-4" />
        </div>
      </div>

      {/* Konten Daftar Misi (Tabel Clean Borderless) */}
      {loading ? (
        <div className="rounded-3xl bg-white p-10 shadow-sm flex justify-center">
          <JapanLoading message="Memuat daftar misi..." />
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-red-50 p-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-red-800">{error}</p>
          <button type="button" onClick={load} className={btnSoft}>
            Coba Lagi
          </button>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 shadow-sm text-center space-y-3">
          <Trophy className="w-10 h-10 mx-auto text-[#9e2431]/50" />
          <p className="text-sm font-semibold text-[#251818]">Belum ada misi untuk filter ini.</p>
          <p className="text-xs text-[#584141]">
            Buat misi harian atau bulanan untuk mendorong kebiasaan belajar di semua bahasa.
          </p>
          {canCreateQuest && (
            <button type="button" onClick={openCreate} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Buat Misi Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-3xl bg-white shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#f3e5e7] text-[10px] font-bold uppercase tracking-wider text-[#8f7477]">
                <th className="px-6 py-3.5">Misi &amp; Aturan</th>
                <th className="px-4 py-3.5">Target</th>
                <th className="px-4 py-3.5">Hadiah</th>
                <th className="px-6 py-3.5 text-right">Status &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3e5e7]">
              {filteredRows.map((q) => (
                <tr
                  key={q.id}
                  className={`transition hover:bg-[#faf7f7] ${!q.isActive ? 'opacity-55' : ''}`}
                >
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#251818]">{q.title}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          q.period === 'monthly'
                            ? 'bg-[#e6f4f2] text-[#005e5a]'
                            : 'bg-[#fff0ef] text-[#7d061d]'
                        }`}
                      >
                        {q.period === 'monthly' ? 'Bulanan' : 'Harian'}
                      </span>
                      {q.language ? (
                        <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-[10px] font-semibold text-[#584141]">
                          {q.language.name}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-[10px] font-semibold text-[#584141]">
                          Semua Bahasa
                        </span>
                      )}
                    </div>
                    {q.subtitle && (
                      <p className="text-[11px] text-[#584141] mt-0.5">{q.subtitle}</p>
                    )}
                  </td>

                  <td className="px-4 py-4 font-semibold text-[#251818] whitespace-nowrap">
                    {formatTargetLabel(q)}
                  </td>

                  <td className="px-4 py-4 whitespace-nowrap">
                    <p className="font-bold text-[#7d061d] tabular-nums">
                      +{q.rewardXp} XP • {CHEST_LABELS[q.chestTier] ?? 'Peti Hadiah'}
                    </p>
                    {q.rewardFreeze > 0 && (
                      <p className="text-[11px] font-semibold text-[#005e5a] mt-0.5">
                        +{q.rewardFreeze} Pembeku
                      </p>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    {q.canEdit === false ? (
                      <div className="flex items-center justify-end">
                        <span className="rounded-full bg-[#faf3f4] px-2.5 py-1 text-[10px] font-semibold text-[#584141]">
                          {q.isActive ? 'Aktif • Lihat Saja' : 'Nonaktif • Lihat Saja'}
                        </span>
                      </div>
                    ) : (
                    <div className="flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={q.isActive}
                        aria-label={q.isActive ? 'Nonaktifkan misi' : 'Aktifkan misi'}
                        disabled={busyId === q.id}
                        onClick={() => handleToggle(q)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-50 ${
                          q.isActive ? 'bg-[#004d49]' : 'bg-[#dcd1d3]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                            q.isActive ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => openEdit(q)}
                        className={btnSoft}
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => handleDelete(q)}
                        title="Hapus misi"
                        className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Tambah / Ubah Misi */}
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
                    {l.name} ({l.code.toUpperCase()})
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
            <button type="button" onClick={() => setModalOpen(false)} className={btnSoft}>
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
