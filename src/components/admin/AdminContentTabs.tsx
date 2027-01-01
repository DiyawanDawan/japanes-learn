'use client'

import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  IdCard,
  Languages,
  Layers,
  Loader2,
  Lock,
  Pencil,
  PenTool,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Star,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react'
import { Fragment, useCallback, useEffect, useState } from 'react'
import FuriganaText from '../FuriganaText'
import WordHintsEditor from './WordHintsEditor'
import type { WordHintEntry } from '@/types/curriculum'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import {
  detectJapaneseScript,
  JAPANESE_SCRIPTS,
  SCRIPT_META,
  type JapaneseScript,
} from '@/lib/japaneseScript'
import {
  formatProficiencyLevel,
  resolveLanguageLevelOptions,
  type LanguageLevelOption,
} from '@/lib/levelLabels'
import { RequestAccessModal } from './AdminCollaboratorsTab'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import AdminPagination from './AdminPagination'
import BatchAiReviewModal from './BatchAiReviewModal'
import MemberIdCardModal from './MemberIdCardModal'
import type {
  GameLevelRow,
  GameStageRow,
  HiraganaCharRow,
  HiraganaWordRow,
  LanguagePermissions,
  LanguageRow,
  ManagedUser,
  PlayerProgressAdminRow,
  ReadingSentenceRow,
} from './types'

interface ToastProps {
  onNotify: (msg: string, isError?: boolean) => void
}

interface LangTabProps extends ToastProps {
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  onOpenCurriculum?: () => void
}

function BankLanguageHeader({
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onOpenCurriculum,
}: {
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  onOpenCurriculum?: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-white border border-[#f0dce0] px-4 py-2.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#584141]">
        <span>Bahasa aktif:</span>
        {languages.length > 0 && onSelectLang ? (
          <div className="relative inline-flex items-center gap-2 rounded-full bg-[#faf3f4] px-3 py-1">
            <LanguageFlagIcon code={selectedLang} />
            <select
              aria-label="Pilih Bahasa"
              value={selectedLang}
              onChange={(e) => onSelectLang(e.target.value)}
              className="appearance-none bg-transparent pr-5 text-xs font-bold text-[#2b171b] outline-none cursor-pointer"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.code.toUpperCase()})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#584141] pointer-events-none -ml-4" />
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-bold text-[#2b171b]">
            <LanguageFlagIcon code={selectedLang} />
            {selectedLang.toUpperCase()}
          </span>
        )}
      </div>
      {onOpenCurriculum && (
        <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
          <Layers className="w-3.5 h-3.5 text-[#7d061d]" />
          Atur Kurikulum
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}

function NoCurriculumEmptyState({
  langLabel,
  bankName,
  onOpenCurriculum,
}: {
  langLabel: string
  bankName: string
  onOpenCurriculum?: () => void
}) {
  return (
    <div className="rounded-3xl bg-white border border-[#f0dce0] p-10 text-center space-y-3">
      <div className="mx-auto w-11 h-11 rounded-full bg-[#f9eaed] flex items-center justify-center text-[#9e2431]">
        <Layers className="w-5 h-5" />
      </div>
      <p className="text-sm font-bold text-[#2b171b]">
        {langLabel} belum memiliki jenjang Kurikulum.
      </p>
      <p className="text-xs text-[#6f4e56] max-w-md mx-auto">
        Atur minimal 1 Level &amp; Unit di menu <strong>Kurikulum</strong> terlebih dahulu sebelum menambahkan data <strong>{bankName}</strong> untuk bahasa ini.
      </p>
      {onOpenCurriculum && (
        <button type="button" onClick={onOpenCurriculum} className={btnPrimary}>
          <Layers className="w-3.5 h-3.5" />
          Buka Menu Kurikulum →
        </button>
      )}
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b] outline-none focus:border-[#9e2431] focus:ring-2 focus:ring-[#9e2431]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9e2431] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#821c27] disabled:opacity-50 cursor-pointer'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f9eaed] px-3 py-1.5 text-xs font-semibold text-[#6f4e56] transition hover:bg-[#f1d5db] hover:text-[#2b171b] cursor-pointer'

function ScriptBadge({ script }: { script?: string }) {
  const key: JapaneseScript =
    script === 'katakana' || script === 'kanji' || script === 'campuran'
      ? script
      : 'hiragana'
  const meta = SCRIPT_META[key]
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeCls}`}>
      {meta.label}
    </span>
  )
}

function getCharStats(progress: {
  charMastery?: Record<string, number>
  writtenChars?: string[]
  weakChars?: Record<string, number>
} | null | undefined) {
  const mastery = progress?.charMastery ?? {}
  const masteredChars = Object.entries(mastery)
    .filter(([, score]) => Number(score) >= 100)
    .map(([ch]) => ch)
  const learningEntries = Object.entries(mastery).filter(
    ([, score]) => Number(score) > 0 && Number(score) < 100,
  )
  const writtenChars = Array.isArray(progress?.writtenChars) ? progress.writtenChars : []
  const weakEntries = Object.entries(progress?.weakChars ?? {}).filter(
    ([, count]) => Number(count) > 0,
  )
  return { masteredChars, learningEntries, writtenChars, weakEntries }
}

function CharSummaryPanel({
  progress,
}: {
  progress: {
    charMastery?: Record<string, number>
    writtenChars?: string[]
    weakChars?: Record<string, number>
  } | null | undefined
}) {
  const { masteredChars, learningEntries, writtenChars, weakEntries } = getCharStats(progress)
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#f0dce0] bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
          Dikuasai 100% ({masteredChars.length})
        </p>
        <p className="mt-1 text-xs text-[#2b171b] break-words">
          {masteredChars.length ? masteredChars.join(' ') : '—'}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#9e2431]">
          Dipelajari ({learningEntries.length})
        </p>
        <p className="mt-1 text-xs text-[#2b171b] break-words">
          {learningEntries.length
            ? learningEntries.map(([ch, score]) => `${ch}(${score}%)`).join(' ')
            : '—'}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#005e5a]">
          Sudah Ditulis ({writtenChars.length})
        </p>
        <p className="mt-1 text-xs text-[#2b171b] break-words">
          {writtenChars.length ? writtenChars.join(' ') : '—'}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
          Perlu Ulang ({weakEntries.length})
        </p>
        <p className="mt-1 text-xs text-[#2b171b] break-words">
          {weakEntries.length
            ? weakEntries.map(([ch, count]) => `${ch}(${count}×)`).join(' ')
            : '—'}
        </p>
      </div>
    </div>
  )
}

function CharSummaryBadges({
  progress,
}: {
  progress: {
    charMastery?: Record<string, number>
    writtenChars?: string[]
    weakChars?: Record<string, number>
  } | null | undefined
}) {
  const { masteredChars, writtenChars, weakEntries } = getCharStats(progress)
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <span
        title="Huruf dikuasai 100%"
        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 tabular-nums"
      >
        <Star className="w-3 h-3 fill-current" />
        <span>{masteredChars.length}</span>
      </span>
      <span
        title="Huruf sudah ditulis"
        className="inline-flex items-center gap-1 rounded-full bg-[#005e5a]/10 px-2 py-0.5 text-[10px] font-bold text-[#005e5a] tabular-nums"
      >
        <PenTool className="w-3 h-3" />
        <span>{writtenChars.length}</span>
      </span>
      <span
        title="Huruf perlu ulang"
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
          weakEntries.length > 0
            ? 'bg-rose-100 text-rose-800'
            : 'bg-[#f4e4e7] text-[#6f4e56]'
        }`}
      >
        <AlertTriangle className="w-3 h-3" />
        <span>{weakEntries.length}</span>
      </span>
    </div>
  )
}

export function UsersTab({ currentAdminId, onNotify }: { currentAdminId: string } & ToastProps) {
  const confirm = useAdminConfirm()
  const [cardUser, setCardUser] = useState<ManagedUser | null>(null)
  const [subTab, setSubTab] = useState<'users' | 'progress'>('users')
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [progressRows, setProgressRows] = useState<PlayerProgressAdminRow[]>([])
  const [maxBounds, setMaxBounds] = useState({ maxLevel: 3, maxStage: 11 })
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [userPage, setUserPage] = useState(1)
  const [userLimit, setUserLimit] = useState(20)
  const [userTotal, setUserTotal] = useState(0)
  const [userTotalPages, setUserTotalPages] = useState(1)
  const [progPage, setProgPage] = useState(1)
  const [progLimit, setProgLimit] = useState(20)
  const [progTotal, setProgTotal] = useState(0)
  const [progTotalPages, setProgTotalPages] = useState(1)
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [progForm, setProgForm] = useState({
    unlockedLevel: 1,
    unlockedStage: 1,
    xp: 0,
    totalScore: 0,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(userPage),
        limit: String(userLimit),
      })
      if (q.trim()) params.set('q', q.trim())
      if (roleFilter) params.set('role', roleFilter)
      const progParams = new URLSearchParams({
        scope: 'all',
        q: q.trim(),
        page: String(progPage),
        limit: String(progLimit),
      })
      const [uRes, pRes] = await Promise.all([
        fetch(`/api/admin/users?${params.toString()}`).then((r) => r.json()),
        fetch(`/api/admin/progress?${progParams.toString()}`).then((r) => r.json()),
      ])
      if (uRes.ok) {
        setUsers(uRes.data ?? [])
        setUserTotal(uRes.total ?? (uRes.data?.length ?? 0))
        setUserTotalPages(uRes.totalPages ?? 1)
      } else onNotify(uRes.message || 'Gagal memuat user.', true)
      if (pRes.ok) {
        setProgressRows(pRes.data ?? [])
        setProgTotal(pRes.total ?? (pRes.data?.length ?? 0))
        setProgTotalPages(pRes.totalPages ?? 1)
        setMaxBounds({ maxLevel: pRes.maxLevel ?? 3, maxStage: pRes.maxStage ?? 11 })
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [q, roleFilter, userPage, userLimit, progPage, progLimit, onNotify])

  useEffect(() => {
    load()
  }, [load])

  const patchUser = async (
    payload: { id: string; role?: 'student' | 'teacher' | 'super_admin'; isVerified?: boolean },
    confirmMsg?: string,
  ) => {
    if (busyKey) return
    if (confirmMsg) {
      const ok = await confirm({
        title: 'Konfirmasi Perubahan Pengguna',
        message: confirmMsg,
        confirmLabel: 'Ya, Terapkan',
        tone: 'warning',
        icon: 'shield',
        jpTag: '確認 • 権限',
      })
      if (!ok) return
    }
    setBusyKey(`user:${payload.id}`)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify('Data pengguna berhasil diperbarui.')
        load()
      } else {
        onNotify(json.message || 'Gagal memperbarui pengguna.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBusyKey(null)
    }
  }

  const deleteUser = async (u: ManagedUser) => {
    if (busyKey) return
    const ok = await confirm({
      title: 'Hapus Akun Pengguna',
      message: `Hapus akun "${u.name}" (${u.email}) beserta seluruh progres dan log belajarnya?\nTindakan ini permanen.`,
      confirmLabel: 'Ya, Hapus Akun',
      tone: 'danger',
    })
    if (!ok) return
    setBusyKey(`del-user:${u.id}`)
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' })
      const json = await res.json()
      if (json.ok) {
        onNotify('User berhasil dihapus.')
        load()
      } else {
        onNotify(json.message || 'Gagal menghapus user.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBusyKey(null)
    }
  }

  const patchProgress = async (payload: {
    id?: string
    userId?: string
    action?: 'unlock_all' | 'reset'
    unlockedLevel?: number
    unlockedStage?: number
    xp?: number
    totalScore?: number
  }, successMsg: string) => {
    if (busyKey) return
    setBusyKey(`prog:${payload.id || payload.userId || ''}`)
    try {
      const res = await fetch('/api/admin/progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (json.ok) {
        onNotify(successMsg)
        setEditingKey(null)
        load()
      } else {
        onNotify(json.message || 'Gagal memperbarui level/progres.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBusyKey(null)
    }
  }

  const deleteProgress = async (p: PlayerProgressAdminRow) => {
    if (busyKey) return
    const ok = await confirm({
      title: 'Hapus Progres Pemain',
      message: `Hapus progres "${p.playerName}" (${p.playerKey})?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    setBusyKey(`del-prog:${p.id}`)
    try {
      const res = await fetch(`/api/admin/progress?id=${encodeURIComponent(p.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (json.ok) {
        onNotify('Progres dihapus.')
        load()
      } else onNotify(json.message || 'Gagal menghapus progres.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBusyKey(null)
    }
  }

  const openEditor = (key: string, p: { unlockedLevel: number; unlockedStage: number; xp: number; totalScore: number } | null) => {
    if (editingKey === key) {
      setEditingKey(null)
      return
    }
    setEditingKey(key)
    setProgForm({
      unlockedLevel: p?.unlockedLevel ?? 1,
      unlockedStage: p?.unlockedStage ?? 1,
      xp: p?.xp ?? 0,
      totalScore: p?.totalScore ?? 0,
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
            subTab === 'users' ? 'bg-[#9e2431] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
          }`}
        >
          Akun Terdaftar ({userTotal})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('progress')}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
            subTab === 'progress' ? 'bg-[#9e2431] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
          }`}
        >
          Semua Progres &amp; Guest ({progTotal})
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#9a737c] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setUserPage(1)
              setProgPage(1)
            }}
            placeholder="Cari nama atau email..."
            className={`${inputCls} pl-9`}
          />
        </div>
        {subTab === 'users' && (
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value)
              setUserPage(1)
            }}
            className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
          >
            <option value="">Semua Peran</option>
            <option value="super_admin">Super Admin</option>
            <option value="teacher">Guru</option>
            <option value="student">Siswa</option>
          </select>
        )}
        <button type="button" onClick={load} className={btnSoft}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {subTab === 'users' ? (
        <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Level / Stage</th>
                <th className="px-4 py-3 text-right">Progres Huruf</th>
                <th className="px-4 py-3 text-right">XP / Skor</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f5e6e9]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-4">
                    <JapanLoading message="Memuat data pengguna..." />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#6f4e56]">
                    Tidak ada pengguna ditemukan.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentAdminId
                  const editorKey = `u:${u.id}`
                  return (
                    <Fragment key={u.id}>
                      <tr className="hover:bg-[#fdf8f9]">
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#2b171b]">
                            {u.name} {isSelf ? <span className="text-[#9e2431]">(Anda)</span> : null}
                          </p>
                          <p className="text-[11px] text-[#6f4e56]">{u.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                              u.role === 'super_admin'
                                ? 'bg-[#9e2431] text-white'
                                : u.role === 'teacher'
                                  ? 'bg-[#005e5a]/15 text-[#005e5a]'
                                  : 'bg-[#f4e4e7] text-[#6f4e56]'
                            }`}
                          >
                            {u.role === 'super_admin' ? <Shield className="w-3 h-3" /> : null}
                            {u.role === 'super_admin'
                              ? 'Super Admin'
                              : u.role === 'teacher'
                                ? 'Guru'
                                : 'Siswa'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => patchUser({ id: u.id, isVerified: !u.isVerified })}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold cursor-pointer ${
                              u.isVerified
                                ? 'bg-[#005e5a]/10 text-[#005e5a]'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {u.isVerified ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            {u.isVerified ? 'Aktif' : 'Belum Verifikasi'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold">
                          <p className="text-[#9e2431]">Lv.{u.progress?.unlockedLevel ?? 1}</p>
                          <p className="text-[11px] text-[#6f4e56]">
                            Stage {u.progress?.unlockedStage ?? 1}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <CharSummaryBadges progress={u.progress} />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <p className="font-bold text-[#2b171b]">{u.progress?.xp ?? 0} XP</p>
                          <p className="text-[11px] text-[#6f4e56]">
                            {u.progress?.totalScore ?? 0} pts • {u._count.studyLogs} sesi
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCardUser(u)}
                              title="Lihat Kartu Anggota"
                              className={btnSoft}
                            >
                              <IdCard className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditor(editorKey, u.progress)}
                              title="Atur Level, Stage & XP"
                              className={btnSoft}
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            {!isSelf && (
                              <select
                                aria-label={`Ubah peran ${u.name}`}
                                value={u.role}
                                onChange={(e) => {
                                  const nextRole = e.target.value as
                                    | 'student'
                                    | 'teacher'
                                    | 'super_admin'
                                  if (nextRole === u.role) return
                                  const label =
                                    nextRole === 'super_admin'
                                      ? 'Super Admin'
                                      : nextRole === 'teacher'
                                        ? 'Guru'
                                        : 'Siswa'
                                  patchUser(
                                    { id: u.id, role: nextRole },
                                    `Ubah peran "${u.name}" (${u.email}) menjadi ${label}?`,
                                  )
                                }}
                                className="rounded-lg border border-[#e7cdd2] bg-white px-2 py-1 text-[11px] font-semibold text-[#2b171b] cursor-pointer"
                              >
                                <option value="student">Siswa</option>
                                <option value="teacher">Guru</option>
                                <option value="super_admin">Super Admin</option>
                              </select>
                            )}
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => deleteUser(u)}
                                title="Hapus User"
                                className="inline-flex items-center justify-center rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {editingKey === editorKey && (
                        <tr className="bg-[#fdf4f5]">
                          <td colSpan={7} className="px-4 py-3">
                            <div className="flex flex-wrap items-end gap-3">
                              <div>
                                <label className="text-[10px] font-bold text-[#6f4e56]">
                                  Level Terbuka (maks {maxBounds.maxLevel})
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={progForm.unlockedLevel}
                                  onChange={(e) => setProgForm({ ...progForm, unlockedLevel: Number(e.target.value) })}
                                  className={`${inputCls} w-28`}
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-[#6f4e56]">
                                  Stage Terbuka (maks {maxBounds.maxStage})
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={200}
                                  value={progForm.unlockedStage}
                                  onChange={(e) => setProgForm({ ...progForm, unlockedStage: Number(e.target.value) })}
                                  className={`${inputCls} w-28`}
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-[#6f4e56]">XP</label>
                                <input
                                  type="number"
                                  min={0}
                                  value={progForm.xp}
                                  onChange={(e) => setProgForm({ ...progForm, xp: Number(e.target.value) })}
                                  className={`${inputCls} w-28`}
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-[#6f4e56]">Total Skor</label>
                                <input
                                  type="number"
                                  min={0}
                                  value={progForm.totalScore}
                                  onChange={(e) => setProgForm({ ...progForm, totalScore: Number(e.target.value) })}
                                  className={`${inputCls} w-28`}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  patchProgress(
                                    { userId: u.id, ...progForm },
                                    `Level & XP ${u.name} diperbarui.`,
                                  )
                                }
                                className={btnPrimary}
                              >
                                Simpan Level
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  patchProgress(
                                    { userId: u.id, action: 'unlock_all' },
                                    `Semua level & stage dibuka untuk ${u.name}.`,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-[#005e5a] px-3 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                Buka Semua
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: 'Reset Progres ke Awal',
                                    message: `Reset progres "${u.name}" kembali ke Level 1 / Stage 1 / 0 XP?\nTermasuk penguasaan, tulisan, & huruf perlu ulang.`,
                                    confirmLabel: 'Ya, Reset Lv.1',
                                    tone: 'warning',
                                    icon: 'reset',
                                    jpTag: '確認 • 初期化',
                                  })
                                  if (ok) {
                                    patchProgress(
                                      { userId: u.id, action: 'reset' },
                                      `Progres ${u.name} direset ke awal.`,
                                    )
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reset Lv.1
                              </button>
                            </div>
                            <CharSummaryPanel progress={u.progress} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Pemain</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3 text-right">Level / Stage</th>
                <th className="px-4 py-3 text-right">Progres Huruf</th>
                <th className="px-4 py-3 text-right">XP / Skor</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f5e6e9]">
              {progressRows.map((p) => {
                const editorKey = `p:${p.id}`
                return (
                  <Fragment key={p.id}>
                    <tr className="hover:bg-[#fdf8f9]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#2b171b]">{p.playerName}</p>
                        <p className="text-[11px] text-[#6f4e56]">{p.user?.email ?? p.playerKey}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.userId ? 'bg-[#005e5a]/10 text-[#005e5a]' : 'bg-[#f4e4e7] text-[#6f4e56]'}`}>
                          {p.userId ? 'Akun' : 'Guest'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span className="font-bold text-[#9e2431]">Lv.{p.unlockedLevel}</span> • Stage {p.unlockedStage}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <CharSummaryBadges progress={p} />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {p.xp} XP • {p.totalScore} pts
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button type="button" onClick={() => openEditor(editorKey, p)} className={btnSoft}>
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => patchProgress({ id: p.id, action: 'unlock_all' }, `Semua level dibuka untuk ${p.playerName}.`)}
                            title="Buka Semua Level"
                            className="rounded-xl bg-[#005e5a]/10 px-2.5 py-1.5 text-[#005e5a] hover:bg-[#005e5a]/20 cursor-pointer"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                          </button>
                          {!p.userId && (
                            <button
                              type="button"
                              onClick={() => deleteProgress(p)}
                              title="Hapus Progres Guest"
                              className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {editingKey === editorKey && (
                      <tr className="bg-[#fdf4f5]">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="flex flex-wrap items-end gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-[#6f4e56]">Level</label>
                              <input type="number" min={1} max={100} value={progForm.unlockedLevel} onChange={(e) => setProgForm({ ...progForm, unlockedLevel: Number(e.target.value) })} className={`${inputCls} w-24`} />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-[#6f4e56]">Stage</label>
                              <input type="number" min={1} max={200} value={progForm.unlockedStage} onChange={(e) => setProgForm({ ...progForm, unlockedStage: Number(e.target.value) })} className={`${inputCls} w-24`} />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-[#6f4e56]">XP</label>
                              <input type="number" min={0} value={progForm.xp} onChange={(e) => setProgForm({ ...progForm, xp: Number(e.target.value) })} className={`${inputCls} w-28`} />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-[#6f4e56]">Skor</label>
                              <input type="number" min={0} value={progForm.totalScore} onChange={(e) => setProgForm({ ...progForm, totalScore: Number(e.target.value) })} className={`${inputCls} w-28`} />
                            </div>
                            <button type="button" onClick={() => patchProgress({ id: p.id, ...progForm }, `Progres ${p.playerName} diperbarui.`)} className={btnPrimary}>
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: 'Reset Progres ke Awal',
                                  message: `Reset progres "${p.playerName}" kembali ke Level 1 / Stage 1 / 0 XP?\nTermasuk penguasaan, tulisan, & huruf perlu ulang.`,
                                  confirmLabel: 'Ya, Reset',
                                  tone: 'warning',
                                  icon: 'reset',
                                  jpTag: '確認 • 初期化',
                                })
                                if (ok) {
                                  patchProgress({ id: p.id, action: 'reset' }, `Progres ${p.playerName} direset.`)
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Reset
                            </button>
                          </div>
                          <CharSummaryPanel progress={p} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {subTab === 'users' ? (
        <AdminPagination
          page={userPage}
          totalPages={userTotalPages}
          total={userTotal}
          limit={userLimit}
          loading={loading}
          onPageChange={setUserPage}
          onLimitChange={(n) => {
            setUserLimit(n)
            setUserPage(1)
          }}
        />
      ) : (
        <AdminPagination
          page={progPage}
          totalPages={progTotalPages}
          total={progTotal}
          limit={progLimit}
          loading={loading}
          onPageChange={setProgPage}
          onLimitChange={(n) => {
            setProgLimit(n)
            setProgPage(1)
          }}
        />
      )}
      <MemberIdCardModal user={cardUser} onClose={() => setCardUser(null)} />
    </div>
  )
}

export function CharsTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onOpenCurriculum,
}: LangTabProps) {
  const confirm = useAdminConfirm()
  const [rows, setRows] = useState<HiraganaCharRow[]>([])
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [langLevels, setLangLevels] = useState<LanguageLevelOption[]>([])
  const [levelsLoaded, setLevelsLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'basic' | 'dakuten'>('all')
  const [scriptFilter, setScriptFilter] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    char: '',
    romaji: '',
    group: 'a',
    script: 'hiragana' as JapaneseScript,
    isDakuten: false,
    mnemonic: '',
    order: 1,
  })

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      lang: selectedLang,
      page: String(page),
      limit: String(limit),
    })
    if (filter !== 'all') params.set('kind', filter)
    if (scriptFilter) params.set('script', scriptFilter)
    if (q.trim()) params.set('q', q.trim())
    const [res, lvRes] = await Promise.all([
      fetch(`/api/admin/hiragana-chars?${params.toString()}`),
      fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`)
        .then((r) => r.json())
        .catch(() => null),
    ])
    if (lvRes?.ok && Array.isArray(lvRes.data)) {
      setLangLevels(lvRes.data)
      setLevelsLoaded(true)
    }
    const json = await res.json()
    if (json.ok) {
      setRows(json.data ?? [])
      if (json.permissions) setLangPermissions(json.permissions)
      setTotal(json.total ?? (json.data?.length ?? 0))
      setTotalPages(json.totalPages ?? 1)
    } else onNotify(json.message || 'Gagal memuat karakter.', true)
    setLoading(false)
  }, [page, limit, filter, scriptFilter, q, onNotify, selectedLang])

  useEffect(() => {
    load()
  }, [load])

  const resetForm = () => {
    setEditingId(null)
    setModalOpen(false)
    setForm({ char: '', romaji: '', group: 'a', script: 'hiragana', isDakuten: false, mnemonic: '', order: total + 1 })
  }

  const openCreateModal = () => {
    setEditingId(null)
    setForm({
      char: '',
      romaji: '',
      group: 'a',
      script: (scriptFilter as JapaneseScript) || 'hiragana',
      isDakuten: false,
      mnemonic: '',
      order: total + 1,
    })
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const method = editingId ? 'PATCH' : 'POST'
    const res = await fetch('/api/admin/hiragana-chars', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : { ...form, lang: selectedLang }),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingId ? 'Karakter diperbarui.' : 'Karakter ditambahkan.')
      resetForm()
      load()
    } else {
      onNotify(json.message || 'Gagal menyimpan karakter.', true)
    }
  }

  const handleDelete = async (row: HiraganaCharRow) => {
    const ok = await confirm({
      title: 'Hapus Karakter',
      message: `Hapus huruf "${row.char}" (${row.romaji})?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/hiragana-chars?id=${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify('Karakter dihapus.')
      load()
    } else {
      onNotify(json.message || 'Gagal menghapus.', true)
    }
  }

  const filtered = rows
  const charsLangName =
    languages.find((l) => l.code === selectedLang)?.name || selectedLang.toUpperCase()
  const charsHasCurriculum = !levelsLoaded || langLevels.length > 0

  return (
    <div className="space-y-4">
      <BankLanguageHeader
        languages={languages}
        selectedLang={selectedLang}
        onSelectLang={onSelectLang}
        onOpenCurriculum={onOpenCurriculum}
      />

      {levelsLoaded && !charsHasCurriculum && rows.length === 0 ? (
        <NoCurriculumEmptyState
          langLabel={charsLangName}
          bankName="Huruf"
          onOpenCurriculum={onOpenCurriculum}
        />
      ) : (
        <>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#9a737c] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
            placeholder="Cari huruf, romaji, grup, atau mnemonic..."
            className={`${inputCls} pl-9`}
          />
        </div>
        {selectedLang === 'ja' && (
          <select
            value={scriptFilter}
            onChange={(e) => {
              setScriptFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
          >
            <option value="">Semua Aksara</option>
            {JAPANESE_SCRIPTS.map((s) => (
              <option key={s} value={s}>
                {SCRIPT_META[s].label}
              </option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-1.5">
          {(['all', 'basic', 'dakuten'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f)
                setPage(1)
              }}
              className={`rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                filter === f ? 'bg-[#9e2431] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
              }`}
            >
              {f === 'all' ? `Semua (${total})` : f === 'basic' ? 'Dasar' : 'Dakuten'}
            </button>
          ))}
        </div>
        {Boolean(langPermissions?.canEditLanguage) ? (
          <button type="button" onClick={openCreateModal} className={btnPrimary}>
            <Plus className="w-3.5 h-3.5" />
            Tambah Huruf
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className={btnPrimary}
          >
            Minta Akses Edit
          </button>
        )}
      </div>

      {langPermissions && !langPermissions.canEditLanguage && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin edit bank huruf pada bahasa ini.
          </span>
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className="rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
          >
            Minta Akses Edit
          </button>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={
          editingId
            ? `Edit Huruf "${form.char}"`
            : selectedLang === 'ja'
              ? 'Tambah Huruf Jepang Baru'
              : 'Tambah Huruf / Simbol Baru'
        }
        subtitle={
          selectedLang === 'ja'
            ? 'Mendukung Hiragana, Katakana, dan Kanji — tersinkron otomatis.'
            : 'Khusus bahasa dengan karakter/simbol (opsional untuk bahasa alfabet Latin).'
        }
        onClose={resetForm}
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Huruf</label>
            <input
              required
              value={form.char}
              onChange={(e) => {
                const nextChar = e.target.value
                setForm({
                  ...form,
                  char: nextChar,
                  script:
                    editingId || selectedLang !== 'ja'
                      ? form.script
                      : detectJapaneseScript(nextChar),
                })
              }}
              placeholder={selectedLang === 'ja' ? 'あ / ア / 日' : 'a / b / c'}
              className={`${inputCls} ${selectedLang === 'ja' ? 'font-jp-serif' : ''} text-base`}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">
              {selectedLang === 'ja' ? 'Romaji' : 'Pelafalan / Fonetik'}
            </label>
            <input
              required
              value={form.romaji}
              onChange={(e) => setForm({ ...form, romaji: e.target.value })}
              placeholder={selectedLang === 'ja' ? 'a' : '/eɪ/'}
              className={inputCls}
            />
          </div>
          {selectedLang === 'ja' && (
            <div>
              <label className="text-[11px] font-semibold text-[#6f4e56]">Aksara</label>
              <select
                value={form.script}
                onChange={(e) => setForm({ ...form, script: e.target.value as JapaneseScript })}
                className={inputCls}
              >
                {JAPANESE_SCRIPTS.map((s) => (
                  <option key={s} value={s}>
                    {SCRIPT_META[s].label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Grup</label>
            <input
              required
              value={form.group}
              onChange={(e) => setForm({ ...form, group: e.target.value })}
              placeholder="Vokal"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Urutan</label>
            <input
              type="number"
              min={1}
              value={form.order}
              onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div className="col-span-2 sm:col-span-4">
            <label className="text-[11px] font-semibold text-[#6f4e56]">Mnemonic / Tips Hafalan</label>
            <textarea
              rows={2}
              value={form.mnemonic}
              onChange={(e) => setForm({ ...form, mnemonic: e.target.value })}
              placeholder="Jembatan keledai bahasa Indonesia (opsional)"
              className={inputCls}
            />
          </div>
          <div className="col-span-2 sm:col-span-4 flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#2b171b] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isDakuten}
                onChange={(e) => setForm({ ...form, isDakuten: e.target.checked })}
              />
              Termasuk Dakuten / Handakuten
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={resetForm} className={btnSoft}>
                Batal
              </button>
              <button type="submit" className={btnPrimary}>
                {editingId ? 'Simpan Perubahan' : 'Tambahkan Huruf'}
              </button>
            </div>
          </div>
        </form>
      </AdminModal>

      <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Huruf</th>
              <th className="px-4 py-3">{selectedLang === 'ja' ? 'Romaji' : 'Pelafalan'}</th>
              {selectedLang === 'ja' && <th className="px-4 py-3">Aksara</th>}
              <th className="px-4 py-3">Grup</th>
              <th className="px-4 py-3">Mnemonic</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f5e6e9]">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-4">
                  <JapanLoading message="Memuat daftar huruf..." />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#6f4e56]">
                    {q.trim() || filter !== 'all' || scriptFilter
                      ? 'Tidak ada huruf yang cocok dengan filter.'
                      : 'Belum ada data huruf untuk bahasa ini.'}
                  </p>
                  {(q.trim() || filter !== 'all' || scriptFilter) && (
                    <button
                      type="button"
                      onClick={() => {
                        setQ('')
                        setFilter('all')
                        setScriptFilter('')
                        setPage(1)
                      }}
                      className={btnSoft}
                    >
                      Reset Filter
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#fdf8f9]">
                  <td className="px-4 py-2.5 tabular-nums text-[#6f4e56]">{r.order}</td>
                  <td className="px-4 py-2.5 font-jp-serif text-lg font-bold text-[#9e2431]">
                    {r.char}
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{r.romaji}</td>
                  {selectedLang === 'ja' && (
                    <td className="px-4 py-2.5">
                      <ScriptBadge script={r.script} />
                    </td>
                  )}
                  <td className="px-4 py-2.5">
                    <span className="rounded-full bg-[#f4e4e7] px-2 py-0.5 text-[11px] font-semibold">
                      {r.group}
                      {r.isDakuten ? ' • dakuten' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 max-w-xs truncate text-[#6f4e56]">
                    {r.mnemonic || '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    {Boolean(langPermissions?.canEditLanguage) ? (
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(r.id)
                            setForm({
                              char: r.char,
                              romaji: r.romaji,
                              group: r.group,
                              script: r.script || 'hiragana',
                              isDakuten: r.isDakuten,
                              mnemonic: r.mnemonic ?? '',
                              order: r.order,
                            })
                            setModalOpen(true)
                          }}
                          className={btnSoft}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <span
                          title="Akses hanya lihat (Read Only)"
                          className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                        >
                          <Lock className="w-3 h-3" />
                          Lihat Saja
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination
        page={page}
        totalPages={totalPages}
        total={total}
        limit={limit}
        loading={loading}
        onPageChange={setPage}
        onLimitChange={(n) => {
          setLimit(n)
          setPage(1)
        }}
      />
        </>
      )}
      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        languageId={languages.find((l) => l.code === selectedLang)?.id}
        langCode={selectedLang}
        languageName={languages.find((l) => l.code === selectedLang)?.name ?? selectedLang.toUpperCase()}
        defaultScope="full_language"
        onNotify={onNotify}
      />
    </div>
  )
}

export function WordsTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onOpenCurriculum,
}: LangTabProps) {
  const confirm = useAdminConfirm()
  const [rows, setRows] = useState<HiraganaWordRow[]>([])
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [categories, setCategories] = useState<string[]>([])
  const [q, setQ] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [scriptFilter, setScriptFilter] = useState('')
  const [kanjiFilter, setKanjiFilter] = useState('')
  const [selectedWordIds, setSelectedWordIds] = useState<string[]>([])
  const [batchKanjiOpen, setBatchKanjiOpen] = useState(false)
  const [singleKanjiLoading, setSingleKanjiLoading] = useState(false)
  const [singleKanjiMsg, setSingleKanjiMsg] = useState<{
    msg: string
    tone: 'info' | 'busy' | 'error'
  } | null>(null)
  const [singleKanjiModel, setSingleKanjiModel] = useState('auto')
  const [aiModelChoices, setAiModelChoices] = useState<
    Array<{ id: string; label: string }>
  >([
    { id: 'auto', label: 'Otomatis (Disarankan)' },
    { id: 'google:gemini-3.5-flash-lite', label: 'Google • Gemini 3.5 Lite' },
    { id: 'google:gemini-3.1-flash-lite', label: 'Google • Gemini 3.1 Lite (Cepat)' },
    { id: 'google:gemini-flash-lite-latest', label: 'Google • Gemini Lite Terbaru' },
    {
      id: 'openrouter:nvidia/nemotron-3-ultra-550b-a55b:free',
      label: 'Alternatif • Nemotron 3 Ultra',
    },
    {
      id: 'openrouter:google/gemma-4-26b-a4b-it:free',
      label: 'Alternatif • Gemma 4',
    },
  ])
  const [langLevels, setLangLevels] = useState<LanguageLevelOption[]>([])
  const [levelsLoaded, setLevelsLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [customCategoryMode, setCustomCategoryMode] = useState(false)
  const [form, setForm] = useState({
    word: '',
    kanji: '',
    furigana: '',
    chars: '',
    romaji: '',
    phonetic: '',
    wordType: '',
    meaningId: '',
    category: 'Umum',
    script: 'hiragana' as JapaneseScript,
    level: 1,
    order: 1,
  })

  const wordLevelOptions = resolveLanguageLevelOptions(selectedLang, langLevels)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ lang: selectedLang, page: String(page), limit: String(limit) })
    if (q.trim()) params.set('q', q.trim())
    if (categoryFilter) params.set('category', categoryFilter)
    if (levelFilter) params.set('level', levelFilter)
    if (scriptFilter) params.set('script', scriptFilter)
    if (selectedLang === 'ja' && kanjiFilter) params.set('kanji', kanjiFilter)
    const [res, lvRes] = await Promise.all([
      fetch(`/api/admin/hiragana-words?${params.toString()}`),
      fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()).catch(() => null),
    ])
    const json = await res.json()
    if (lvRes?.ok && Array.isArray(lvRes.data)) {
      setLangLevels(lvRes.data)
      setLevelsLoaded(true)
    }
    if (json.ok) {
      setRows(json.data ?? [])
      if (json.permissions) setLangPermissions(json.permissions)
      setCategories(json.categories ?? [])
      setTotal(json.total ?? (json.data?.length ?? 0))
      setTotalPages(json.totalPages ?? 1)
    } else onNotify(json.message || 'Gagal memuat kosakata.', true)
    setLoading(false)
  }, [page, limit, q, categoryFilter, levelFilter, scriptFilter, kanjiFilter, onNotify, selectedLang])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setSelectedWordIds([])
  }, [page, limit, q, categoryFilter, levelFilter, scriptFilter, kanjiFilter, selectedLang])

  useEffect(() => {
    if (!modalOpen || selectedLang !== 'ja') return
    let alive = true
    fetch('/api/admin/word-hints/ai-split')
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return
        if (json?.ok && Array.isArray(json.choices) && json.choices.length > 0) {
          setAiModelChoices(json.choices)
          setSingleKanjiModel((prev) =>
            json.choices.some((c: { id: string }) => c.id === prev)
              ? prev
              : json.choices[0].id,
          )
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [modalOpen, selectedLang])

  const handleSingleWordKanjiAi = async () => {
    if (singleKanjiLoading) return
    const word = form.word.trim()
    if (!word) {
      setSingleKanjiMsg({
        msg: 'Isi kata Jepang terlebih dahulu sebelum memakai bantuan otomatis.',
        tone: 'error',
      })
      return
    }
    setSingleKanjiLoading(true)
    setSingleKanjiMsg(null)
    try {
      const res = await fetch('/api/admin/words/ai-kanji', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: selectedLang,
          model: singleKanjiModel,
          items: [
            {
              id: editingId || 'draft',
              word,
              romaji: form.romaji.trim() || null,
              meaningId: form.meaningId.trim() || null,
            },
          ],
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !Array.isArray(json.data) || json.data.length === 0) {
        const isBusy = Boolean(json?.busy || res.status === 429)
        setSingleKanjiMsg({
          msg:
            json?.message ||
            (isBusy
              ? 'Layanan bantuan otomatis sedang ramai. Silakan coba lagi sebentar lagi.'
              : 'Belum berhasil mengisi Kanji & Furigana saat ini.'),
          tone: isBusy ? 'busy' : 'error',
        })
        return
      }
      const hit = json.data[0] as { kanji: string | null; furigana: string | null }
      const nextKanji = hit.kanji?.trim() || ''
      const nextFuri = hit.furigana?.trim() || ''
      if (nextKanji || nextFuri) {
        setForm((prev) => ({
          ...prev,
          kanji: nextKanji,
          furigana: nextFuri,
        }))
        setSingleKanjiMsg({
          msg: 'Kanji & Furigana sudah dilengkapi. Silakan periksa sebelum menyimpan.',
          tone: 'info',
        })
      } else {
        setSingleKanjiMsg({
          msg: 'Kata ini umumnya ditulis tanpa Kanji (tetap menggunakan Kana).',
          tone: 'info',
        })
      }
    } catch {
      setSingleKanjiMsg({
        msg: 'Tidak dapat terhubung ke layanan bantuan otomatis. Silakan coba lagi.',
        tone: 'error',
      })
    } finally {
      setSingleKanjiLoading(false)
    }
  }

  const categoryOptions = Array.from(
    new Set([...categories, 'Umum'].filter((c) => c && c.trim())),
  ).sort((a, b) => a.localeCompare(b, 'id'))

  const resetForm = () => {
    setEditingId(null)
    setCustomCategoryMode(false)
    setSingleKanjiMsg(null)
    setModalOpen(false)
    setForm({
      word: '',
      kanji: '',
      furigana: '',
      chars: '',
      romaji: '',
      phonetic: '',
      wordType: '',
      meaningId: '',
      category: categoryFilter || categoryOptions[0] || 'Umum',
      script: (scriptFilter as JapaneseScript) || 'hiragana',
      level: levelFilter ? Number(levelFilter) || 1 : 1,
      order: total + 1,
    })
  }

  const openCreateModal = () => {
    setEditingId(null)
    setCustomCategoryMode(false)
    setSingleKanjiMsg(null)
    setForm({
      word: '',
      kanji: '',
      furigana: '',
      chars: '',
      romaji: '',
      phonetic: '',
      wordType: '',
      meaningId: '',
      category: categoryFilter || categoryOptions[0] || 'Umum',
      script: (scriptFilter as JapaneseScript) || 'hiragana',
      level: levelFilter ? Number(levelFilter) || 1 : 1,
      order: total + 1,
    })
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload = {
      ...(editingId ? { id: editingId } : { lang: selectedLang }),
      ...form,
      chars: form.chars.trim() ? form.chars.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
    }
    const res = await fetch('/api/admin/hiragana-words', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingId ? 'Kosakata diperbarui.' : 'Kosakata ditambahkan.')
      resetForm()
      load()
    } else {
      onNotify(json.message || 'Gagal menyimpan kosakata.', true)
    }
  }

  const handleDelete = async (row: HiraganaWordRow) => {
    const ok = await confirm({
      title: 'Hapus Kosakata',
      message: `Hapus kata "${row.word}"?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/hiragana-words?id=${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify('Kosakata dihapus.')
      load()
    } else {
      onNotify(json.message || 'Gagal menghapus.', true)
    }
  }

  const wordsLangName =
    languages.find((l) => l.code === selectedLang)?.name || selectedLang.toUpperCase()
  const wordsHasCurriculum = !levelsLoaded || langLevels.length > 0
  const canEditWords = Boolean(langPermissions?.canEditLanguage)
  const showWordBatchCheckbox = selectedLang === 'ja' && canEditWords
  const allWordsOnPageSelected =
    rows.length > 0 && rows.every((r) => selectedWordIds.includes(r.id))
  const wordsColSpan = (selectedLang === 'ja' ? 9 : 8) + (showWordBatchCheckbox ? 1 : 0)

  return (
    <div className="space-y-4">
      <BankLanguageHeader
        languages={languages}
        selectedLang={selectedLang}
        onSelectLang={onSelectLang}
        onOpenCurriculum={onOpenCurriculum}
      />

      {levelsLoaded && !wordsHasCurriculum && rows.length === 0 ? (
        <NoCurriculumEmptyState
          langLabel={wordsLangName}
          bankName="Kosakata"
          onOpenCurriculum={onOpenCurriculum}
        />
      ) : (
        <>
          {levelsLoaded && !wordsHasCurriculum && rows.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                <strong>{wordsLangName}</strong> belum memiliki jenjang Kurikulum. Atur Kurikulum terlebih dahulu sebelum menambah kosakata baru.
              </span>
              {onOpenCurriculum && (
                <button type="button" onClick={onOpenCurriculum} className="font-bold underline cursor-pointer">
                  Buka Kurikulum →
                </button>
              )}
            </div>
          )}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#9a737c] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
            placeholder="Cari kata, romaji, arti, atau kategori..."
            className={`${inputCls} pl-9`}
          />
        </div>
        {selectedLang === 'ja' && (
          <select
            value={scriptFilter}
            onChange={(e) => {
              setScriptFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
          >
            <option value="">Semua Aksara</option>
            {JAPANESE_SCRIPTS.map((s) => (
              <option key={s} value={s}>
                {SCRIPT_META[s].label}
              </option>
            ))}
          </select>
        )}
        {selectedLang === 'ja' && (
          <select
            value={kanjiFilter}
            onChange={(e) => {
              setKanjiFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
          >
            <option value="">Semua Kanji</option>
            <option value="filled">Sudah ada Kanji</option>
            <option value="empty">Belum ada Kanji</option>
          </select>
        )}
        <select
          value={levelFilter}
          onChange={(e) => {
            setLevelFilter(e.target.value)
            setPage(1)
          }}
          className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
        >
          <option value="">Semua Level</option>
          {wordLevelOptions.map((lv) => (
            <option key={lv.sortOrder} value={String(lv.sortOrder)}>
              {lv.code}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value)
            setPage(1)
          }}
          className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {Boolean(langPermissions?.canEditLanguage) ? (
          <button
            type="button"
            disabled={levelsLoaded && !wordsHasCurriculum}
            title={
              levelsLoaded && !wordsHasCurriculum
                ? 'Atur jenjang Kurikulum bahasa ini terlebih dahulu'
                : undefined
            }
            onClick={openCreateModal}
            className={btnPrimary}
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Kosakata
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className={btnPrimary}
          >
            Minta Akses Edit
          </button>
        )}
      </div>

      {showWordBatchCheckbox && selectedWordIds.length > 0 && (
        <div className="rounded-2xl bg-[#005e5a]/8 border border-[#005e5a]/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#004441]">
            {selectedWordIds.length} kosakata dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBatchKanjiOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#004a47] cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              Lengkapi Kanji &amp; Furigana ({selectedWordIds.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedWordIds([])}
              className="rounded-full bg-white border border-[#e7cdd2] px-3 py-1.5 text-xs font-semibold text-[#6f4e56] hover:text-[#2b171b] cursor-pointer"
            >
              Batal Pilih
            </button>
          </div>
        </div>
      )}

      {langPermissions && !langPermissions.canEditLanguage && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin edit bank kosakata pada bahasa ini.
          </span>
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className="rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
          >
            Minta Akses Edit
          </button>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingId ? `Edit Kosakata "${form.word}"` : 'Tambah Kosakata Baru'}
        subtitle={
          selectedLang === 'ja'
            ? 'Mendukung Hiragana, Katakana, Kanji, atau Campuran — aksara terdeteksi otomatis saat mengetik.'
            : 'Isi kata, fonetik/IPA (opsional), jenis kata (opsional), dan arti bahasa Indonesia.'
        }
        onClose={resetForm}
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">
              {selectedLang === 'ja' ? 'Kata (Jepang)' : 'Kata / Frasa'}
            </label>
            <input
              required
              value={form.word}
              onChange={(e) => {
                const nextWord = e.target.value
                setForm({
                  ...form,
                  word: nextWord,
                  script:
                    selectedLang === 'ja'
                      ? editingId
                        ? form.script
                        : detectJapaneseScript(nextWord)
                      : form.script,
                })
              }}
              placeholder={selectedLang === 'ja' ? 'さくら / パン / 日本' : 'apple / good morning'}
              className={`${inputCls} ${selectedLang === 'ja' ? 'font-jp-serif' : ''}`}
            />
          </div>
          {selectedLang === 'ja' ? (
            <>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">Jenis Aksara</label>
                <select
                  value={form.script}
                  onChange={(e) => setForm({ ...form, script: e.target.value as JapaneseScript })}
                  className={inputCls}
                >
                  {JAPANESE_SCRIPTS.map((s) => (
                    <option key={s} value={s}>
                      {SCRIPT_META[s].label} — {SCRIPT_META[s].desc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">Romaji</label>
                <input
                  required
                  value={form.romaji}
                  onChange={(e) => setForm({ ...form, romaji: e.target.value })}
                  placeholder="sakura"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2 rounded-2xl bg-[#fff4f5] border border-[#f0dce0] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-[#2b171b]">
                    Bantuan Isi Kanji &amp; Furigana Otomatis
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={singleKanjiModel}
                      disabled={singleKanjiLoading}
                      onChange={(e) => setSingleKanjiModel(e.target.value)}
                      aria-label="Pilih sumber bantuan Kanji"
                      className="rounded-full border border-[#e7cdd2] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2b171b] outline-none"
                    >
                      {aiModelChoices.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={singleKanjiLoading || !form.word.trim()}
                      onClick={() => void handleSingleWordKanjiAi()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-3.5 py-1 text-[11px] font-bold text-white hover:bg-[#004a47] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {singleKanjiLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Languages className="w-3 h-3" />
                      )}
                      {singleKanjiLoading ? 'Mengisi...' : 'Bantu Isi Kanji & Furigana'}
                    </button>
                  </div>
                </div>
                {singleKanjiMsg && (
                  <p
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
                      singleKanjiMsg.tone === 'error'
                        ? 'bg-red-50 text-red-800 border border-red-200'
                        : singleKanjiMsg.tone === 'busy'
                          ? 'bg-amber-50 text-amber-900 border border-amber-200'
                          : 'bg-[#005e5a]/10 text-[#004441] border border-[#005e5a]/20'
                    }`}
                  >
                    {singleKanjiMsg.msg}
                  </p>
                )}
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">
                  Bentuk Kanji (opsional)
                </label>
                <input
                  value={form.kanji}
                  onChange={(e) => setForm({ ...form, kanji: e.target.value })}
                  placeholder="桜 / 雨 / 食べる"
                  className={`${inputCls} font-jp-serif`}
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-[11px] font-semibold text-[#6f4e56]">
                  Furigana di Atas Kanji (opsional — format: 食[た]べる atau あめ)
                </label>
                <input
                  value={form.furigana}
                  onChange={(e) => setForm({ ...form, furigana: e.target.value })}
                  placeholder="桜[さくら] / 雨[あめ] / 食[た]べる"
                  className={`${inputCls} font-jp-serif`}
                />
                {(form.kanji.trim() || form.furigana.trim()) && (
                  <div className="rounded-xl bg-[#fff8f7] border border-[#f0dce0] px-3 py-2 flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                      Pratinjau:
                    </span>
                    <FuriganaText
                      text={form.kanji.trim() || form.word.trim()}
                      furigana={form.furigana.trim() || form.word.trim()}
                      className="font-jp-serif text-lg font-bold text-[#2b171b]"
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">Fonetik / IPA (opsional)</label>
                <input
                  value={form.phonetic}
                  onChange={(e) => setForm({ ...form, phonetic: e.target.value })}
                  placeholder="/ˈæp.əl/"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">Jenis Kata (opsional)</label>
                <input
                  value={form.wordType}
                  onChange={(e) => setForm({ ...form, wordType: e.target.value })}
                  placeholder="noun / verb / adjective"
                  className={inputCls}
                />
              </div>
            </>
          )}
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Arti Indonesia</label>
            <input
              required
              value={form.meaningId}
              onChange={(e) => setForm({ ...form, meaningId: e.target.value })}
              placeholder="Bunga sakura"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Kategori</label>
            <select
              value={customCategoryMode ? '__custom__' : form.category}
              onChange={(e) => {
                if (e.target.value === '__custom__') {
                  setCustomCategoryMode(true)
                  setForm({ ...form, category: '' })
                } else {
                  setCustomCategoryMode(false)
                  setForm({ ...form, category: e.target.value })
                }
              }}
              className={inputCls}
            >
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__custom__">+ Tambah Kategori Baru...</option>
            </select>
            {customCategoryMode && (
              <input
                required
                autoFocus
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Ketik nama kategori baru (mis. Alam)"
                className={`${inputCls} mt-2`}
              />
            )}
          </div>
          {selectedLang === 'ja' && (
            <div>
              <label className="text-[11px] font-semibold text-[#6f4e56]">Pecahan (opsional, pisah koma)</label>
              <input
                value={form.chars}
                onChange={(e) => setForm({ ...form, chars: e.target.value })}
                placeholder="さ,く,ら"
                className={inputCls}
              />
            </div>
          )}
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Level Bahasa</label>
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: Number(e.target.value) || 1 })}
              className={inputCls}
            >
              {wordLevelOptions.map((lv) => (
                <option key={lv.sortOrder} value={lv.sortOrder}>
                  {lv.code} {lv.name ? `— ${lv.name}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Urutan</label>
            <input
              type="number"
              min={1}
              value={form.order}
              onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={resetForm} className={btnSoft}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              {editingId ? 'Simpan Perubahan' : 'Tambahkan Kosakata'}
            </button>
          </div>
        </form>
      </AdminModal>

      <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
            <tr>
              {showWordBatchCheckbox && (
                <th className="pl-4 pr-1 py-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua kosakata di halaman ini"
                    checked={allWordsOnPageSelected}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedWordIds(rows.map((r) => r.id))
                      } else {
                        setSelectedWordIds([])
                      }
                    }}
                  />
                </th>
              )}
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Kata</th>
              {selectedLang === 'ja' && <th className="px-4 py-3">Kanji</th>}
              <th className="px-4 py-3">{selectedLang === 'ja' ? 'Romaji' : 'Fonetik / IPA'}</th>
              <th className="px-4 py-3">Arti</th>
              <th className="px-4 py-3">{selectedLang === 'ja' ? 'Aksara' : 'Jenis Kata'}</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Level</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f5e6e9]">
            {loading ? (
              <tr>
                <td colSpan={wordsColSpan} className="px-4 py-4">
                  <JapanLoading message="Memuat daftar kosakata..." />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={wordsColSpan} className="px-4 py-10 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#6f4e56]">
                    {q.trim() || categoryFilter || levelFilter || scriptFilter || kanjiFilter
                      ? 'Tidak ada kosakata yang cocok dengan filter.'
                      : 'Belum ada data kosakata untuk bahasa ini.'}
                  </p>
                  {(q.trim() || categoryFilter || levelFilter || scriptFilter || kanjiFilter) && (
                    <button
                      type="button"
                      onClick={() => {
                        setQ('')
                        setCategoryFilter('')
                        setLevelFilter('')
                        setScriptFilter('')
                        setKanjiFilter('')
                        setPage(1)
                      }}
                      className={btnSoft}
                    >
                      Reset Filter
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#fdf8f9]">
                  {showWordBatchCheckbox && (
                    <td className="pl-4 pr-1 py-2.5 w-8">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${r.word}`}
                        checked={selectedWordIds.includes(r.id)}
                        onChange={(e) => {
                          setSelectedWordIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, r.id]))
                              : prev.filter((id) => id !== r.id),
                          )
                        }}
                      />
                    </td>
                  )}
                  <td className="px-4 py-2.5 tabular-nums text-[#6f4e56]">{r.order}</td>
                  <td className="px-4 py-2.5 font-jp-serif text-base font-bold text-[#9e2431]">
                    {r.word}
                  </td>
                  {selectedLang === 'ja' && (
                    <td className="px-4 py-2.5 font-jp-serif text-base font-bold text-[#2b171b]">
                      {r.kanji || r.furigana ? (
                        <FuriganaText
                          text={r.kanji || r.word}
                          furigana={r.furigana || r.word}
                          className="font-bold text-[#2b171b]"
                        />
                      ) : (
                        <span className="text-xs font-normal text-[#9a737c]">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-2.5 font-semibold">
                    {selectedLang === 'ja' ? r.romaji : r.phonetic || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-[#2b171b]">{r.meaningId}</td>
                  <td className="px-4 py-2.5">
                    {selectedLang === 'ja' ? (
                      <ScriptBadge script={r.script} />
                    ) : (
                      <span className="text-[#6f4e56]">{r.wordType || '—'}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-full bg-[#f4e4e7] px-2 py-0.5 text-[11px] font-semibold">
                      {r.category}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-full bg-[#e6f3f2] text-[#004441] px-2 py-0.5 text-[11px] font-bold">
                      {formatProficiencyLevel(r.level ?? 1, selectedLang, langLevels)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    {Boolean(langPermissions?.canEditLanguage) ? (
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(r.id)
                            setCustomCategoryMode(false)
                            setSingleKanjiMsg(null)
                            setForm({
                              word: r.word,
                              kanji: r.kanji || '',
                              furigana: r.furigana || '',
                              chars: r.chars.join(', '),
                              romaji: r.romaji,
                              phonetic: r.phonetic || '',
                              wordType: r.wordType || '',
                              meaningId: r.meaningId,
                              category: r.category,
                              script: r.script || 'hiragana',
                              level: r.level ?? 1,
                              order: r.order,
                            })
                            setModalOpen(true)
                          }}
                          className={btnSoft}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <span
                          title="Akses hanya lihat (Read Only)"
                          className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                        >
                          <Lock className="w-3 h-3" />
                          Lihat Saja
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination
        page={page}
        totalPages={totalPages}
        total={total}
        limit={limit}
        loading={loading}
        onPageChange={setPage}
        onLimitChange={(n) => {
          setLimit(n)
          setPage(1)
        }}
      />
        </>
      )}
      <BatchAiReviewModal
        open={batchKanjiOpen}
        mode="words"
        languageCode={selectedLang}
        items={rows.filter((r) => selectedWordIds.includes(r.id))}
        onClose={() => setBatchKanjiOpen(false)}
        onSaved={() => {
          setSelectedWordIds([])
          load()
        }}
        onNotify={onNotify}
      />
      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        languageId={languages.find((l) => l.code === selectedLang)?.id}
        langCode={selectedLang}
        languageName={languages.find((l) => l.code === selectedLang)?.name ?? selectedLang.toUpperCase()}
        defaultScope="full_language"
        onNotify={onNotify}
      />
    </div>
  )
}

export function LevelsAndStagesTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onOpenCurriculum,
}: LangTabProps) {
  const confirm = useAdminConfirm()
  const [stages, setStages] = useState<GameStageRow[]>([])
  const [levels, setLevels] = useState<GameLevelRow[]>([])
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableScripts, setAvailableScripts] = useState<JapaneseScript[]>([])
  const [availableCurriculumLevels, setAvailableCurriculumLevels] = useState<
    Array<{ id: string; code: string; name: string }>
  >([])
  const [availableCurriculumUnits, setAvailableCurriculumUnits] = useState<
    Array<{ id: string; levelId: string; title: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [editingStageId, setEditingStageId] = useState<number | null>(null)
  const [stageForm, setStageForm] = useState({
    id: 1,
    type: 'learn',
    title: '',
    subtitle: '',
    groups: [] as string[],
    scripts: [] as string[],
    levelId: '',
    curriculumUnitId: '',
    questionCount: 5,
    order: 1,
  })
  const [editingLevelNo, setEditingLevelNo] = useState<number | null>(null)
  const [levelForm, setLevelForm] = useState({
    level: 1,
    jpTitle: '',
    title: '',
    subtitle: '',
    questionCount: 10,
    timePerQuestion: 15,
    minScore: 500,
    requireZeroMistakes: false,
  })

  const load = useCallback(async () => {
    setLoading(true)
    const [sRes, lRes] = await Promise.all([
      fetch(`/api/admin/stages?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()),
      fetch(`/api/admin/levels?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()),
    ])
    if (sRes.ok) {
      if (sRes.permissions) setLangPermissions(sRes.permissions)
      const nextStages: GameStageRow[] = sRes.data ?? []
      setStages(nextStages)
      setAvailableGroups(sRes.availableGroups ?? [])
      setAvailableScripts(sRes.availableScripts ?? [])
      setAvailableCurriculumLevels(sRes.availableLevels ?? [])
      setAvailableCurriculumUnits(sRes.availableCurriculumUnits ?? [])
      const nextStageId = nextStages.reduce((m, s) => Math.max(m, s.id), 0) + 1
      const nextOrder = nextStages.reduce((m, s) => Math.max(m, s.order), 0) + 1
      setStageForm((prev) =>
        editingStageId === null ? { ...prev, id: nextStageId, order: nextOrder } : prev,
      )
    }
    if (lRes.ok) {
      const nextLevels: GameLevelRow[] = lRes.data ?? []
      setLevels(nextLevels)
      const nextLvl = nextLevels.reduce((m, l) => Math.max(m, l.level), 0) + 1
      setLevelForm((prev) => (editingLevelNo === null ? { ...prev, level: nextLvl } : prev))
    }
    setLoading(false)
  }, [editingStageId, editingLevelNo, selectedLang])

  useEffect(() => {
    load()
  }, [load])

  const toggleGroup = (g: string) => {
    setStageForm((prev) => ({
      ...prev,
      groups: prev.groups.includes(g) ? prev.groups.filter((x) => x !== g) : [...prev.groups, g],
    }))
  }

  const toggleStageScript = (sc: string) => {
    setStageForm((prev) => ({
      ...prev,
      scripts: prev.scripts.includes(sc) ? prev.scripts.filter((x) => x !== sc) : [...prev.scripts, sc],
    }))
  }

  const saveStage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (stageForm.groups.length === 0) {
      onNotify('Pilih minimal 1 grup huruf untuk stage ini.', true)
      return
    }
    const res = await fetch('/api/admin/stages', {
      method: editingStageId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingStageId ? stageForm : { ...stageForm, lang: selectedLang }),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingStageId ? 'Stage diperbarui.' : 'Stage ditambahkan.')
      setEditingStageId(null)
      setStageForm({ id: stages.length + 2, type: 'learn', title: '', subtitle: '', groups: [], scripts: [], levelId: '', curriculumUnitId: '', questionCount: 5, order: stages.length + 2 })
      load()
    } else onNotify(json.message || 'Gagal menyimpan stage.', true)
  }

  const deleteStage = async (s: GameStageRow) => {
    const ok = await confirm({
      title: 'Hapus Stage',
      message: `Hapus Stage #${s.id} "${s.title}"?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/stages?id=${encodeURIComponent(String(s.id))}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(`Stage #${s.id} dihapus.`)
      if (editingStageId === s.id) setEditingStageId(null)
      load()
    } else onNotify(json.message || 'Gagal menghapus stage.', true)
  }

  const moveStage = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= stages.length) return
    const a = stages[index]
    const b = stages[targetIdx]
    const resA = await fetch('/api/admin/stages', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id, order: b.order === a.order ? targetIdx + 1 : b.order }),
    })
    const resB = await fetch('/api/admin/stages', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: b.id, order: a.order === b.order ? index + 1 : a.order }),
    })
    if (resA.ok && resB.ok) {
      onNotify('Urutan stage diperbarui.')
      load()
    } else onNotify('Gagal mengubah urutan stage.', true)
  }

  const saveLevel = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/levels', {
      method: editingLevelNo ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...levelForm, lang: selectedLang }),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingLevelNo ? 'Level diperbarui.' : 'Level ditambahkan.')
      setEditingLevelNo(null)
      setLevelForm({ level: levels.length + 2, jpTitle: '', title: '', subtitle: '', questionCount: 10, timePerQuestion: 15, minScore: 500, requireZeroMistakes: false })
      load()
    } else onNotify(json.message || 'Gagal menyimpan level.', true)
  }

  const deleteLevel = async (l: GameLevelRow) => {
    const ok = await confirm({
      title: 'Hapus Level',
      message: `Hapus Level ${l.level} "${l.title}"?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/levels?level=${encodeURIComponent(String(l.level))}&lang=${encodeURIComponent(selectedLang)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(`Level ${l.level} dihapus.`)
      if (editingLevelNo === l.level) setEditingLevelNo(null)
      load()
    } else onNotify(json.message || 'Gagal menghapus level.', true)
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#f0dce0] bg-white p-6">
        <JapanLoading message="Memuat level & stage..." />
      </div>
    )
  }

  const groupSet = new Set(availableGroups)
  const activeLangName =
    languages.find((l) => l.code === selectedLang)?.name || selectedLang.toUpperCase()
  const canEdit = Boolean(langPermissions?.canEditLanguage)

  return (
    <div className="space-y-8">
      <BankLanguageHeader
        languages={languages}
        selectedLang={selectedLang}
        onSelectLang={onSelectLang}
        onOpenCurriculum={onOpenCurriculum}
      />
      {!canEdit && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin untuk mengubah aturan kuis atau stage pada bahasa ini.
          </span>
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className="rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
          >
            Minta Akses Edit
          </button>
        </div>
      )}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold text-[#2b171b]">Konfigurasi Level Utama ({levels.length})</h3>
          <p className="text-xs text-[#6f4e56]">
            Atur jumlah soal, waktu per soal, skor minimal, dan syarat 0 salah — langsung aktif di web &amp; aplikasi mobile.
          </p>
        </div>
        {canEdit && (
        <form onSubmit={saveLevel} className="rounded-2xl border border-[#f0dce0] bg-white p-4 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">No. Level</label>
            <input type="number" min={1} required disabled={editingLevelNo !== null} value={levelForm.level} onChange={(e) => setLevelForm({ ...levelForm, level: Number(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">
              {selectedLang === 'ja' ? 'Judul JP' : 'Sublabel'}
            </label>
            <input
              value={levelForm.jpTitle}
              onChange={(e) => setLevelForm({ ...levelForm, jpTitle: e.target.value })}
              placeholder={selectedLang === 'ja' ? '第一幕・文字' : 'Opsional'}
              className={`${inputCls} ${selectedLang === 'ja' ? 'font-jp-serif' : ''}`}
            />
          </div>
          <div className="col-span-2 sm:col-span-2">
            <label className="text-[10px] font-bold text-[#6f4e56]">Judul Level</label>
            <input required value={levelForm.title} onChange={(e) => setLevelForm({ ...levelForm, title: e.target.value })} placeholder="Level 4: Tantangan Dakuten" className={inputCls} />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Jumlah Soal</label>
            <input type="number" min={1} value={levelForm.questionCount} onChange={(e) => setLevelForm({ ...levelForm, questionCount: Number(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Detik / Soal</label>
            <input type="number" min={5} value={levelForm.timePerQuestion} onChange={(e) => setLevelForm({ ...levelForm, timePerQuestion: Number(e.target.value) })} className={inputCls} />
          </div>
          <div className="col-span-2 sm:col-span-3">
            <label className="text-[10px] font-bold text-[#6f4e56]">Subjudul / Deskripsi</label>
            <input value={levelForm.subtitle} onChange={(e) => setLevelForm({ ...levelForm, subtitle: e.target.value })} placeholder="Deskripsi singkat aturan level..." className={inputCls} />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Skor Minimal</label>
            <input type="number" min={0} value={levelForm.minScore} onChange={(e) => setLevelForm({ ...levelForm, minScore: Number(e.target.value) })} className={inputCls} />
          </div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[#6f4e56] pb-2 cursor-pointer">
            <input type="checkbox" checked={levelForm.requireZeroMistakes} onChange={(e) => setLevelForm({ ...levelForm, requireZeroMistakes: e.target.checked })} />
            Wajib 0 Salah
          </label>
          <div className="col-span-2 sm:col-span-1 flex gap-1.5">
            <button type="submit" className={`${btnPrimary} flex-1`}>
              {editingLevelNo ? 'Simpan' : 'Tambah'}
            </button>
            {editingLevelNo && (
              <button type="button" onClick={() => { setEditingLevelNo(null); setLevelForm({ level: levels.reduce((m, l) => Math.max(m, l.level), 0) + 1, jpTitle: '', title: '', subtitle: '', questionCount: 10, timePerQuestion: 15, minScore: 500, requireZeroMistakes: false }) }} className={btnSoft}>
                Batal
              </button>
            )}
          </div>
        </form>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {loading ? (
            <div className="md:col-span-3 rounded-2xl border border-[#f0dce0] bg-white p-6">
              <JapanLoading message="Memuat daftar level..." />
            </div>
          ) : levels.length === 0 ? (
            <div className="md:col-span-3 rounded-2xl border border-dashed border-[#e7cdd2] bg-white p-8 text-center text-xs font-semibold text-[#6f4e56]">
              Belum ada level untuk bahasa ini. Tambahkan level melalui form di atas.
            </div>
          ) : (
            levels.map((l) => (
            <div key={l.level} className="rounded-2xl border border-[#f0dce0] bg-white p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#9e2431]">Level {l.level} • {l.jpTitle}</p>
                <p className="font-bold text-[#2b171b]">{l.title}</p>
                <p className="text-xs text-[#6f4e56]">{l.subtitle}</p>
                <p className="mt-2 text-[11px] text-[#6f4e56] tabular-nums">
                  {l.questionCount} soal • {l.timePerQuestion}s • Min {l.minScore} {l.requireZeroMistakes ? '• 0 salah' : ''}
                </p>
              </div>
              {canEdit && (
              <div className="flex justify-end gap-1.5">
                <button type="button" onClick={() => { setEditingLevelNo(l.level); setLevelForm({ ...l }) }} className={btnSoft}>
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteLevel(l)}
                  title="Hapus Level"
                  className="inline-flex items-center justify-center rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              )}
            </div>
            ))
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="text-base font-bold text-[#2b171b]">Stage Level 1 &amp; KotoBlade ({stages.length})</h3>
          <p className="text-xs text-[#6f4e56]">
            Dipakai secara dinamis oleh Level 1 (Tebak Huruf Bertahap) dan stage KotoBlade RPG.
          </p>
        </div>
        {canEdit && (
        <form onSubmit={saveStage} className="rounded-2xl border border-[#f0dce0] bg-white p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">ID Stage</label>
              <input type="number" min={1} required disabled={editingStageId !== null} value={stageForm.id} onChange={(e) => setStageForm({ ...stageForm, id: Number(e.target.value) })} className={inputCls} />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Urutan</label>
              <input type="number" min={1} required value={stageForm.order} onChange={(e) => setStageForm({ ...stageForm, order: Number(e.target.value) })} className={inputCls} />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Tipe</label>
              <select value={stageForm.type} onChange={(e) => setStageForm({ ...stageForm, type: e.target.value })} className={inputCls}>
                <option value="learn">learn (Belajar)</option>
                <option value="review">review (Mengingat)</option>
                <option value="boss">boss (Ujian)</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-[10px] font-bold text-[#6f4e56]">Judul Stage</label>
              <input required value={stageForm.title} onChange={(e) => setStageForm({ ...stageForm, title: e.target.value })} placeholder="Bagian 7: Dakuten G" className={inputCls} />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Jumlah Soal</label>
              <input type="number" min={1} value={stageForm.questionCount} onChange={(e) => setStageForm({ ...stageForm, questionCount: Number(e.target.value) })} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="text-[10px] font-bold text-[#6f4e56]">Subjudul</label>
              <input value={stageForm.subtitle} onChange={(e) => setStageForm({ ...stageForm, subtitle: e.target.value })} placeholder="Fokus huruf yang diujikan..." className={inputCls} />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <button type="submit" className={`${btnPrimary} flex-1`}>
                <Plus className="w-3.5 h-3.5" />
                {editingStageId ? 'Simpan Stage' : 'Tambah Stage'}
              </button>
              {editingStageId && (
                <button type="button" onClick={() => { setEditingStageId(null); setStageForm({ id: stages.reduce((m, s) => Math.max(m, s.id), 0) + 1, type: 'learn', title: '', subtitle: '', groups: [], scripts: [], levelId: '', curriculumUnitId: '', questionCount: 5, order: stages.reduce((m, s) => Math.max(m, s.order), 0) + 1 }) }} className={btnSoft}>
                  Batal
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">
                Jenjang (Level) — {activeLangName}
              </label>
              <select
                disabled={availableCurriculumLevels.length === 0}
                value={stageForm.levelId}
                onChange={(e) =>
                  setStageForm({ ...stageForm, levelId: e.target.value, curriculumUnitId: '' })
                }
                className={inputCls}
              >
                <option value="">
                  {availableCurriculumLevels.length === 0
                    ? `-- Belum ada jenjang di Kurikulum ${selectedLang.toUpperCase()} --`
                    : '-- Belum dipetakan ke Jenjang --'}
                </option>
                {availableCurriculumLevels.map((lv) => (
                  <option key={lv.id} value={lv.id}>
                    {lv.code} — {lv.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Unit Kurikulum</label>
              <select
                disabled={availableCurriculumLevels.length === 0}
                value={stageForm.curriculumUnitId}
                onChange={(e) => setStageForm({ ...stageForm, curriculumUnitId: e.target.value })}
                className={inputCls}
              >
                <option value="">
                  {availableCurriculumLevels.length === 0
                    ? '-- Atur Kurikulum terlebih dahulu --'
                    : '-- Pilih Unit --'}
                </option>
                {availableCurriculumUnits
                  .filter((cu) => !stageForm.levelId || cu.levelId === stageForm.levelId)
                  .map((cu) => (
                    <option key={cu.id} value={cu.id}>
                      {cu.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {availableScripts.length > 1 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                  Aksara Stage ({stageForm.scripts.length === 0 ? 'Semua aksara' : `${stageForm.scripts.length} dipilih`})
                </p>
                {stageForm.scripts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStageForm((prev) => ({ ...prev, scripts: [] }))}
                    className="text-[10px] font-bold text-[#9e2431] hover:underline cursor-pointer"
                  >
                    Semua Aksara
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableScripts.map((sc) => {
                  const selected = stageForm.scripts.includes(sc)
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => toggleStageScript(sc)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                        selected
                          ? 'bg-[#251818] text-white'
                          : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0d3d9]'
                      }`}
                    >
                      {SCRIPT_META[sc].label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
              Pilih Grup Huruf ({stageForm.groups.length} dipilih)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {availableGroups.map((g) => {
                const selected = stageForm.groups.includes(g)
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGroup(g)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      selected
                        ? 'bg-[#9e2431] text-white'
                        : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0d3d9]'
                    }`}
                  >
                    {g}
                  </button>
                )
              })}
            </div>
          </div>
        </form>
        )}

        <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Urut / ID</th>
                <th className="px-4 py-3">Judul</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3">Grup</th>
                <th className="px-4 py-3 text-right">Soal</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f5e6e9]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-4">
                    <JapanLoading message="Memuat daftar stage..." />
                  </td>
                </tr>
              ) : stages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs font-semibold text-[#6f4e56]">
                    Belum ada stage untuk bahasa ini. Tambahkan stage melalui form di atas.
                  </td>
                </tr>
              ) : (
                stages.map((s, idx) => {
                const invalidGroups = s.groups.filter((g) => groupSet.size > 0 && !groupSet.has(g))
                return (
                  <tr key={s.id} className="hover:bg-[#fdf8f9]">
                    <td className="px-4 py-2.5 font-bold tabular-nums whitespace-nowrap">
                      <span className="text-[#9e2431]">#{s.order}</span>{' '}
                      <span className="text-[11px] text-[#6f4e56]">(id {s.id})</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-bold text-[#2b171b]">{s.title}</p>
                      <p className="text-[11px] text-[#6f4e56]">{s.subtitle}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-full bg-[#f4e4e7] px-2 py-0.5 text-[11px] font-semibold">
                        {s.type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[#6f4e56]">
                      <div className="flex flex-wrap items-center gap-1">
                        {(s.scripts ?? []).length > 0 ? (
                          (s.scripts ?? []).map((sc) => {
                            const meta = SCRIPT_META[sc as JapaneseScript]
                            return (
                              <span
                                key={sc}
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                  meta?.badgeCls ?? 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                {meta?.label ?? sc}
                              </span>
                            )
                          })
                        ) : availableScripts.length > 1 ? (
                          <span className="rounded-full bg-[#f4e4e7] px-1.5 py-0.5 text-[10px] font-semibold text-[#6f4e56]">
                            Semua
                          </span>
                        ) : null}
                        <span>{s.groups.join(', ')}</span>
                      </div>
                      {invalidGroups.length > 0 && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          Grup tak cocok: {invalidGroups.join(',')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{s.questionCount}</td>
                    <td className="px-4 py-2.5">
                      {canEdit ? (
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveStage(idx, -1)}
                          title="Geser Naik"
                          className={`${btnSoft} disabled:opacity-30`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === stages.length - 1}
                          onClick={() => moveStage(idx, 1)}
                          title="Geser Turun"
                          className={`${btnSoft} disabled:opacity-30`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStageId(s.id)
                            setStageForm({
                              ...s,
                              groups: [...s.groups],
                              scripts: [...(s.scripts ?? [])],
                              levelId: s.levelId ?? '',
                              curriculumUnitId: s.curriculumUnitId ?? '',
                            })
                          }}
                          className={btnSoft}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStage(s)}
                          title="Hapus Stage"
                          className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      ) : (
                        <div className="flex justify-end">
                          <span
                            title="Akses hanya lihat (Read Only)"
                            className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                          >
                            <Lock className="w-3 h-3" />
                            Lihat Saja
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })
              )}
            </tbody>
          </table>
        </div>
      </section>
      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        langCode={selectedLang}
        languageName={activeLangName}
        defaultScope="full_language"
        onNotify={onNotify}
      />
    </div>
  )
}

export function SentencesTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onOpenCurriculum,
}: LangTabProps) {
  const confirm = useAdminConfirm()
  const [rows, setRows] = useState<ReadingSentenceRow[]>([])
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [q, setQ] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [scriptFilter, setScriptFilter] = useState('')
  const [hintFilter, setHintFilter] = useState('')
  const [selectedSentenceIds, setSelectedSentenceIds] = useState<string[]>([])
  const [batchSentenceOpen, setBatchSentenceOpen] = useState(false)
  const [langLevels, setLangLevels] = useState<LanguageLevelOption[]>([])
  const [levelsLoaded, setLevelsLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    sentence: '',
    kanjiSentence: '',
    furigana: '',
    wordHints: [] as WordHintEntry[],
    romaji: '',
    phonetic: '',
    meaningId: '',
    script: 'hiragana' as JapaneseScript,
    level: 1,
    order: 1,
  })

  const sentenceLevelOptions = resolveLanguageLevelOptions(selectedLang, langLevels)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ lang: selectedLang, page: String(page), limit: String(limit) })
    if (q.trim()) params.set('q', q.trim())
    if (levelFilter) params.set('level', levelFilter)
    if (scriptFilter) params.set('script', scriptFilter)
    if (hintFilter) params.set('hints', hintFilter)
    const [res, lvRes] = await Promise.all([
      fetch(`/api/admin/sentences?${params.toString()}`),
      fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()).catch(() => null),
    ])
    const json = await res.json()
    if (lvRes?.ok && Array.isArray(lvRes.data)) {
      setLangLevels(lvRes.data)
      setLevelsLoaded(true)
    }
    if (json.ok) {
      setRows(json.data ?? [])
      if (json.permissions) setLangPermissions(json.permissions)
      setTotal(json.total ?? (json.data?.length ?? 0))
      setTotalPages(json.totalPages ?? 1)
    } else onNotify(json.message || 'Gagal memuat kalimat.', true)
    setLoading(false)
  }, [page, limit, q, levelFilter, scriptFilter, hintFilter, onNotify, selectedLang])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setSelectedSentenceIds([])
  }, [page, limit, q, levelFilter, scriptFilter, hintFilter, selectedLang])

  const closeModal = () => {
    setModalOpen(false)
    setEditingId(null)
    setForm({ sentence: '', kanjiSentence: '', furigana: '', wordHints: [], romaji: '', phonetic: '', meaningId: '', script: 'hiragana', level: 1, order: total + 1 })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/sentences', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : { ...form, lang: selectedLang }),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingId ? 'Kalimat diperbarui.' : 'Kalimat ditambahkan.')
      closeModal()
      load()
    } else onNotify(json.message || 'Gagal menyimpan kalimat.', true)
  }

  const handleDelete = async (r: ReadingSentenceRow) => {
    const ok = await confirm({
      title: 'Hapus Kalimat Baca',
      message: `Hapus kalimat "${r.sentence}"?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/sentences?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.ok) {
      onNotify('Kalimat dihapus.')
      load()
    } else onNotify(json.message || 'Gagal menghapus.', true)
  }

  const sentencesLangName =
    languages.find((l) => l.code === selectedLang)?.name || selectedLang.toUpperCase()
  const sentencesHasCurriculum = !levelsLoaded || langLevels.length > 0
  const canEditSentences = Boolean(langPermissions?.canEditLanguage)
  const allSentencesOnPageSelected =
    rows.length > 0 && rows.every((r) => selectedSentenceIds.includes(r.id))
  const sentencesColSpan = (selectedLang === 'ja' ? 8 : 6) + (canEditSentences ? 1 : 0)

  return (
    <div className="space-y-4">
      <BankLanguageHeader
        languages={languages}
        selectedLang={selectedLang}
        onSelectLang={onSelectLang}
        onOpenCurriculum={onOpenCurriculum}
      />

      {levelsLoaded && !sentencesHasCurriculum && rows.length === 0 ? (
        <NoCurriculumEmptyState
          langLabel={sentencesLangName}
          bankName="Kalimat Baca"
          onOpenCurriculum={onOpenCurriculum}
        />
      ) : (
        <>
          {levelsLoaded && !sentencesHasCurriculum && rows.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                <strong>{sentencesLangName}</strong> belum memiliki jenjang Kurikulum. Atur Kurikulum terlebih dahulu sebelum menambah kalimat baru.
              </span>
              {onOpenCurriculum && (
                <button type="button" onClick={onOpenCurriculum} className="font-bold underline cursor-pointer">
                  Buka Kurikulum →
                </button>
              )}
            </div>
          )}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#9a737c] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
            placeholder="Cari kalimat, romaji, atau arti..."
            className={`${inputCls} pl-9`}
          />
        </div>
        {selectedLang === 'ja' && (
          <select
            value={scriptFilter}
            onChange={(e) => {
              setScriptFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
          >
            <option value="">Semua Aksara</option>
            {JAPANESE_SCRIPTS.map((s) => (
              <option key={s} value={s}>
                {SCRIPT_META[s].label}
              </option>
            ))}
          </select>
        )}
        <select
          value={levelFilter}
          onChange={(e) => {
            setLevelFilter(e.target.value)
            setPage(1)
          }}
          className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
        >
          <option value="">Semua Level</option>
          {sentenceLevelOptions.map((lv) => (
            <option key={lv.sortOrder} value={String(lv.sortOrder)}>
              {lv.code}
            </option>
          ))}
        </select>
        <select
          value={hintFilter}
          onChange={(e) => {
            setHintFilter(e.target.value)
            setPage(1)
          }}
          className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b]"
        >
          <option value="">Semua Hint</option>
          <option value="filled">Sudah ada Hint</option>
          <option value="empty">Belum ada Hint</option>
        </select>
        {Boolean(langPermissions?.canEditLanguage) ? (
          <button
            type="button"
            disabled={levelsLoaded && !sentencesHasCurriculum}
            title={
              levelsLoaded && !sentencesHasCurriculum
                ? 'Atur jenjang Kurikulum bahasa ini terlebih dahulu'
                : undefined
            }
            onClick={() => {
              setEditingId(null)
              setForm({
                sentence: '',
                kanjiSentence: '',
                furigana: '',
                wordHints: [],
                romaji: '',
                phonetic: '',
                meaningId: '',
                script: (scriptFilter as JapaneseScript) || 'hiragana',
                level: sentenceLevelOptions[0]?.sortOrder ?? 1,
                order: total + 1,
              })
              setModalOpen(true)
            }}
            className={btnPrimary}
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Kalimat
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className={btnPrimary}
          >
            Minta Akses Edit
          </button>
        )}
      </div>

      {canEditSentences && selectedSentenceIds.length > 0 && (
        <div className="rounded-2xl bg-[#005e5a]/8 border border-[#005e5a]/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#004441]">
            {selectedSentenceIds.length} kalimat dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBatchSentenceOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#004a47] cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              Isi Arti Per Kata Otomatis ({selectedSentenceIds.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedSentenceIds([])}
              className="rounded-full bg-white border border-[#e7cdd2] px-3 py-1.5 text-xs font-semibold text-[#6f4e56] hover:text-[#2b171b] cursor-pointer"
            >
              Batal Pilih
            </button>
          </div>
        </div>
      )}

      {langPermissions && !langPermissions.canEditLanguage && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin edit bank kalimat baca pada bahasa ini.
          </span>
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className="rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
          >
            Minta Akses Edit
          </button>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingId ? 'Edit Kalimat Baca' : 'Tambah Kalimat Baca Baru'}
        subtitle="Pisahkan tiap kata dengan spasi agar otomatis bisa dipakai di game Susun Kalimat."
        onClose={closeModal}
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-[#6f4e56]">
              {selectedLang === 'ja' ? 'Kalimat Jepang (pisahkan spasi)' : 'Kalimat (pisahkan spasi)'}
            </label>
            <input
              required
              value={form.sentence}
              onChange={(e) => {
                const nextSentence = e.target.value
                setForm({
                  ...form,
                  sentence: nextSentence,
                  script:
                    selectedLang === 'ja'
                      ? editingId
                        ? form.script
                        : detectJapaneseScript(nextSentence)
                      : form.script,
                })
              }}
              placeholder={
                selectedLang === 'ja'
                  ? 'わたし は がくせい です / わたし は コーヒー を のみます'
                  : 'I am a student'
              }
              className={`${inputCls} ${selectedLang === 'ja' ? 'font-jp-serif' : ''}`}
            />
          </div>
          {selectedLang === 'ja' ? (
            <>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">Jenis Aksara</label>
                <select
                  value={form.script}
                  onChange={(e) => setForm({ ...form, script: e.target.value as JapaneseScript })}
                  className={inputCls}
                >
                  {JAPANESE_SCRIPTS.map((s) => (
                    <option key={s} value={s}>
                      {SCRIPT_META[s].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#6f4e56]">Romaji</label>
                <input
                  required
                  value={form.romaji}
                  onChange={(e) => setForm({ ...form, romaji: e.target.value })}
                  placeholder="watashi wa gakusei desu"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold text-[#6f4e56]">
                  Kalimat Versi Kanji (opsional)
                </label>
                <input
                  value={form.kanjiSentence}
                  onChange={(e) => setForm({ ...form, kanjiSentence: e.target.value })}
                  placeholder="私 は 学生 です / 朝 ごはん を 食べます"
                  className={`${inputCls} font-jp-serif`}
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-[11px] font-semibold text-[#6f4e56]">
                  Furigana di Atas Kanji (opsional — format: 私[わたし] は 学生[がくせい] です)
                </label>
                <input
                  value={form.furigana}
                  onChange={(e) => setForm({ ...form, furigana: e.target.value })}
                  placeholder="私[わたし] は 学生[がくせい] です"
                  className={`${inputCls} font-jp-serif`}
                />
                {(form.kanjiSentence.trim() || form.furigana.trim()) && (
                  <div className="rounded-xl bg-[#fff8f7] border border-[#f0dce0] px-3 py-2 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                      Pratinjau:
                    </span>
                    <FuriganaText
                      text={form.kanjiSentence.trim() || form.sentence.trim()}
                      furigana={form.furigana.trim() || form.sentence.trim()}
                      className="font-jp-serif text-base font-bold text-[#2b171b]"
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-[#6f4e56]">Fonetik / IPA (opsional)</label>
              <input
                value={form.phonetic}
                onChange={(e) => setForm({ ...form, phonetic: e.target.value })}
                placeholder="/aɪ æm ə ˈstjuː.dənt/"
                className={inputCls}
              />
            </div>
          )}
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Arti Indonesia</label>
            <input
              required
              value={form.meaningId}
              onChange={(e) => setForm({ ...form, meaningId: e.target.value })}
              placeholder="Saya adalah pelajar"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Level Bahasa</label>
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: Number(e.target.value) || 1 })}
              className={inputCls}
            >
              {sentenceLevelOptions.map((lv) => (
                <option key={lv.sortOrder} value={lv.sortOrder}>
                  {lv.code} {lv.name ? `— ${lv.name}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6f4e56]">Urutan</label>
            <input
              type="number"
              min={1}
              value={form.order}
              onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <WordHintsEditor
            value={form.wordHints}
            onChange={(next) => setForm({ ...form, wordHints: next })}
            onAiKanjiSuggested={({ spacedSentence, kanjiSentence, furigana }) => {
              setForm((prev) => ({
                ...prev,
                sentence: spacedSentence || prev.sentence,
                kanjiSentence: prev.kanjiSentence.trim()
                  ? prev.kanjiSentence
                  : kanjiSentence || prev.kanjiSentence,
                furigana: prev.furigana.trim()
                  ? prev.furigana
                  : furigana || prev.furigana,
              }))
            }}
            sourceText={form.sentence}
            kanjiSourceText={form.kanjiSentence}
            meaningContext={form.meaningId}
            languageCode={selectedLang}
          />
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={btnSoft}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              {editingId ? 'Simpan Perubahan' : 'Tambahkan Kalimat'}
            </button>
          </div>
        </form>
      </AdminModal>

      <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
            <tr>
              {canEditSentences && (
                <th className="pl-4 pr-1 py-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua kalimat di halaman ini"
                    checked={allSentencesOnPageSelected}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedSentenceIds(rows.map((r) => r.id))
                      } else {
                        setSelectedSentenceIds([])
                      }
                    }}
                  />
                </th>
              )}
              <th className="px-4 py-3">Lv</th>
              <th className="px-4 py-3">Kalimat</th>
              {selectedLang === 'ja' && <th className="px-4 py-3">Kanji</th>}
              <th className="px-4 py-3">{selectedLang === 'ja' ? 'Romaji' : 'Fonetik / IPA'}</th>
              <th className="px-4 py-3">Arti</th>
              <th className="px-4 py-3">Hint</th>
              {selectedLang === 'ja' && <th className="px-4 py-3">Aksara</th>}
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f5e6e9]">
            {loading ? (
              <tr>
                <td colSpan={sentencesColSpan} className="px-4 py-4">
                  <JapanLoading message="Memuat kalimat baca..." />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={sentencesColSpan} className="px-4 py-10 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#6f4e56]">
                    {q.trim() || levelFilter || scriptFilter || hintFilter
                      ? 'Tidak ada kalimat yang cocok dengan filter.'
                      : 'Belum ada kalimat baca untuk bahasa ini.'}
                  </p>
                  {(q.trim() || levelFilter || scriptFilter || hintFilter) && (
                    <button
                      type="button"
                      onClick={() => {
                        setQ('')
                        setLevelFilter('')
                        setScriptFilter('')
                        setHintFilter('')
                        setPage(1)
                      }}
                      className={btnSoft}
                    >
                      Reset Filter
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#fdf8f9]">
                  {canEditSentences && (
                    <td className="pl-4 pr-1 py-2.5 w-8">
                      <input
                        type="checkbox"
                        aria-label={`Pilih kalimat ${r.sentence}`}
                        checked={selectedSentenceIds.includes(r.id)}
                        onChange={(e) => {
                          setSelectedSentenceIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, r.id]))
                              : prev.filter((id) => id !== r.id),
                          )
                        }}
                      />
                    </td>
                  )}
                  <td className="px-4 py-2.5 font-bold tabular-nums text-[#9e2431]">
                    {formatProficiencyLevel(r.level, selectedLang, langLevels)}
                  </td>
                  <td className="px-4 py-2.5 font-jp-serif text-sm font-bold">
                    {r.sentence}
                  </td>
                  {selectedLang === 'ja' && (
                    <td className="px-4 py-2.5 font-jp-serif text-sm font-bold text-[#2b171b]">
                      {r.kanjiSentence || r.furigana ? (
                        <FuriganaText
                          text={r.kanjiSentence || r.sentence}
                          furigana={r.furigana || r.sentence}
                          className="text-sm font-bold text-[#2b171b]"
                        />
                      ) : (
                        <span className="text-xs font-normal text-[#9a737c]">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-2.5 text-[#6f4e56]">
                    {selectedLang === 'ja' ? r.romaji : r.phonetic || '—'}
                  </td>
                  <td className="px-4 py-2.5">{r.meaningId}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {(() => {
                      const hintCount = Array.isArray(r.wordHints) ? r.wordHints.length : 0
                      const canEdit = Boolean(langPermissions?.canEditLanguage)
                      const openRowEdit = () => {
                        setEditingId(r.id)
                        setForm({
                          sentence: r.sentence,
                          kanjiSentence: r.kanjiSentence || '',
                          furigana: r.furigana || '',
                          wordHints: Array.isArray(r.wordHints) ? r.wordHints : [],
                          romaji: r.romaji,
                          phonetic: r.phonetic || '',
                          meaningId: r.meaningId,
                          script: r.script || 'hiragana',
                          level: r.level,
                          order: r.order,
                        })
                        setModalOpen(true)
                      }
                      const badgeCls =
                        hintCount > 0
                          ? 'bg-[#005e5a]/10 text-[#005e5a] hover:bg-[#005e5a]/20'
                          : 'bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100'
                      if (!canEdit) {
                        return (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${badgeCls}`}
                          >
                            {hintCount > 0 ? `${hintCount} kata` : 'Belum'}
                          </span>
                        )
                      }
                      return (
                        <button
                          type="button"
                          onClick={openRowEdit}
                          title={
                            hintCount > 0
                              ? 'Klik untuk mengedit arti per kata'
                              : 'Klik untuk menambahkan arti per kata'
                          }
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums transition cursor-pointer ${badgeCls}`}
                        >
                          {hintCount > 0 ? `${hintCount} kata` : 'Belum'}
                        </button>
                      )
                    })()}
                  </td>
                  {selectedLang === 'ja' && (
                    <td className="px-4 py-2.5">
                      <ScriptBadge script={r.script} />
                    </td>
                  )}
                  <td className="px-4 py-2.5">
                    {Boolean(langPermissions?.canEditLanguage) ? (
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => { setEditingId(r.id); setForm({ sentence: r.sentence, kanjiSentence: r.kanjiSentence || '', furigana: r.furigana || '', wordHints: Array.isArray(r.wordHints) ? r.wordHints : [], romaji: r.romaji, phonetic: r.phonetic || '', meaningId: r.meaningId, script: r.script || 'hiragana', level: r.level, order: r.order }); setModalOpen(true) }} className={btnSoft}><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => handleDelete(r)} className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <span
                          title="Akses hanya lihat (Read Only)"
                          className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                        >
                          <Lock className="w-3 h-3" />
                          Lihat Saja
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination
        page={page}
        totalPages={totalPages}
        total={total}
        limit={limit}
        loading={loading}
        onPageChange={setPage}
        onLimitChange={(n) => {
          setLimit(n)
          setPage(1)
        }}
      />
        </>
      )}
      <BatchAiReviewModal
        open={batchSentenceOpen}
        mode="sentences"
        languageCode={selectedLang}
        items={rows.filter((r) => selectedSentenceIds.includes(r.id))}
        onClose={() => setBatchSentenceOpen(false)}
        onSaved={() => {
          setSelectedSentenceIds([])
          load()
        }}
        onNotify={onNotify}
      />
      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        languageId={languages.find((l) => l.code === selectedLang)?.id}
        langCode={selectedLang}
        languageName={languages.find((l) => l.code === selectedLang)?.name ?? selectedLang.toUpperCase()}
        defaultScope="full_language"
        onNotify={onNotify}
      />
    </div>
  )
}
