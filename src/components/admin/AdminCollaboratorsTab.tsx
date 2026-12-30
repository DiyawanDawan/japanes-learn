'use client'

import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import type { AccessRelation, LanguageRow } from './types'

type ScopeKind = 'full_language' | 'level' | 'unit' | 'section' | 'topic'

interface CollaboratorRow {
  id: string
  languageId: string
  ownerId: string
  collaboratorUserId: string
  invitedBy?: string
  accessScope: ScopeKind
  scopeTargetId: string | null
  targetLabel?: string | null
  targetHref?: string | null
  requestNote?: string | null
  canEdit: boolean
  status: 'pending' | 'accepted' | 'rejected'
  createdAt: string
  collaborator?: { id: string; name: string; email: string; role: string }
  language?: { id: string; code: string; name: string; flagEmoji: string }
  owner?: { id: string; name: string; email: string }
  inviter?: { id: string; name: string; email: string }
  canApprove?: boolean
  canEditRow?: boolean
  canRevokeRow?: boolean
}

interface ScopeOptions {
  levels: Array<{ id: string; code: string; name: string }>
  units: Array<{ id: string; title: string; unitNumber: number; level: { code: string } }>
  sections: Array<{ id: string; title: string; unitId: string; unit: { title: string } }>
  topics: Array<{
    id: string
    title: string
    sectionId: string
    section: { title: string; unit: { title: string } }
  }>
}

interface TeacherCandidate {
  id: string
  name: string
  email: string
  role: string
}

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

function formatScopeLabel(
  scope: ScopeKind,
  targetLabel?: string | null,
  languageName?: string | null,
): string {
  if (scope === 'full_language') {
    return `Full 1 Bahasa: ${languageName || 'Bahasa Ini'} (Tanpa Hapus Bahasa)`
  }
  if (scope === 'level') return `Level Tertentu: ${targetLabel || '-'}`
  if (scope === 'unit') return `Unit Tertentu: ${targetLabel || '-'}`
  if (scope === 'section') return `Bagian Tertentu: ${targetLabel || '-'}`
  return `Pembahasan Tertentu: ${targetLabel || '-'}`
}

function renderStatusBadge(status: CollaboratorRow['status']) {
  if (status === 'accepted') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#004441]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#004441]">
        Aktif
      </span>
    )
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
        Ditolak
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
      Menunggu Konfirmasi
    </span>
  )
}

export function RequestAccessModal({
  open,
  onClose,
  languageId,
  langCode,
  languageName,
  defaultScope = 'full_language',
  defaultTargetId = '',
  defaultTargetLabel,
  onNotify,
  onSubmitted,
}: {
  open: boolean
  onClose: () => void
  languageId?: string
  langCode?: string
  languageName?: string
  defaultScope?: ScopeKind
  defaultTargetId?: string
  defaultTargetLabel?: string
  onNotify: (msg: string, isError?: boolean) => void
  onSubmitted?: () => void
}) {
  const [scope, setScope] = useState<ScopeKind>(defaultScope)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setScope(defaultScope)
      setNote('')
    }
  }, [open, defaultScope])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/collaborators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'requestAccess',
          languageId,
          lang: langCode,
          accessScope: scope,
          scopeTargetId: scope === 'full_language' ? null : defaultTargetId || null,
          note: note.trim(),
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal mengirim permintaan akses.', true)
        return
      }
      onNotify(json.message || 'Permintaan akses berhasil dikirim ke pemilik bahasa.')
      onSubmitted?.()
      onClose()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AdminModal
      open={open}
      title="Minta Akses Edit Kurikulum"
      subtitle={languageName ? `Bahasa: ${languageName}` : undefined}
      onClose={() => {
        if (!submitting) onClose()
      }}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">Cakupan yang Diminta</label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as ScopeKind)}
            className={inputCls}
          >
            {defaultScope !== 'full_language' && defaultTargetId && (
              <option value={defaultScope}>
                {defaultScope === 'level'
                  ? `Hanya Level Ini (${defaultTargetLabel || 'Level terpilih'})`
                  : defaultScope === 'unit'
                    ? `Hanya Unit Ini (${defaultTargetLabel || 'Unit terpilih'})`
                    : `Bagian / Pembahasan Ini (${defaultTargetLabel || 'Terpilih'})`}
              </option>
            )}
            <option value="full_language">
              Full 1 Bahasa: {languageName || 'Bahasa Ini'} (Semua Kurikulum &amp; Materi)
            </option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">
            Catatan untuk Pemilik Bahasa (Opsional)
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Saya ingin membantu menyusun materi Level N4 dan latihan kosakata."
            className={inputCls}
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" disabled={submitting} onClick={onClose} className={btnSoft}>
            Batal
          </button>
          <button type="submit" disabled={submitting} className={btnPrimary}>
            <Send className="w-3.5 h-3.5" />
            {submitting ? 'Mengirim...' : 'Kirim Permintaan Akses'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}

export default function AdminCollaboratorsTab({
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onNotify,
}: {
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  onNotify: (msg: string, isError?: boolean) => void
}) {
  const confirm = useAdminConfirm()
  const [loading, setLoading] = useState(true)
  const [canManage, setCanManage] = useState(false)
  const [accessRelation, setAccessRelation] = useState<AccessRelation | null>(null)
  const [allowedScopes, setAllowedScopes] = useState<ScopeKind[]>([])
  const [languageInfo, setLanguageInfo] = useState<{ id: string; code: string; name: string } | null>(null)
  const [myInvitations, setMyInvitations] = useState<CollaboratorRow[]>([])
  const [collaborators, setCollaborators] = useState<CollaboratorRow[]>([])
  const [scopeOptions, setScopeOptions] = useState<ScopeOptions>({
    levels: [],
    units: [],
    sections: [],
    topics: [],
  })
  const [teacherCandidates, setTeacherCandidates] = useState<TeacherCandidate[]>([])

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('')
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherCandidate | null>(null)
  const [teacherDropdownOpen, setTeacherDropdownOpen] = useState(false)
  const teacherPickerRef = useRef<HTMLDivElement | null>(null)
  const [inviteScope, setInviteScope] = useState<ScopeKind>('full_language')
  const [inviteTargetId, setInviteTargetId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  // Edit scope modal state
  const [editingRow, setEditingRow] = useState<CollaboratorRow | null>(null)
  const [editScope, setEditScope] = useState<ScopeKind>('full_language')
  const [editTargetId, setEditTargetId] = useState('')
  const [requestModalOpen, setRequestModalOpen] = useState(false)
  const [inviteSearch, setInviteSearch] = useState('')
  const [collabSearch, setCollabSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(
        `/api/admin/collaborators?lang=${encodeURIComponent(selectedLang)}`,
      )
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memuat data kolaborator.', true)
        return
      }
      setCanManage(Boolean(json.canManage))
      setAccessRelation((json.accessRelation as AccessRelation) ?? null)
      const nextAllowed: ScopeKind[] = Array.isArray(json.allowedScopes)
        ? (json.allowedScopes as ScopeKind[])
        : []
      setAllowedScopes(nextAllowed)
      setLanguageInfo(json.language ?? null)
      setMyInvitations(json.myInvitations ?? [])
      setCollaborators(json.collaborators ?? [])
      setScopeOptions(json.scopeOptions ?? { levels: [], units: [], sections: [], topics: [] })
      setTeacherCandidates(json.teacherCandidates ?? [])
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [selectedLang, onNotify])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (allowedScopes.length > 0 && !allowedScopes.includes(inviteScope)) {
      setInviteScope(allowedScopes[0])
      setInviteTargetId('')
    }
  }, [allowedScopes, inviteScope])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (teacherPickerRef.current && !teacherPickerRef.current.contains(e.target as Node)) {
        setTeacherDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const filteredMyInvitations = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase()
    if (!q) return myInvitations
    return myInvitations.filter((inv) => {
      const langName = (inv.language?.name ?? '').toLowerCase()
      const scopeText = formatScopeLabel(
        inv.accessScope,
        inv.targetLabel,
        inv.language?.name,
      ).toLowerCase()
      const inviterName = (inv.inviter?.name ?? '').toLowerCase()
      const ownerName = (inv.owner?.name ?? '').toLowerCase()
      const statusText =
        inv.status === 'accepted'
          ? 'aktif'
          : inv.status === 'rejected'
            ? 'ditolak'
            : 'menunggu konfirmasi'
      return (
        langName.includes(q) ||
        scopeText.includes(q) ||
        inviterName.includes(q) ||
        ownerName.includes(q) ||
        statusText.includes(q)
      )
    })
  }, [myInvitations, inviteSearch])

  const filteredCollaborators = useMemo(() => {
    const q = collabSearch.trim().toLowerCase()
    if (!q) return collaborators
    return collaborators.filter((c) => {
      const name = (c.collaborator?.name ?? '').toLowerCase()
      const email = (c.collaborator?.email ?? '').toLowerCase()
      const scopeText = formatScopeLabel(
        c.accessScope,
        c.targetLabel,
        c.language?.name ?? languageInfo?.name,
      ).toLowerCase()
      const note = (c.requestNote ?? '').toLowerCase()
      const statusText =
        c.status === 'accepted'
          ? 'aktif'
          : c.status === 'rejected'
            ? 'ditolak'
            : 'menunggu konfirmasi'
      return (
        name.includes(q) ||
        email.includes(q) ||
        scopeText.includes(q) ||
        note.includes(q) ||
        statusText.includes(q)
      )
    })
  }, [collaborators, collabSearch, languageInfo?.name])

  const filteredTeachers = useMemo(() => {
    const q = inviteEmail.trim().toLowerCase()
    if (!q) return teacherCandidates.slice(0, 8)
    return teacherCandidates
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q),
      )
      .slice(0, 8)
  }, [inviteEmail, teacherCandidates])

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!languageInfo) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/collaborators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          languageId: languageInfo.id,
          accessScope: inviteScope,
          scopeTargetId: inviteScope === 'full_language' ? null : inviteTargetId,
          canEdit: true,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal mengirim undangan.', true)
        return
      }
      onNotify('Undangan kolaborasi berhasil dikirim. Guru akan menerima notifikasi.')
      setInviteEmail('')
      setSelectedTeacher(null)
      setTeacherDropdownOpen(false)
      setInviteTargetId('')
      await load()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRespond = async (row: CollaboratorRow, status: 'accepted' | 'rejected') => {
    setBusyId(row.id)
    try {
      const res = await fetch('/api/admin/collaborators', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, action: 'respond', status }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memproses undangan.', true)
        return
      }
      onNotify(
        status === 'accepted'
          ? 'Undangan diterima! Anda sekarang dapat mengedit sesuai cakupan yang diberikan.'
          : 'Undangan kolaborasi ditolak.',
      )
      await load()
    } finally {
      setBusyId(null)
    }
  }

  const openEditScope = (row: CollaboratorRow) => {
    setEditingRow(row)
    setEditScope(row.accessScope)
    setEditTargetId(row.scopeTargetId ?? '')
  }

  const saveEditScope = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRow) return
    setBusyId(editingRow.id)
    try {
      const res = await fetch('/api/admin/collaborators', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingRow.id,
          accessScope: editScope,
          scopeTargetId: editScope === 'full_language' ? null : editTargetId,
          canEdit: true,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memperbarui cakupan akses.', true)
        return
      }
      onNotify('Cakupan akses kolaborator diperbarui.')
      setEditingRow(null)
      await load()
    } finally {
      setBusyId(null)
    }
  }

  const handleRevoke = async (row: CollaboratorRow) => {
    const label = row.collaborator?.name || row.collaborator?.email || 'kolaborator ini'
    const ok = await confirm({
      title: 'Cabut Akses Kolaborator',
      message: `Cabut akses edit ${label} dari bahasa ini?`,
      confirmLabel: 'Ya, Cabut Akses',
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(row.id)
    try {
      const res = await fetch(`/api/admin/collaborators?id=${encodeURIComponent(row.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal mencabut akses.', true)
        return
      }
      onNotify('Akses kolaborator berhasil dicabut.')
      await load()
    } finally {
      setBusyId(null)
    }
  }

  const renderTargetDropdown = (
    scope: ScopeKind,
    value: string,
    onChange: (val: string) => void,
  ) => {
    if (scope === 'full_language') return null
    if (scope === 'level') {
      return (
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">Pilih Level Kurikulum *</label>
          <select required value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            <option value="">-- Pilih Level --</option>
            {scopeOptions.levels.map((lv) => (
              <option key={lv.id} value={lv.id}>
                {lv.code} — {lv.name}
              </option>
            ))}
          </select>
        </div>
      )
    }
    if (scope === 'unit') {
      return (
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">Pilih Unit *</label>
          <select required value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            <option value="">-- Pilih Unit --</option>
            {scopeOptions.units.map((u) => (
              <option key={u.id} value={u.id}>
                [{u.level.code}] {u.title}
              </option>
            ))}
          </select>
        </div>
      )
    }
    if (scope === 'section') {
      return (
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">Pilih Bagian *</label>
          <select required value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            <option value="">-- Pilih Bagian --</option>
            {scopeOptions.sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.unit.title} › {s.title}
              </option>
            ))}
          </select>
        </div>
      )
    }
    return (
      <div>
        <label className="text-[11px] font-semibold text-[#584141]">Pilih Pembahasan *</label>
        <select required value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          <option value="">-- Pilih Pembahasan --</option>
          {scopeOptions.topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.section.unit.title} › {t.section.title} › {t.title}
            </option>
          ))}
        </select>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <JapanLoading message="Memuat data kolaborator..." />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header + Language Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">Kolaborator Kurikulum</h2>
          <p className="text-xs text-[#584141]">
            Undang sesama guru untuk ikut menyusun materi atau tanggapi undangan kolaborasi yang masuk.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {languages.length > 0 && onSelectLang && (
            <div className="relative inline-flex items-center gap-2 rounded-full bg-white shadow-sm px-3.5 py-2">
              <LanguageFlagIcon code={selectedLang} />
              <select
                aria-label="Pilih Bahasa"
                value={selectedLang}
                onChange={(e) => onSelectLang(e.target.value)}
                className="appearance-none bg-transparent pr-5 text-xs font-semibold text-[#251818] outline-none cursor-pointer"
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.code.toUpperCase()})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#584141] pointer-events-none -ml-4" />
            </div>
          )}
          <button type="button" onClick={load} className={btnSoft}>
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Section 1: Undangan Masuk untuk Saya */}
      {myInvitations.length > 0 && (
        <div className="rounded-3xl bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#f3e5e7] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#7d061d]" />
              <h3 className="text-sm font-bold text-[#251818]">Undangan Kolaborasi untuk Anda</h3>
              <span className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d] tabular-nums">
                {filteredMyInvitations.length}
                {inviteSearch.trim() ? ` / ${myInvitations.length}` : ''}
              </span>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8c7170] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={inviteSearch}
                onChange={(e) => setInviteSearch(e.target.value)}
                placeholder="Cari bahasa, cakupan, pengundang..."
                className="w-full rounded-full bg-[#faf3f4] pl-8 pr-7 py-1.5 text-xs text-[#251818] placeholder:text-[#8c7170] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
              />
              {inviteSearch && (
                <button
                  type="button"
                  aria-label="Hapus pencarian undangan"
                  onClick={() => setInviteSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8c7170] hover:bg-[#fff0ef] hover:text-[#7d061d] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
          {filteredMyInvitations.length === 0 ? (
            <div className="px-6 py-8 text-center space-y-2">
              <p className="text-xs font-semibold text-[#584141]">
                Tidak ada undangan yang cocok dengan &ldquo;{inviteSearch.trim()}&rdquo;.
              </p>
              <button type="button" onClick={() => setInviteSearch('')} className={btnSoft}>
                Reset Pencarian
              </button>
            </div>
          ) : (
          <div className="divide-y divide-[#f3e5e7]">
            {filteredMyInvitations.map((inv) => {
              const targetHref =
                inv.targetHref ||
                `/admin?tab=units&lang=${encodeURIComponent(inv.language?.code ?? selectedLang)}`
              return (
              <div
                key={inv.id}
                className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#fff8f8] transition"
              >
                <Link
                  href={targetHref}
                  className="group space-y-1 min-w-0 flex-1 block cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {inv.language && (
                      <LanguageFlagIcon
                        code={inv.language.code}
                        className="w-5 h-3.5 rounded-[2px] shrink-0"
                      />
                    )}
                    <p className="text-sm font-bold text-[#251818] group-hover:text-[#7d061d] transition">
                      {inv.language?.name ?? 'Kurikulum'}
                    </p>
                    {renderStatusBadge(inv.status)}
                  </div>
                  <p className="text-xs text-[#584141]">
                    Cakupan:{' '}
                    <strong className="group-hover:text-[#7d061d] group-hover:underline transition">
                      {formatScopeLabel(inv.accessScope, inv.targetLabel, inv.language?.name)}
                    </strong>
                  </p>
                  <p className="text-[11px] text-[#8c7170]">
                    {inv.invitedBy === inv.collaboratorUserId
                      ? `Permintaan akses Anda ke ${inv.owner?.name || 'Pemilik Bahasa'}`
                      : `Diundang oleh ${inv.inviter?.name || inv.owner?.name || 'Pemilik Bahasa'}`}
                  </p>
                  {inv.requestNote && (
                    <p className="text-[11px] text-[#584141] italic">
                      Catatan: &ldquo;{inv.requestNote}&rdquo;
                    </p>
                  )}
                </Link>

                <div className="flex items-center gap-2">
                  {inv.status === 'accepted' && (
                    <Link
                      href={targetHref}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#9e2431] transition cursor-pointer whitespace-nowrap"
                    >
                      Buka Materi Kolaborasi
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  {inv.status === 'pending' && inv.invitedBy !== inv.collaboratorUserId && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === inv.id}
                        onClick={() => void handleRespond(inv, 'accepted')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#004441] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Terima Undangan
                      </button>
                      <button
                        type="button"
                        disabled={busyId === inv.id}
                        onClick={() => void handleRespond(inv, 'rejected')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Tolak
                      </button>
                    </>
                  )}
                </div>
              </div>
              )
            })}
          </div>
          )}
        </div>
      )}

      {/* Section 2: Kelola Kolaborator Bahasa (Owner & Super Admin) */}
      {!canManage ? (
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#fff0ef] text-[#7d061d]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#251818]">
            Anda belum memiliki izin pengelola pada {languageInfo?.name ?? selectedLang.toUpperCase()}.
          </p>
          <p className="text-xs text-[#584141]">
            Anda dapat mengirim permintaan akses edit kepada pemilik bahasa agar bisa ikut menyusun kurikulum.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setRequestModalOpen(true)}
              className={btnPrimary}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Minta Akses Edit
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {accessRelation === 'collaborator_full' && (
            <div className="rounded-2xl bg-[#e6f3f2] border border-[#cde0df] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#004441]">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Akses Penuh (Full 1 Bahasa)</strong> — Anda dapat mengajak guru lain untuk seluruh {languageInfo?.name ?? 'bahasa ini'} maupun cakupan tertentu.
                </span>
              </span>
            </div>
          )}

          {accessRelation === 'collaborator_scoped' && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-amber-700" />
                <span>
                  <strong>Akses Kolaborator Terbatas</strong> — Anda dapat mengajak guru lain pada cakupan yang diizinkan untuk Anda, atau meminta perluasan akses ke pemilik bahasa.
                </span>
              </span>
              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Minta Perluasan Akses
              </button>
            </div>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Form Undang Guru */}
          <form
            onSubmit={handleInvite}
            className="rounded-3xl bg-white p-6 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#7d061d]" />
              <h3 className="text-sm font-bold text-[#251818]">
                Undang Guru ke {languageInfo?.name}
              </h3>
            </div>
            <div ref={teacherPickerRef} className="relative">
              <label className="text-[11px] font-semibold text-[#584141]">
                Cari Nama atau Email Guru *
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8c7170]" />
                <input
                  type="text"
                  required
                  value={inviteEmail}
                  onFocus={() => setTeacherDropdownOpen(true)}
                  onChange={(e) => {
                    setInviteEmail(e.target.value)
                    setSelectedTeacher(null)
                    setTeacherDropdownOpen(true)
                  }}
                  placeholder="Ketik nama atau email guru..."
                  autoComplete="off"
                  className={`${inputCls} pl-9 pr-8`}
                />
                {inviteEmail && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setInviteEmail('')
                      setSelectedTeacher(null)
                      setTeacherDropdownOpen(true)
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8c7170] hover:bg-[#fff0ef] hover:text-[#7d061d] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {selectedTeacher && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#e6f3f2] px-2.5 py-1 text-[11px] font-semibold text-[#004441]">
                  <Check className="w-3 h-3" />
                  <span>{selectedTeacher.name}</span>
                  <span className="opacity-75">({selectedTeacher.email})</span>
                </div>
              )}

              {teacherDropdownOpen && !selectedTeacher && (
                <div className="absolute z-30 mt-1.5 w-full rounded-2xl border border-[#f0dce0] bg-white shadow-lg overflow-hidden">
                  {filteredTeachers.length === 0 ? (
                    <p className="px-3.5 py-3 text-xs text-[#6f4e56]">
                      {teacherCandidates.length === 0
                        ? 'Belum ada akun guru lain yang terdaftar.'
                        : 'Tidak ada guru yang cocok dengan pencarian.'}
                    </p>
                  ) : (
                    <ul className="max-h-56 overflow-y-auto divide-y divide-[#f5e6e9]">
                      {filteredTeachers.map((t) => (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setInviteEmail(t.email)
                              setSelectedTeacher(t)
                              setTeacherDropdownOpen(false)
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#fff8f8] transition flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#251818] truncate">{t.name}</p>
                              <p className="text-[11px] text-[#584141] truncate">{t.email}</p>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#fff0ef] px-2 py-0.5 text-[10px] font-semibold text-[#7d061d]">
                              {t.role === 'super_admin' ? 'Admin' : 'Guru'}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            {languages.length > 0 && onSelectLang && (
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Bahasa Target *</label>
                <select
                  value={selectedLang}
                  onChange={(e) => {
                    setInviteTargetId('')
                    onSelectLang(e.target.value)
                  }}
                  className={inputCls}
                >
                  {languages.map((lang) => (
                    <option key={lang.id} value={lang.code}>
                      {lang.name} ({lang.code.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Cakupan Akses *</label>
              <select
                value={inviteScope}
                onChange={(e) => {
                  setInviteScope(e.target.value as ScopeKind)
                  setInviteTargetId('')
                }}
                className={inputCls}
              >
                {allowedScopes.includes('full_language') && (
                  <option value="full_language">
                    Full 1 Bahasa: {languageInfo?.name ?? 'Bahasa Ini'} (Tanpa Hapus Bahasa)
                  </option>
                )}
                {allowedScopes.includes('level') && (
                  <option value="level">Hanya Level Kurikulum Tertentu</option>
                )}
                {allowedScopes.includes('unit') && (
                  <option value="unit">Hanya Unit Tertentu</option>
                )}
                {allowedScopes.includes('section') && (
                  <option value="section">Hanya Bagian Tertentu</option>
                )}
                {allowedScopes.includes('topic') && (
                  <option value="topic">Hanya Pembahasan Tertentu</option>
                )}
              </select>
            </div>
            {renderTargetDropdown(inviteScope, inviteTargetId, setInviteTargetId)}
            <p className="text-[11px] text-[#584141] leading-relaxed">
              Guru yang diundang akan menerima notifikasi dan perlu menekan <strong>Terima Undangan</strong> sebelum akses edit aktif.
            </p>
            <button type="submit" disabled={submitting} className={`${btnPrimary} w-full`}>
              <UserPlus className="w-3.5 h-3.5" />
              {submitting ? 'Mengirim Undangan...' : 'Kirim Undangan Kolaborasi'}
            </button>
          </form>

          {/* Daftar Kolaborator Bahasa */}
          <div className="lg:col-span-2 rounded-3xl bg-white shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[#f3e5e7] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7d061d]" />
                <h3 className="text-sm font-bold text-[#251818]">
                  Daftar Kolaborator • {languageInfo?.name}
                </h3>
                <span className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d] tabular-nums">
                  {filteredCollaborators.length}
                  {collabSearch.trim() ? ` / ${collaborators.length}` : ''}
                </span>
              </div>
              {collaborators.length > 0 && (
                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 text-[#8c7170] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={collabSearch}
                    onChange={(e) => setCollabSearch(e.target.value)}
                    placeholder="Cari guru, email, cakupan..."
                    className="w-full rounded-full bg-[#faf3f4] pl-8 pr-7 py-1.5 text-xs text-[#251818] placeholder:text-[#8c7170] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                  />
                  {collabSearch && (
                    <button
                      type="button"
                      aria-label="Hapus pencarian kolaborator"
                      onClick={() => setCollabSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8c7170] hover:bg-[#fff0ef] hover:text-[#7d061d] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {collaborators.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold text-[#251818]">Belum ada kolaborator di bahasa ini.</p>
                <p className="text-xs text-[#584141]">
                  Gunakan formulir di samping untuk mengundang sesama guru membantu menyusun materi.
                </p>
              </div>
            ) : filteredCollaborators.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs font-semibold text-[#584141]">
                  Tidak ada kolaborator yang cocok dengan &ldquo;{collabSearch.trim()}&rdquo;.
                </p>
                <button type="button" onClick={() => setCollabSearch('')} className={btnSoft}>
                  Reset Pencarian
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf3f4] text-[#584141] text-[11px] font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Guru</th>
                      <th className="px-4 py-3">Cakupan Akses</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3e5e7]">
                    {filteredCollaborators.map((c) => (
                      <tr key={c.id} className="hover:bg-[#fff8f8]">
                        <td className="px-4 py-3.5 align-middle">
                          <p className="font-bold text-[#251818]">{c.collaborator?.name ?? '-'}</p>
                          <p className="text-[11px] text-[#584141]">{c.collaborator?.email ?? '-'}</p>
                          {c.inviter && c.invitedBy !== c.collaboratorUserId && (
                            <p className="text-[10px] text-[#8c7170] mt-0.5">
                              Diundang oleh {c.inviter.name}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-middle text-[#251818]">
                          {c.targetHref ? (
                            <Link
                              href={c.targetHref}
                              className="inline-flex items-center gap-1 font-medium text-[#251818] hover:text-[#7d061d] hover:underline transition"
                            >
                              <span>
                                {formatScopeLabel(
                                  c.accessScope,
                                  c.targetLabel,
                                  c.language?.name ?? languageInfo?.name,
                                )}
                              </span>
                              <ArrowRight className="w-3 h-3 shrink-0 opacity-70" />
                            </Link>
                          ) : (
                            <p>
                              {formatScopeLabel(
                                c.accessScope,
                                c.targetLabel,
                                c.language?.name ?? languageInfo?.name,
                              )}
                            </p>
                          )}
                          {c.requestNote && (
                            <p className="mt-1 text-[11px] text-[#584141] italic">
                              Catatan: &ldquo;{c.requestNote}&rdquo;
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {renderStatusBadge(c.status)}
                            {c.invitedBy === c.collaboratorUserId && (
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                                Permintaan Akses
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {c.canApprove && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === c.id}
                                  onClick={() => void handleRespond(c, 'accepted')}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === c.id}
                                  onClick={() => void handleRespond(c, 'rejected')}
                                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                  Tolak
                                </button>
                              </>
                            )}
                            {c.canEditRow && (
                              <button
                                type="button"
                                onClick={() => openEditScope(c)}
                                title="Ubah cakupan akses"
                                aria-label="Ubah cakupan akses"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {c.canRevokeRow && (
                              <button
                                type="button"
                                disabled={busyId === c.id}
                                onClick={() => void handleRevoke(c)}
                                title="Cabut akses"
                                aria-label="Cabut akses"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!c.canApprove && !c.canEditRow && !c.canRevokeRow && (
                              <span
                                title="Akses hanya lihat (Read Only)"
                                className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap"
                              >
                                <Lock className="w-3 h-3" />
                                Lihat Saja
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* Modal Ubah Cakupan */}
      <AdminModal
        open={Boolean(editingRow)}
        title="Ubah Cakupan Akses Kolaborator"
        onClose={() => setEditingRow(null)}
      >
        <form onSubmit={saveEditScope} className="space-y-3">
          <p className="text-xs text-[#584141]">
            Guru: <strong>{editingRow?.collaborator?.name}</strong> ({editingRow?.collaborator?.email})
          </p>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Cakupan Akses *</label>
            <select
              value={editScope}
              onChange={(e) => {
                setEditScope(e.target.value as ScopeKind)
                setEditTargetId('')
              }}
              className={inputCls}
            >
              {allowedScopes.includes('full_language') && (
                <option value="full_language">
                  Full 1 Bahasa: {languageInfo?.name ?? 'Bahasa Ini'} (Tanpa Hapus Bahasa)
                </option>
              )}
              {allowedScopes.includes('level') && (
                <option value="level">Hanya Level Kurikulum Tertentu</option>
              )}
              {allowedScopes.includes('unit') && (
                <option value="unit">Hanya Unit Tertentu</option>
              )}
              {allowedScopes.includes('section') && (
                <option value="section">Hanya Bagian Tertentu</option>
              )}
              {allowedScopes.includes('topic') && (
                <option value="topic">Hanya Pembahasan Tertentu</option>
              )}
            </select>
          </div>
          {renderTargetDropdown(editScope, editTargetId, setEditTargetId)}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingRow(null)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" disabled={Boolean(busyId)} className={btnPrimary}>
              Simpan Perubahan
            </button>
          </div>
        </form>
      </AdminModal>
      <RequestAccessModal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        languageId={languageInfo?.id}
        langCode={languageInfo?.code ?? selectedLang}
        languageName={languageInfo?.name ?? selectedLang.toUpperCase()}
        defaultScope="full_language"
        onNotify={onNotify}
        onSubmitted={() => void load()}
      />
    </div>
  )
}
