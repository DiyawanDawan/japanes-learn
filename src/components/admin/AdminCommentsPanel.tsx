'use client'

import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  MessageSquareHeart,
  MessageSquarePlus,
  Pencil,
  Quote,
  RefreshCw,
  Search,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import type { LanguageRow } from './types'

export type CommentTargetType = 'language' | 'unit' | 'section' | 'topic' | 'material'
export type CommentKind = 'saran' | 'koreksi' | 'kesalahan' | 'umum'

interface CommentReply {
  id: string
  content: string
  createdAt: string
  author: { id: string; name: string; email: string; role: string }
  canEdit?: boolean
  canDelete?: boolean
}

interface CommentItem {
  id: string
  languageId: string
  targetType: CommentTargetType
  targetId: string
  targetLabel?: string
  commentType: CommentKind
  content: string
  highlightedText?: string | null
  sourceUrl?: string | null
  status: 'open' | 'resolved'
  createdAt: string
  resolvedAt?: string | null
  language: { id: string; code: string; name: string }
  author: { id: string; name: string; email: string; role: string }
  resolver?: { id: string; name: string } | null
  canResolve?: boolean
  canEdit?: boolean
  canDelete?: boolean
  canReply?: boolean
  replies?: CommentReply[]
}

function buildCommentLocationHref(c: CommentItem): string | null {
  if (!c.sourceUrl) return null
  const sep = c.sourceUrl.includes('?') ? '&' : '?'
  return `${c.sourceUrl}${sep}commentId=${encodeURIComponent(c.id)}`
}

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

const COMMENT_TYPE_LABELS: Record<CommentKind, { label: string; badgeCls: string }> = {
  saran: { label: 'Saran', badgeCls: 'bg-sky-50 text-sky-800' },
  koreksi: { label: 'Koreksi', badgeCls: 'bg-amber-50 text-amber-800' },
  kesalahan: { label: 'Laporan Kesalahan', badgeCls: 'bg-red-50 text-red-700' },
  umum: { label: 'Catatan Umum', badgeCls: 'bg-slate-100 text-slate-700' },
}

const TARGET_TYPE_LABELS: Record<CommentTargetType, string> = {
  language: 'Bahasa',
  unit: 'Unit',
  section: 'Bagian',
  topic: 'Pembahasan',
  material: 'Materi',
}

export function CommentQuickModal({
  open,
  onClose,
  languageId,
  langCode,
  targetType,
  targetId,
  targetLabel,
  onNotify,
  onSubmitted,
}: {
  open: boolean
  onClose: () => void
  languageId?: string
  langCode?: string
  targetType: CommentTargetType
  targetId: string
  targetLabel: string
  onNotify: (msg: string, isError?: boolean) => void
  onSubmitted?: () => void
}) {
  const [commentType, setCommentType] = useState<CommentKind>('saran')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (content.trim().length < 3) {
      onNotify('Isi masukan minimal 3 karakter.', true)
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageId,
          lang: langCode,
          targetType,
          targetId,
          commentType,
          content: content.trim(),
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal mengirim masukan.', true)
        return
      }
      onNotify('Masukan berhasil dikirim. Pemilik bahasa akan menerima notifikasi.')
      setContent('')
      onSubmitted?.()
      onClose()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      title="Beri Komentar / Saran"
      subtitle={`${TARGET_TYPE_LABELS[targetType]}: ${targetLabel}`}
      onClose={() => {
        if (!saving) onClose()
      }}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">Jenis Masukan</label>
          <select
            value={commentType}
            onChange={(e) => setCommentType(e.target.value as CommentKind)}
            className={inputCls}
          >
            <option value="saran">Saran Perbaikan</option>
            <option value="koreksi">Koreksi Materi / Terjemahan</option>
            <option value="kesalahan">Laporan Kesalahan</option>
            <option value="umum">Catatan Umum</option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#584141]">Isi Masukan *</label>
          <textarea
            required
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Tuliskan saran, koreksi, atau detail kesalahan agar pemilik bahasa mudah menindaklanjuti..."
            className={inputCls}
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" disabled={saving} onClick={onClose} className={btnSoft}>
            Batal
          </button>
          <button type="submit" disabled={saving} className={btnPrimary}>
            <Send className="w-3.5 h-3.5" />
            {saving ? 'Mengirim...' : 'Kirim Masukan'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}

export default function AdminCommentsPanel({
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
  const [items, setItems] = useState<CommentItem[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | CommentKind>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [quickOpen, setQuickOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editType, setEditType] = useState<CommentKind>('koreksi')
  const [editContent, setEditContent] = useState('')
  const [replyingId, setReplyingId] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null)
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null)
  const [editReplyContent, setEditReplyContent] = useState('')

  const currentLang = languages.find((l) => l.code === selectedLang) ?? null
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase('id-ID')
  const visibleItems = normalizedSearch
    ? items.filter((item) => {
        const haystack = [
          item.content,
          item.highlightedText,
          item.author.name,
          item.author.email,
          item.targetLabel,
          item.language.name,
          ...(item.replies ?? []).flatMap((reply) => [
            reply.content,
            reply.author.name,
            reply.author.email,
          ]),
        ].filter(Boolean).join(' ').toLocaleLowerCase('id-ID')
        return haystack.includes(normalizedSearch)
      })
    : items

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ lang: selectedLang })
      if (statusFilter !== 'all') qs.set('status', statusFilter)
      if (typeFilter !== 'all') qs.set('commentType', typeFilter)
      if (searchQuery.trim()) qs.set('q', searchQuery.trim())
      const res = await fetch(`/api/admin/comments?${qs.toString()}`)
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memuat komentar.', true)
        return
      }
      setItems(json.data ?? [])
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [selectedLang, statusFilter, typeFilter, searchQuery, onNotify])

  useEffect(() => {
    void load()
  }, [load])

  const toggleResolve = async (item: CommentItem) => {
    const nextStatus = item.status === 'resolved' ? 'open' : 'resolved'
    setBusyId(item.id)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memperbarui status masukan.', true)
        return
      }
      onNotify(
        nextStatus === 'resolved'
          ? 'Masukan ditandai Selesai. Pengirim akan menerima notifikasi.'
          : 'Masukan dibuka kembali.',
      )
      await load()
    } finally {
      setBusyId(null)
    }
  }

  const startEdit = (item: CommentItem) => {
    setEditingId(item.id)
    setEditType(item.commentType)
    setEditContent(item.content)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditContent('')
  }

  const handleSaveEdit = async (item: CommentItem) => {
    const trimmed = editContent.trim()
    if (trimmed.length < 3) {
      onNotify('Isi catatan minimal 3 karakter.', true)
      return
    }
    setBusyId(item.id)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          commentType: editType,
          content: trimmed,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memperbarui catatan.', true)
        return
      }
      onNotify('Catatan berhasil diperbarui.')
      setEditingId(null)
      await load()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBusyId(null)
    }
  }

  const handleReply = async (item: CommentItem) => {
    const content = replyContent.trim()
    if (content.length < 3) {
      onNotify('Balasan minimal 3 karakter.', true)
      return
    }
    setReplyBusyId(item.id)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentCommentId: item.id, content }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal mengirim balasan.', true)
        return
      }
      setReplyContent('')
      setReplyingId(null)
      onNotify('Balasan berhasil dikirim.')
      await load()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setReplyBusyId(null)
    }
  }

  const handleSaveReply = async (reply: CommentReply) => {
    const content = editReplyContent.trim()
    if (content.length < 3) {
      onNotify('Balasan minimal 3 karakter.', true)
      return
    }
    setReplyBusyId(reply.id)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ replyId: reply.id, content }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal memperbarui balasan.', true)
        return
      }
      setEditingReplyId(null)
      setEditReplyContent('')
      onNotify('Balasan berhasil diperbarui.')
      await load()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setReplyBusyId(null)
    }
  }

  const handleDeleteReply = async (reply: CommentReply) => {
    const ok = await confirm({
      title: 'Hapus Balasan',
      message: 'Hapus balasan ini secara permanen?',
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    setReplyBusyId(reply.id)
    try {
      const res = await fetch(`/api/admin/comments?replyId=${encodeURIComponent(reply.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal menghapus balasan.', true)
        return
      }
      onNotify('Balasan berhasil dihapus.')
      await load()
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setReplyBusyId(null)
    }
  }

  const handleDelete = async (item: CommentItem) => {
    const ok = await confirm({
      title: 'Hapus Masukan',
      message: 'Hapus komentar/masukan ini secara permanen?',
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(item.id)
    try {
      const res = await fetch(`/api/admin/comments?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        onNotify(json.message || 'Gagal menghapus masukan.', true)
        return
      }
      onNotify('Masukan dihapus.')
      await load()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">Komentar &amp; Masukan</h2>
          <p className="text-xs text-[#584141]">
            Saran, koreksi, dan laporan kesalahan dari sesama guru untuk peningkatan kualitas kurikulum.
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
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          <button type="button" onClick={() => setQuickOpen(true)} className={btnPrimary}>
            <MessageSquarePlus className="w-3.5 h-3.5" />
            Tulis Masukan
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'open', label: 'Belum Selesai' },
              { id: 'resolved', label: 'Selesai' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#7d061d] text-white'
                  : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c7170]" />
            <input
              type="search"
              aria-label="Cari catatan dan balasan"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari catatan atau guru..."
              className="w-full rounded-full bg-[#faf3f4] py-1.5 pl-9 pr-3.5 text-xs font-medium text-[#251818] outline-none placeholder:text-[#8c7170] focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
            />
          </label>
          <select
            aria-label="Filter jenis masukan"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | CommentKind)}
            className="rounded-full bg-[#faf3f4] px-3.5 py-1.5 text-xs font-semibold text-[#251818] outline-none cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            <option value="saran">Saran</option>
            <option value="koreksi">Koreksi</option>
            <option value="kesalahan">Laporan Kesalahan</option>
            <option value="umum">Catatan Umum</option>
          </select>
        </div>
      </div>

      {/* Comments List */}
      {loading ? (
        <div className="rounded-3xl bg-white p-8 shadow-sm">
          <JapanLoading message="Memuat daftar masukan..." />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#fff0ef] text-[#7d061d]">
            <MessageSquareHeart className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#251818]">
            {normalizedSearch ? 'Tidak ada catatan yang cocok dengan pencarian.' : 'Belum ada komentar atau masukan.'}
          </p>
          <p className="text-xs text-[#584141]">
            {normalizedSearch
              ? 'Coba kata kunci lain atau hapus pencarian.'
              : <>Gunakan tombol <strong>Tulis Masukan</strong> untuk mengirim saran atau koreksi pada kurikulum ini.</>}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((c) => {
            const typeInfo = COMMENT_TYPE_LABELS[c.commentType] ?? COMMENT_TYPE_LABELS.saran
            return (
              <div
                key={c.id}
                className={`rounded-3xl bg-white p-5 shadow-sm transition space-y-3 ${
                  c.status === 'resolved' ? 'opacity-80' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${typeInfo.badgeCls}`}>
                        {typeInfo.label}
                      </span>
                      <span className="rounded-full bg-[#faf3f4] px-2.5 py-0.5 text-[11px] font-semibold text-[#584141]">
                        {TARGET_TYPE_LABELS[c.targetType]}: {c.targetLabel}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.status === 'resolved'
                            ? 'bg-[#004441]/10 text-[#004441]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {c.status === 'resolved' ? '✓ Sudah Diperbaiki' : 'Belum Selesai'}
                      </span>
                    </div>
                    <p className="text-xs text-[#584141]">
                      Oleh <strong>{c.author.name}</strong> ({c.author.email}) •{' '}
                      {new Date(c.createdAt).toLocaleString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {c.canResolve && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void toggleResolve(c)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                          c.status === 'resolved'
                            ? 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                            : 'bg-[#004441] text-white hover:bg-[#005e5a]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {c.status === 'resolved' ? 'Buka Kembali' : 'Tandai Selesai'}
                      </button>
                    )}
                    {c.canEdit && editingId !== c.id && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => startEdit(c)}
                        title="Edit catatan"
                        aria-label="Edit catatan"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] disabled:opacity-40 cursor-pointer transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {c.canDelete && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void handleDelete(c)}
                        title="Hapus masukan"
                        aria-label="Hapus masukan"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {c.highlightedText && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2">
                    <Quote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                    <p className="text-xs font-medium text-amber-950 leading-relaxed">
                      &ldquo;{c.highlightedText}&rdquo;
                    </p>
                  </div>
                )}

                {editingId === c.id ? (
                  <div className="rounded-2xl bg-[#faf3f4] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(Object.keys(COMMENT_TYPE_LABELS) as CommentKind[]).map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => setEditType(kind)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                            editType === kind
                              ? 'bg-[#7d061d] text-white'
                              : 'bg-white text-[#584141] hover:bg-[#fff0ef]'
                          }`}
                        >
                          {COMMENT_TYPE_LABELS[kind].label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      autoFocus
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Perbarui isi catatan Anda..."
                      className="w-full rounded-xl bg-white px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:ring-2 focus:ring-[#7d061d]/20"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={cancelEdit}
                        className={btnSoft}
                      >
                        <X className="w-3.5 h-3.5" />
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void handleSaveEdit(c)}
                        className={btnPrimary}
                      >
                        <Save className="w-3.5 h-3.5" />
                        {busyId === c.id ? 'Menyimpan...' : 'Simpan Catatan'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#251818] whitespace-pre-wrap leading-relaxed">
                    {c.content}
                  </p>
                )}

                {c.replies && c.replies.length > 0 && (
                  <div className="space-y-2 border-l-2 border-[#ead6d8] pl-3">
                    {c.replies.map((reply) => (
                      <div key={reply.id} className="rounded-xl bg-[#faf7f7] px-3 py-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] font-semibold text-[#584141]">
                            {reply.author.name} · {new Date(reply.createdAt).toLocaleString('id-ID', {
                              day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                            })}
                          </p>
                          {reply.canEdit && editingReplyId !== reply.id && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                aria-label="Edit balasan"
                                title="Edit balasan"
                                className="rounded-full p-1 text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d]"
                                onClick={() => {
                                  setEditingReplyId(reply.id)
                                  setEditReplyContent(reply.content)
                                }}
                              ><Pencil className="h-3 w-3" /></button>
                              {reply.canDelete && (
                                <button
                                  type="button"
                                  aria-label="Hapus balasan"
                                  title="Hapus balasan"
                                  disabled={replyBusyId === reply.id}
                                  className="rounded-full p-1 text-red-700 hover:bg-red-50 disabled:opacity-40"
                                  onClick={() => void handleDeleteReply(reply)}
                                ><Trash2 className="h-3 w-3" /></button>
                              )}
                            </div>
                          )}
                        </div>
                        {editingReplyId === reply.id ? (
                          <div className="mt-2 space-y-2">
                            <textarea
                              rows={2}
                              maxLength={1500}
                              autoFocus
                              value={editReplyContent}
                              onChange={(e) => setEditReplyContent(e.target.value)}
                              className="w-full rounded-lg bg-white px-2.5 py-2 text-sm text-[#251818] outline-none focus:ring-2 focus:ring-[#7d061d]/20"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button type="button" className={btnSoft} onClick={() => setEditingReplyId(null)}>Batal</button>
                              <button
                                type="button"
                                className={btnPrimary}
                                disabled={replyBusyId === reply.id || editReplyContent.trim().length < 3}
                                onClick={() => void handleSaveReply(reply)}
                              ><Save className="h-3 w-3" />Simpan Balasan</button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[#251818]">{reply.content}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {c.canReply && (replyingId === c.id ? (
                  <div className="space-y-2 rounded-2xl bg-[#faf3f4] p-3">
                    <textarea
                      rows={2}
                      autoFocus
                      maxLength={1500}
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder={`Balas catatan ${c.author.name}...`}
                      className="w-full rounded-xl bg-white px-3 py-2 text-sm text-[#251818] outline-none focus:ring-2 focus:ring-[#7d061d]/20"
                    />
                    <div className="flex justify-end gap-2">
                      <button type="button" className={btnSoft} onClick={() => {
                        setReplyingId(null)
                        setReplyContent('')
                      }}>Batal</button>
                      <button
                        type="button"
                        className={btnPrimary}
                        disabled={replyBusyId === c.id || replyContent.trim().length < 3}
                        onClick={() => void handleReply(c)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        {replyBusyId === c.id ? 'Mengirim...' : 'Kirim Balasan'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={btnSoft}
                    onClick={() => {
                      setReplyingId(c.id)
                      setReplyContent('')
                    }}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Balas{c.replies?.length ? ` (${c.replies.length})` : ''}
                  </button>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {c.status === 'resolved' ? (
                    <p className="text-[11px] text-[#004441] font-medium">
                      ✓ Sudah diperbaiki{c.resolver ? ` oleh ${c.resolver.name}` : ''}
                    </p>
                  ) : (
                    <span />
                  )}
                  {buildCommentLocationHref(c) && (
                    <Link
                      href={buildCommentLocationHref(c)!}
                      className="inline-flex items-center gap-1 rounded-full bg-[#fff0ef] px-3 py-1 text-[11px] font-semibold text-[#7d061d] hover:bg-[#ffe4e2] transition"
                    >
                      Buka Lokasi Catatan
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <CommentQuickModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        languageId={currentLang?.id}
        langCode={selectedLang}
        targetType="language"
        targetId={currentLang?.id ?? selectedLang}
        targetLabel={currentLang?.name ?? selectedLang.toUpperCase()}
        onNotify={onNotify}
        onSubmitted={() => void load()}
      />
    </div>
  )
}
