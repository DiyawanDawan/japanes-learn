'use client'

import { ArrowLeft, BookOpen, Check, Gamepad2, Lock, RefreshCw, Save, Search, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import AdminShell from '@/components/admin/AdminShell'

type ContentTypeKey = 'chars' | 'words' | 'sentences' | 'meaning' | 'arrange'

const CONTENT_TYPE_OPTIONS: Array<{
  key: ContentTypeKey
  label: string
  hint: string
  badgeCls: string
  activeCls: string
}> = [
  {
    key: 'chars',
    label: 'Huruf (Kana)',
    hint: 'Pilih grup huruf Hiragana',
    badgeCls: 'bg-[#9e2431]/10 text-[#9e2431]',
    activeCls: 'bg-[#9e2431] text-white border-[#9e2431]',
  },
  {
    key: 'words',
    label: 'Kosakata (Kata)',
    hint: 'Latih baca & hafal kata',
    badgeCls: 'bg-[#005e5a]/10 text-[#005e5a]',
    activeCls: 'bg-[#005e5a] text-white border-[#005e5a]',
  },
  {
    key: 'meaning',
    label: 'Cari Arti Kata',
    hint: 'Tebak arti dari kosakata',
    badgeCls: 'bg-amber-100 text-amber-800',
    activeCls: 'bg-amber-700 text-white border-amber-700',
  },
  {
    key: 'arrange',
    label: 'Susun Kata',
    hint: 'Rangkai huruf menjadi kata',
    badgeCls: 'bg-sky-100 text-sky-800',
    activeCls: 'bg-sky-700 text-white border-sky-700',
  },
  {
    key: 'sentences',
    label: 'Susun Kalimat',
    hint: 'Latih baca & susun kalimat',
    badgeCls: 'bg-[#6d28d9]/10 text-[#6d28d9]',
    activeCls: 'bg-[#6d28d9] text-white border-[#6d28d9]',
  },
]

interface UnitSummary {
  id: string
  unitNumber: number
  title: string
  kind?: string
}

interface CharPreview {
  id: string
  char: string
  romaji: string
  group: string
  isDakuten: boolean
  mnemonic: string | null
}

interface WordPreview {
  id: string
  word: string
  romaji: string
  meaningId: string
  category: string
}

interface SentencePreview {
  id: string
  sentence: string
  romaji: string
  meaningId: string
  level: number
}

interface ItemDetail {
  id: string
  unitId: string
  sectionKey: string
  stepNumber: number
  title: string
  subtitle: string
  materialNotes: string | null
  contentType: string
  contentTypes?: string[]
  groups: string[]
  wordCategories: string[]
  wordIds: string[]
  sentenceLevels: number[]
  sentenceIds: string[]
  iconKey: string
  minUnlockedLevel: number
  totalParts: number
  partLabels: string[]
  isActive: boolean
  order: number
  unit: {
    id: string
    unitNumber: number
    title: string
    kind?: string
    section: { id: string; sectionNumber: number; title: string } | null
  }
}

const inputCls =
  'w-full rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b] outline-none focus:border-[#9e2431] focus:ring-2 focus:ring-[#9e2431]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9e2431] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#821c27] disabled:opacity-50 cursor-pointer'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f9eaed] px-3 py-2 text-xs font-semibold text-[#6f4e56] hover:bg-[#f0d3d9] cursor-pointer'

const ICON_KEYS = [
  'grid',
  'style',
  'book',
  'pen',
  'edit',
  'headphones',
  'gamepad',
  'layers',
  'keyboard',
  'extension',
  'rocket',
  'schedule',
  'sword',
]

export default function AdminItemDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const itemId = params?.id ?? ''

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null)
  const [previewSearch, setPreviewSearch] = useState('')
  const [previewTab, setPreviewTab] = useState<'chars' | 'words' | 'sentences'>('chars')

  const [item, setItem] = useState<ItemDetail | null>(null)
  const [units, setUnits] = useState<UnitSummary[]>([])
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableWordCategories, setAvailableWordCategories] = useState<string[]>([])
  const [availableWords, setAvailableWords] = useState<WordPreview[]>([])
  const [availableSentenceLevels, setAvailableSentenceLevels] = useState<number[]>([])
  const [availableSentences, setAvailableSentences] = useState<SentencePreview[]>([])
  const [matchedChars, setMatchedChars] = useState<CharPreview[]>([])
  const [matchedWords, setMatchedWords] = useState<WordPreview[]>([])
  const [matchedSentences, setMatchedSentences] = useState<SentencePreview[]>([])

  const [form, setForm] = useState({
    unitId: '',
    sectionKey: '',
    stepNumber: 1,
    order: 1,
    title: '',
    subtitle: '',
    materialNotes: '',
    contentTypes: ['chars'] as ContentTypeKey[],
    groups: [] as string[],
    wordCategories: [] as string[],
    wordIds: [] as string[],
    sentenceLevels: [] as number[],
    sentenceIds: [] as string[],
    iconKey: 'book',
    minUnlockedLevel: 1,
    totalParts: 4,
    partLabels: 'Kenali, Latih, Ulang, Ujian',
    isActive: true,
  })

  const notify = (msg: string, isError = false) => {
    setToast({ msg, isError })
    window.setTimeout(() => setToast(null), isError ? 5000 : 3200)
  }

  const load = useCallback(async () => {
    if (!itemId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/unit-items/${encodeURIComponent(itemId)}`)
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message || 'Gagal memuat detail materi / game.')
        return
      }
      const d = json.data as ItemDetail
      const rawTypes = Array.isArray(d.contentTypes) && d.contentTypes.length > 0
        ? d.contentTypes
        : [d.contentType || 'chars']
      const validTypes = rawTypes.filter((t): t is ContentTypeKey =>
        CONTENT_TYPE_OPTIONS.some((opt) => opt.key === t),
      )
      const resolvedTypes: ContentTypeKey[] = validTypes.length > 0 ? validTypes : ['chars']

      setItem(d)
      setUnits(json.units ?? [])
      setAvailableGroups(json.availableGroups ?? [])
      setAvailableWordCategories(json.availableWordCategories ?? [])
      setAvailableWords(json.availableWords ?? [])
      setAvailableSentenceLevels(json.availableSentenceLevels ?? [])
      setAvailableSentences(json.availableSentences ?? [])
      setMatchedChars(json.preview?.matchedChars ?? [])
      setMatchedWords(json.preview?.matchedWords ?? [])
      setMatchedSentences(json.preview?.matchedSentences ?? [])

      if (resolvedTypes.includes('chars')) setPreviewTab('chars')
      else if (resolvedTypes.includes('words') || resolvedTypes.includes('meaning') || resolvedTypes.includes('arrange')) {
        setPreviewTab('words')
      } else setPreviewTab('sentences')

      setForm({
        unitId: d.unitId,
        sectionKey: d.sectionKey,
        stepNumber: d.stepNumber,
        order: d.order,
        title: d.title,
        subtitle: d.subtitle,
        materialNotes: d.materialNotes ?? '',
        contentTypes: resolvedTypes,
        groups: [...(d.groups ?? [])],
        wordCategories: [...(d.wordCategories ?? [])],
        wordIds: [...(d.wordIds ?? [])],
        sentenceLevels: [...(d.sentenceLevels ?? [])],
        sentenceIds: [...(d.sentenceIds ?? [])],
        iconKey: d.iconKey || 'book',
        minUnlockedLevel: d.minUnlockedLevel || 1,
        totalParts: d.totalParts || 4,
        partLabels: (d.partLabels ?? []).join(', '),
        isActive: d.isActive,
      })
    } catch {
      setError('Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }, [itemId])

  useEffect(() => {
    load()
  }, [load])

  const toggleContentType = (key: ContentTypeKey) => {
    setForm((prev) => {
      const exists = prev.contentTypes.includes(key)
      if (exists && prev.contentTypes.length === 1) {
        notify('Minimal harus memilih 1 jenis materi.', true)
        return prev
      }
      const next = exists
        ? prev.contentTypes.filter((k) => k !== key)
        : [...prev.contentTypes, key]
      return { ...prev, contentTypes: next }
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.contentTypes.length === 0) {
      notify('Pilih minimal 1 jenis materi.', true)
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/unit-items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: itemId, ...form }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        notify('Perubahan berhasil disimpan (multi-materi aktif).')
        load()
      } else {
        notify(json.message || 'Gagal menyimpan perubahan.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!item) return
    if (!window.confirm(`Hapus "${item.title}" dari unit "${item.unit.title}"?`)) return
    try {
      const res = await fetch(`/api/admin/unit-items?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        router.push(`/admin/units/${encodeURIComponent(item.unitId)}`)
      } else {
        notify(json.message || 'Gagal menghapus data.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    }
  }

  const isGame = item?.unit.kind === 'game'
  const showCharsPicker = form.contentTypes.includes('chars')
  const showWordsPicker =
    form.contentTypes.includes('words') ||
    form.contentTypes.includes('meaning') ||
    form.contentTypes.includes('arrange')
  const showSentencesPicker = form.contentTypes.includes('sentences')

  const term = previewSearch.trim().toLowerCase()
  const toggleStr = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
  const toggleNum = (list: number[], value: number) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value]

  const activePreviewChars = showCharsPicker ? matchedChars : []
  const activePreviewWords = showWordsPicker ? matchedWords : []
  const activePreviewSentences = showSentencesPicker ? matchedSentences : []
  const totalPreviewCount =
    activePreviewChars.length + activePreviewWords.length + activePreviewSentences.length

  const filteredChars = activePreviewChars.filter(
    (c) => !term || c.char.includes(term) || c.romaji.toLowerCase().includes(term) || c.group.toLowerCase().includes(term),
  )
  const filteredWords = activePreviewWords.filter(
    (w) =>
      !term ||
      w.word.includes(term) ||
      w.romaji.toLowerCase().includes(term) ||
      w.meaningId.toLowerCase().includes(term) ||
      w.category.toLowerCase().includes(term),
  )
  const filteredSentences = activePreviewSentences.filter(
    (s) =>
      !term ||
      s.sentence.includes(term) ||
      s.romaji.toLowerCase().includes(term) ||
      s.meaningId.toLowerCase().includes(term),
  )

  return (
    <AdminShell
      activeTab={isGame ? 'games' : 'units'}
      title={item?.title ?? 'Detail Materi / Game'}
      subtitle={
        item
          ? `${isGame ? 'Stage Arena Game' : 'Materi Belajar'} • Unit ${item.unit.unitNumber}: ${item.unit.title.replace(/^Unit \d+:\s*/i, '')}`
          : 'Memuat data dari server...'
      }
      headerActions={
        <>
          {item && (
            <Link href={`/admin/units/${encodeURIComponent(item.unitId)}`} className={btnSoft}>
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Unit
            </Link>
          )}
          <button type="button" onClick={load} className={btnSoft}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          {item && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        {toast && (
          <div
            role={toast.isError ? 'alert' : 'status'}
            className={`rounded-2xl px-4 py-3 text-xs font-bold ${
              toast.isError
                ? 'bg-red-50 text-red-800 border border-red-200'
                : 'bg-[#005e5a]/10 text-[#005e5a] border border-[#005e5a]/25'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border border-[#f0dce0] bg-white p-12 text-center text-sm text-[#6f4e56]">
            Memuat detail lengkap...
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 space-y-3 text-sm text-red-800">
            <p className="font-bold">{error}</p>
            <Link href="/admin" className={btnSoft}>
              Kembali ke Dashboard Admin
            </Link>
          </div>
        ) : item ? (
          <>
            {/* Hero Summary */}
            <section className="rounded-3xl border border-[#f0dce0] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span
                    className={`w-11 h-11 rounded-2xl text-white flex items-center justify-center shrink-0 ${
                      isGame ? 'bg-[#005e5a]' : 'bg-[#9e2431]'
                    }`}
                  >
                    {isGame ? <Gamepad2 className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
                  </span>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {form.contentTypes.map((ct) => {
                        const opt = CONTENT_TYPE_OPTIONS.find((o) => o.key === ct)
                        if (!opt) return null
                        return (
                          <span
                            key={ct}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${opt.badgeCls}`}
                          >
                            {opt.label}
                          </span>
                        )
                      })}
                    </div>
                    <p className="text-xs text-[#6f4e56]">{item.subtitle || '—'}</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    item.isActive
                      ? 'bg-[#005e5a]/10 text-[#005e5a]'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {item.isActive ? 'Aktif di Aplikasi' : 'Disembunyikan'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#fdf4f5] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Jumlah Jenis</p>
                  <p className="mt-1 text-sm font-bold text-[#2b171b]">
                    {form.contentTypes.length} jenis aktif
                  </p>
                </div>
                <div className="rounded-2xl bg-[#fdf4f5] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Total Materi</p>
                  <p className="mt-1 text-sm font-bold text-[#005e5a] tabular-nums">
                    {totalPreviewCount} item
                  </p>
                </div>
                <div className="rounded-2xl bg-[#fdf4f5] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Syarat Buka</p>
                  <p className="mt-1 text-sm font-bold text-[#2b171b] flex items-center gap-1">
                    {item.minUnlockedLevel > 1 && <Lock className="w-3.5 h-3.5 text-amber-700" />}
                    Minimal Level {item.minUnlockedLevel}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#fdf4f5] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-[#6f4e56]">Sub-bagian</p>
                  <p className="mt-1 text-sm font-bold text-[#9e2431]">
                    {item.totalParts || 4} bagian
                  </p>
                </div>
              </div>
            </section>

            {/* Form Pengaturan Lengkap */}
            <form
              onSubmit={handleSave}
              className="rounded-3xl border border-[#f0dce0] bg-white p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#2b171b]">
                    Pengaturan &amp; Multi-Materi
                  </h2>
                  <p className="text-xs text-[#6f4e56]">
                    Anda dapat mengaktifkan lebih dari satu jenis materi sekaligus (mis. Kosakata + Cari Arti Kata + Susun Kalimat).
                  </p>
                </div>
                <button type="submit" disabled={saving} className={btnPrimary}>
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <div className="col-span-2">
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Judul</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Subjudul</label>
                  <input
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Unit Tujuan</label>
                  <select
                    value={form.unitId}
                    onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                    className={inputCls}
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unitNumber}: {u.title.replace(/^Unit \d+:\s*/i, '')} ({u.kind === 'game' ? 'Game' : 'Belajar'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Jenis Aktivitas</label>
                  <input
                    required
                    value={form.sectionKey}
                    onChange={(e) => setForm({ ...form, sectionKey: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">No. Step</label>
                  <input
                    type="number"
                    min={1}
                    value={form.stepNumber}
                    onChange={(e) => setForm({ ...form, stepNumber: Number(e.target.value) })}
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
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Min. Level</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.minUnlockedLevel}
                    onChange={(e) => setForm({ ...form, minUnlockedLevel: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Jumlah Bagian</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={form.totalParts}
                    onChange={(e) =>
                      setForm({ ...form, totalParts: Math.max(1, Math.min(12, Number(e.target.value) || 4)) })
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">Ikon</label>
                  <select
                    value={form.iconKey}
                    onChange={(e) => setForm({ ...form, iconKey: e.target.value })}
                    className={inputCls}
                  >
                    {ICON_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Multi-Select Jenis Konten */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#6f4e56]">
                  Jenis Materi (bisa pilih lebih dari 1 — {form.contentTypes.length} dipilih)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {CONTENT_TYPE_OPTIONS.map((opt) => {
                    const active = form.contentTypes.includes(opt.key)
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleContentType(opt.key)}
                        className={`rounded-2xl border px-3 py-2.5 text-left transition cursor-pointer ${
                          active
                            ? opt.activeCls
                            : 'bg-white border-[#e7cdd2] text-[#2b171b] hover:bg-[#fdf4f5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <p className={`mt-0.5 text-[10px] ${active ? 'text-white/85' : 'text-[#6f4e56]'}`}>
                          {opt.hint}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">
                    Label Sub-bagian (pisahkan dengan koma)
                  </label>
                  <input
                    value={form.partLabels}
                    onChange={(e) => setForm({ ...form, partLabels: e.target.value })}
                    placeholder="Kenali, Latih, Ulang, Ujian"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6f4e56]">
                    Panduan / Keterangan Materi
                  </label>
                  <input
                    value={form.materialNotes}
                    onChange={(e) => setForm({ ...form, materialNotes: e.target.value })}
                    placeholder="Ringkasan materi yang dipelajari..."
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Pickers shown simultaneously for ALL selected types */}
              {showCharsPicker && (
                <div className="space-y-2 rounded-2xl bg-[#fdf4f5] border border-[#f0dce0] p-4">
                  <p className="text-xs font-bold text-[#9e2431]">
                    1. Cakupan Huruf (Kana) — {form.groups.length === 0 ? 'Semua huruf' : `${form.groups.length} grup dipilih`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableGroups.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setForm({ ...form, groups: toggleStr(form.groups, g) })}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          form.groups.includes(g)
                            ? 'bg-[#9e2431] text-white'
                            : 'bg-white border border-[#e7cdd2] text-[#6f4e56]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showWordsPicker && (
                <div className="space-y-3 rounded-2xl bg-[#005e5a]/5 border border-[#cde0df] p-4">
                  <p className="text-xs font-bold text-[#005e5a]">
                    2. Cakupan Kosakata (dipakai untuk Kosakata / Cari Arti / Susun Kata) —{' '}
                    {form.wordCategories.length === 0 ? 'Semua kategori' : `${form.wordCategories.length} kategori`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableWordCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setForm({ ...form, wordCategories: toggleStr(form.wordCategories, cat) })
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          form.wordCategories.includes(cat)
                            ? 'bg-[#005e5a] text-white'
                            : 'bg-white border border-[#cde0df] text-[#005e5a]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] font-semibold text-[#005e5a]">
                    Atau pilih kata spesifik ({form.wordIds.length} dipilih)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-60 overflow-y-auto pr-1">
                    {availableWords.map((w) => {
                      const selected = form.wordIds.includes(w.id)
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setForm({ ...form, wordIds: toggleStr(form.wordIds, w.id) })}
                          className={`rounded-xl px-2.5 py-1.5 text-left text-xs border cursor-pointer ${
                            selected
                              ? 'bg-[#005e5a] text-white border-[#005e5a]'
                              : 'bg-white text-[#2b171b] border-[#d7e6e5]'
                          }`}
                        >
                          <p className="font-bold font-jp-serif">{w.word}</p>
                          <p className={`text-[10px] ${selected ? 'text-white/80' : 'text-[#6f4e56]'}`}>
                            {w.romaji} • {w.meaningId}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {showSentencesPicker && (
                <div className="space-y-3 rounded-2xl bg-[#6d28d9]/5 border border-[#ddd6fe] p-4">
                  <p className="text-xs font-bold text-[#6d28d9]">
                    3. Cakupan Kalimat Baca / Susun Kalimat —{' '}
                    {form.sentenceLevels.length === 0 ? 'Semua level' : `${form.sentenceLevels.length} level`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableSentenceLevels.map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() =>
                          setForm({ ...form, sentenceLevels: toggleNum(form.sentenceLevels, lv) })
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          form.sentenceLevels.includes(lv)
                            ? 'bg-[#6d28d9] text-white'
                            : 'bg-white border border-[#ddd6fe] text-[#6d28d9]'
                        }`}
                      >
                        Level {lv}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] font-semibold text-[#6d28d9]">
                    Atau pilih kalimat spesifik ({form.sentenceIds.length} dipilih)
                  </p>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {availableSentences.map((s) => {
                      const selected = form.sentenceIds.includes(s.id)
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            setForm({ ...form, sentenceIds: toggleStr(form.sentenceIds, s.id) })
                          }
                          className={`w-full rounded-xl px-3 py-2 text-left text-xs border cursor-pointer ${
                            selected
                              ? 'bg-[#6d28d9] text-white border-[#6d28d9]'
                              : 'bg-white text-[#2b171b] border-[#e5e0f8]'
                          }`}
                        >
                          <p className="font-bold font-jp-serif">{s.sentence}</p>
                          <p className={`text-[10px] ${selected ? 'text-white/80' : 'text-[#6f4e56]'}`}>
                            {s.romaji} — {s.meaningId} (Lv.{s.level})
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold text-[#2b171b] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Tampilkan di aplikasi
              </label>
            </form>

            {/* Full-page Tabbed Preview for ALL active material types */}
            <section className="rounded-3xl border border-[#f0dce0] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#2b171b]">
                    Daftar Materi Terpasang ({totalPreviewCount} item)
                  </h2>
                  <p className="text-xs text-[#6f4e56]">
                    Pratinjau gabungan sesuai jenis materi yang Anda pilih di atas.
                  </p>
                </div>
                <div className="relative min-w-[220px]">
                  <Search className="w-4 h-4 text-[#9a737c] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={previewSearch}
                    onChange={(e) => setPreviewSearch(e.target.value)}
                    placeholder="Cari dalam daftar..."
                    className={`${inputCls} pl-9`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {showCharsPicker && (
                  <button
                    type="button"
                    onClick={() => setPreviewTab('chars')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      previewTab === 'chars' ? 'bg-[#9e2431] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Huruf ({activePreviewChars.length})
                  </button>
                )}
                {showWordsPicker && (
                  <button
                    type="button"
                    onClick={() => setPreviewTab('words')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      previewTab === 'words' ? 'bg-[#005e5a] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Kosakata ({activePreviewWords.length})
                  </button>
                )}
                {showSentencesPicker && (
                  <button
                    type="button"
                    onClick={() => setPreviewTab('sentences')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      previewTab === 'sentences' ? 'bg-[#6d28d9] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Kalimat ({activePreviewSentences.length})
                  </button>
                )}
              </div>

              {previewTab === 'words' && showWordsPicker ? (
                filteredWords.length === 0 ? (
                  <p className="rounded-2xl bg-[#fdf4f5] p-6 text-center text-xs text-[#6f4e56]">
                    Tidak ada kosakata yang cocok.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#f0dce0]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Kata</th>
                          <th className="px-4 py-3">Romaji</th>
                          <th className="px-4 py-3">Arti</th>
                          <th className="px-4 py-3">Kategori</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f5e6e9]">
                        {filteredWords.map((w) => (
                          <tr key={w.id}>
                            <td className="px-4 py-2.5 font-jp-serif text-base font-bold text-[#9e2431]">
                              {w.word}
                            </td>
                            <td className="px-4 py-2.5 font-semibold">{w.romaji}</td>
                            <td className="px-4 py-2.5">{w.meaningId}</td>
                            <td className="px-4 py-2.5">
                              <span className="rounded-full bg-[#005e5a]/10 px-2 py-0.5 text-[11px] font-bold text-[#005e5a]">
                                {w.category}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : previewTab === 'sentences' && showSentencesPicker ? (
                filteredSentences.length === 0 ? (
                  <p className="rounded-2xl bg-[#fdf4f5] p-6 text-center text-xs text-[#6f4e56]">
                    Tidak ada kalimat yang cocok.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#f0dce0]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Level</th>
                          <th className="px-4 py-3">Kalimat</th>
                          <th className="px-4 py-3">Romaji</th>
                          <th className="px-4 py-3">Arti</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f5e6e9]">
                        {filteredSentences.map((s) => (
                          <tr key={s.id}>
                            <td className="px-4 py-2.5 font-bold text-[#6d28d9]">Lv.{s.level}</td>
                            <td className="px-4 py-2.5 font-jp-serif text-sm font-bold">{s.sentence}</td>
                            <td className="px-4 py-2.5 text-[#6f4e56]">{s.romaji}</td>
                            <td className="px-4 py-2.5">{s.meaningId}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : showCharsPicker ? (
                filteredChars.length === 0 ? (
                  <p className="rounded-2xl bg-[#fdf4f5] p-6 text-center text-xs text-[#6f4e56]">
                    Tidak ada huruf yang cocok.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2.5">
                    {filteredChars.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl border border-[#f0dce0] bg-[#fdf8f9] p-3 text-center"
                      >
                        <p className="font-jp-serif text-2xl font-bold text-[#9e2431]">{c.char}</p>
                        <p className="text-xs font-bold text-[#2b171b]">{c.romaji}</p>
                        <p className="text-[10px] text-[#6f4e56]">{c.group}</p>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <p className="rounded-2xl bg-[#fdf4f5] p-6 text-center text-xs text-[#6f4e56]">
                  Pilih tab jenis materi di atas untuk melihat daftar item.
                </p>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AdminShell>
  )
}
