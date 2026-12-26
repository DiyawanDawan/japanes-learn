'use client'

import { ArrowLeft, Check, Lock, Save, Search, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { RequestAccessModal } from '@/components/admin/AdminCollaboratorsTab'
import { useAdminConfirm } from '@/components/admin/AdminConfirmDialog'
import AdminMaterialItemsPanel from '@/components/admin/AdminMaterialItemsPanel'
import AdminShell from '@/components/admin/AdminShell'
import JapanLoading from '@/components/admin/JapanLoading'
import type { LanguagePermissions } from '@/components/admin/types'
import { SCRIPT_META, type JapaneseScript } from '@/lib/japaneseScript'
import { formatProficiencyLevel } from '@/lib/levelLabels'

type ContentTypeKey = 'chars' | 'words' | 'sentences' | 'meaning' | 'arrange'

const CONTENT_TYPE_OPTIONS: Array<{
  key: ContentTypeKey
  label: string
}> = [
  { key: 'chars', label: 'Huruf (Kana)' },
  { key: 'words', label: 'Kosakata' },
  { key: 'meaning', label: 'Cari Arti Kata' },
  { key: 'arrange', label: 'Susun Kata' },
  { key: 'sentences', label: 'Susun Kalimat' },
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
  script?: string
  isDakuten: boolean
  mnemonic: string | null
}

interface WordPreview {
  id: string
  word: string
  romaji: string
  meaningId: string
  category: string
  script?: string
}

interface SentencePreview {
  id: string
  sentence: string
  romaji: string
  meaningId: string
  level: number
  script?: string
}

interface ItemDetail {
  id: string
  languageId?: string
  unitId: string
  levelId?: string | null
  curriculumUnitId?: string | null
  sectionKey: string
  stepNumber: number
  title: string
  subtitle: string
  materialNotes: string | null
  contentType: string
  contentTypes?: string[]
  scripts?: string[]
  groups: string[]
  wordCategories: string[]
  wordIds: string[]
  sentenceLevels: number[]
  sentenceIds: string[]
  iconKey: string
  minUnlockedLevel: number
  xpReward?: number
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
  'w-full rounded-xl border border-[#dfbfbe]/80 bg-[#fff0ef]/60 px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white focus:ring-2 focus:ring-[#7d061d]/10'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe9e8] cursor-pointer whitespace-nowrap'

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
  const confirm = useAdminConfirm()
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
  const [languageInfo, setLanguageInfo] = useState<{
    id: string
    code: string
    name: string
    flagEmoji?: string
  } | null>(null)
  const [permissions, setPermissions] = useState<LanguagePermissions | null>(null)
  const [canEditItem, setCanEditItem] = useState(false)
  const [requestModalOpen, setRequestModalOpen] = useState(false)
  const [units, setUnits] = useState<UnitSummary[]>([])
  const [availableLevels, setAvailableLevels] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [availableCurriculumUnits, setAvailableCurriculumUnits] = useState<Array<{ id: string; levelId: string; title: string }>>([])
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableScripts, setAvailableScripts] = useState<JapaneseScript[]>([])
  const [availableChars, setAvailableChars] = useState<CharPreview[]>([])
  const [availableWordCategories, setAvailableWordCategories] = useState<string[]>([])
  const [availableWords, setAvailableWords] = useState<WordPreview[]>([])
  const [availableSentenceLevels, setAvailableSentenceLevels] = useState<number[]>([])
  const [availableSentences, setAvailableSentences] = useState<SentencePreview[]>([])

  const [form, setForm] = useState({
    unitId: '',
    levelId: '',
    curriculumUnitId: '',
    sectionKey: '',
    stepNumber: 1,
    order: 1,
    title: '',
    subtitle: '',
    materialNotes: '',
    contentTypes: ['chars'] as ContentTypeKey[],
    scripts: [] as string[],
    groups: [] as string[],
    wordCategories: [] as string[],
    wordIds: [] as string[],
    sentenceLevels: [] as number[],
    sentenceIds: [] as string[],
    iconKey: 'book',
    minUnlockedLevel: 1,
    xpReward: 20,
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
      const rawTypes =
        Array.isArray(d.contentTypes) && d.contentTypes.length > 0
          ? d.contentTypes
          : [d.contentType || 'chars']
      const validTypes = rawTypes.filter((t): t is ContentTypeKey =>
        CONTENT_TYPE_OPTIONS.some((opt) => opt.key === t),
      )
      const resolvedTypes: ContentTypeKey[] = validTypes.length > 0 ? validTypes : ['chars']

      setItem(d)
      setLanguageInfo(json.language ?? null)
      setPermissions(json.permissions ?? null)
      setCanEditItem(
        typeof json.canEditItem === 'boolean'
          ? json.canEditItem
          : Boolean(json.permissions?.canEditLanguage),
      )
      setUnits(json.units ?? [])
      setAvailableLevels(json.availableLevels ?? [])
      setAvailableCurriculumUnits(json.availableCurriculumUnits ?? [])
      setAvailableGroups(json.availableGroups ?? [])
      setAvailableScripts(json.availableScripts ?? [])
      setAvailableChars(json.availableChars ?? json.preview?.matchedChars ?? [])
      setAvailableWordCategories(json.availableWordCategories ?? [])
      setAvailableWords(json.availableWords ?? [])
      setAvailableSentenceLevels(json.availableSentenceLevels ?? [])
      setAvailableSentences(json.availableSentences ?? [])

      if (resolvedTypes.includes('chars')) setPreviewTab('chars')
      else if (
        resolvedTypes.includes('words') ||
        resolvedTypes.includes('meaning') ||
        resolvedTypes.includes('arrange')
      ) {
        setPreviewTab('words')
      } else setPreviewTab('sentences')

      setForm({
        unitId: d.unitId,
        levelId: d.levelId ?? '',
        curriculumUnitId: d.curriculumUnitId ?? '',
        sectionKey: d.sectionKey,
        stepNumber: d.stepNumber,
        order: d.order,
        title: d.title,
        subtitle: d.subtitle,
        materialNotes: d.materialNotes ?? '',
        contentTypes: resolvedTypes,
        scripts: [...(d.scripts ?? [])],
        groups: [...(d.groups ?? [])],
        wordCategories: [...(d.wordCategories ?? [])],
        wordIds: [...(d.wordIds ?? [])],
        sentenceLevels: [...(d.sentenceLevels ?? [])],
        sentenceIds: [...(d.sentenceIds ?? [])],
        iconKey: d.iconKey || 'book',
        minUnlockedLevel: d.minUnlockedLevel || 1,
        xpReward: d.xpReward ?? 20,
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

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault()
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
        notify('Perubahan berhasil disimpan.')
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
    const ok = await confirm({
      title: 'Hapus Materi dari Unit',
      message: `Hapus "${item.title}" dari unit "${item.unit.title}"?\nTindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const res = await fetch(`/api/admin/unit-items?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        router.push(`/admin?tab=${item.unit.kind === 'game' ? 'games' : 'units'}`)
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

  const scriptMatches = (scriptVal?: string) => {
    if (form.scripts.length === 0) return true
    return form.scripts.includes(String(scriptVal || 'hiragana').toLowerCase())
  }
  const scriptMeta = (scriptVal?: string) => {
    const key = String(scriptVal || 'hiragana').toLowerCase() as JapaneseScript
    return SCRIPT_META[key] ?? SCRIPT_META.hiragana
  }

  const matchedChars = availableChars.filter(
    (c) =>
      scriptMatches(c.script) &&
      (form.groups.length === 0 || form.groups.includes(c.group)),
  )
  const matchedWords =
    form.wordIds.length > 0
      ? availableWords.filter((w) => form.wordIds.includes(w.id))
      : availableWords.filter(
          (w) =>
            scriptMatches(w.script) &&
            (form.wordCategories.length === 0 || form.wordCategories.includes(w.category)),
        )
  const matchedSentences =
    form.sentenceIds.length > 0
      ? availableSentences.filter((s) => form.sentenceIds.includes(s.id))
      : availableSentences.filter(
          (s) =>
            scriptMatches(s.script) &&
            (form.sentenceLevels.length === 0 || form.sentenceLevels.includes(s.level)),
        )

  const pickerWords = availableWords.filter(
    (w) => scriptMatches(w.script) || form.wordIds.includes(w.id),
  )
  const pickerSentences = availableSentences.filter(
    (s) => scriptMatches(s.script) || form.sentenceIds.includes(s.id),
  )

  const activePreviewChars = showCharsPicker ? matchedChars : []
  const activePreviewWords = showWordsPicker ? matchedWords : []
  const activePreviewSentences = showSentencesPicker ? matchedSentences : []
  const totalPreviewCount =
    activePreviewChars.length + activePreviewWords.length + activePreviewSentences.length

  const filteredChars = activePreviewChars.filter(
    (c) =>
      !term ||
      c.char.includes(term) ||
      c.romaji.toLowerCase().includes(term) ||
      c.group.toLowerCase().includes(term),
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

  const resolvedPreviewTab =
    previewTab === 'chars' && showCharsPicker
      ? 'chars'
      : previewTab === 'words' && showWordsPicker
        ? 'words'
        : previewTab === 'sentences' && showSentencesPicker
          ? 'sentences'
          : showCharsPicker
            ? 'chars'
            : showWordsPicker
              ? 'words'
              : 'sentences'

  return (
    <AdminShell
      activeTab={isGame ? 'games' : 'units'}
      title={item?.title ?? 'Atur Materi'}
      hidePageHeader
    >
      <div className="space-y-6">
        {toast && (
          <div
            role={toast.isError ? 'alert' : 'status'}
            className={`fixed bottom-5 right-5 z-50 rounded-2xl px-4 py-3 text-xs font-bold shadow-lg ${
              toast.isError ? 'bg-red-700 text-white' : 'bg-[#004441] text-white'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border border-[#dfbfbe]/50 bg-white p-6">
            <JapanLoading message="Memuat editor materi..." />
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
            {/* Stitch Contextual Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <Link
                  href={`/admin?tab=${isGame ? 'games' : 'units'}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7d061d] hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke {isGame ? 'Arena Game' : 'Materi Belajar'}</span>
                </Link>
                <h1 className="text-[22px] font-bold tracking-tight text-[#251818] truncate">
                  {canEditItem ? (isGame ? 'Atur Stage' : 'Atur Materi') : (isGame ? 'Lihat Stage' : 'Lihat Materi')}:{' '}
                  {form.title || item.title}
                </h1>
                <p className="text-xs text-[#584141]">
                  {item.unit.title} • Step #{form.stepNumber}
                </p>
              </div>

              {canEditItem ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#dfbfbe]/70 text-xs font-semibold text-[#251818] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="rounded text-[#7d061d]"
                    />
                    <span>Tampil di aplikasi</span>
                  </label>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave()}
                    className={btnPrimary}
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    title="Hapus materi ini"
                    aria-label="Hapus materi"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4e4e7] px-3 py-1.5 text-xs font-semibold text-[#6f4e56] whitespace-nowrap shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    Lihat Saja
                  </span>
                  <button
                    type="button"
                    onClick={() => setRequestModalOpen(true)}
                    className="rounded-full bg-amber-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                  >
                    Minta Akses Edit
                  </button>
                </div>
              )}
            </div>

            {!canEditItem && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin untuk mengubah{' '}
                    {isGame ? 'stage Arena Game' : 'materi'} ini
                    {permissions?.isCollaborator ? ' (akses kolaborator terbatas)' : ''}.
                  </span>
                </span>
              </div>
            )}

            {/* Stitch 2-Column Focused Editor Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Configuration (7 cols) */}
              <div className="lg:col-span-7 flex flex-col gap-5">
              <form onSubmit={handleSave} className="flex flex-col gap-5">
              <fieldset disabled={!canEditItem} className="flex flex-col gap-5">
                {/* Card 1: Informasi Dasar */}
                <section className="rounded-3xl bg-white border border-[#dfbfbe]/50 p-6 space-y-4">
                  <h2 className="text-base font-bold text-[#251818]">1. Informasi Dasar</h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">Judul Materi</label>
                      <input
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">Unit Tujuan</label>
                      <select
                        value={form.unitId}
                        onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                        className={inputCls}
                      >
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="space-y-1 md:col-span-2">
                      <label className="text-xs font-semibold text-[#251818]">Subjudul Singkat</label>
                      <input
                        value={form.subtitle}
                        onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">Hadiah XP</label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={form.xpReward}
                        onChange={(e) =>
                          setForm({ ...form, xpReward: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                  </div>

                  {availableLevels.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#251818]">
                          Jenjang Kurikulum (Level) *
                        </label>
                        <select
                          required
                          value={form.levelId}
                          onChange={(e) => {
                            const nextLvId = e.target.value
                            const firstCu =
                              availableCurriculumUnits.find((cu) => cu.levelId === nextLvId)?.id ?? ''
                            setForm({
                              ...form,
                              levelId: nextLvId,
                              curriculumUnitId: firstCu,
                            })
                          }}
                          className={inputCls}
                        >
                          <option value="">-- Pilih Jenjang --</option>
                          {availableLevels.map((lv) => (
                            <option key={lv.id} value={lv.id}>
                              {lv.code} — {lv.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#251818]">
                          Unit di Jenjang Ini *
                        </label>
                        <select
                          required
                          value={form.curriculumUnitId}
                          onChange={(e) => setForm({ ...form, curriculumUnitId: e.target.value })}
                          className={inputCls}
                        >
                          <option value="">-- Pilih Unit Kurikulum --</option>
                          {availableCurriculumUnits
                            .filter((cu) => !form.levelId || cu.levelId === form.levelId)
                            .map((cu) => (
                              <option key={cu.id} value={cu.id}>
                                {cu.title}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Progressive Disclosure for Technical Fields */}
                  <details className="rounded-2xl bg-[#fff0ef]/55 border border-[#dfbfbe]/40 p-4">
                    <summary className="text-xs font-semibold text-[#7d061d] cursor-pointer select-none">
                      Pengaturan Lanjutan (Step, Urutan, Level, Ikon, Tahapan)
                    </summary>
                    <div className="pt-4 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#584141]">No. Step</label>
                          <input
                            type="number"
                            min={1}
                            value={form.stepNumber}
                            onChange={(e) =>
                              setForm({ ...form, stepNumber: Number(e.target.value) })
                            }
                            className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm tabular-nums"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#584141]">Urutan</label>
                          <input
                            type="number"
                            min={1}
                            value={form.order}
                            onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
                            className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm tabular-nums"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#584141]">Min. Level</label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={form.minUnlockedLevel}
                            onChange={(e) =>
                              setForm({ ...form, minUnlockedLevel: Number(e.target.value) })
                            }
                            className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm tabular-nums"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#584141]">Ikon</label>
                          <select
                            value={form.iconKey}
                            onChange={(e) => setForm({ ...form, iconKey: e.target.value })}
                            className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-2.5 py-1.5 text-sm"
                          >
                            {ICON_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#584141]">
                            Jumlah Tahapan
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={form.totalParts}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                totalParts: Math.max(1, Math.min(12, Number(e.target.value) || 4)),
                              })
                            }
                            className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[11px] font-semibold text-[#584141]">
                            Jenis Aktivitas (key)
                          </label>
                          <input
                            required
                            value={form.sectionKey}
                            onChange={(e) => setForm({ ...form, sectionKey: e.target.value })}
                            className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#584141]">
                          Label Sub-bagian
                        </label>
                        <input
                          value={form.partLabels}
                          onChange={(e) => setForm({ ...form, partLabels: e.target.value })}
                          placeholder="Kenali, Latih, Ulang, Ujian"
                          className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#584141]">
                          Panduan / Keterangan Materi
                        </label>
                        <textarea
                          rows={2}
                          value={form.materialNotes}
                          onChange={(e) => setForm({ ...form, materialNotes: e.target.value })}
                          placeholder="Ringkasan materi yang dipelajari..."
                          className="w-full rounded-lg bg-white border border-[#dfbfbe]/70 px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  </details>
                </section>

                {/* Card 2: Jenis & Cakupan Materi */}
                <section className="rounded-3xl bg-white border border-[#dfbfbe]/50 p-6 space-y-4">
                  <div className="space-y-0.5">
                    <h2 className="text-base font-bold text-[#251818]">2. Jenis &amp; Cakupan Materi</h2>
                    <p className="text-xs text-[#584141]">
                      Pilih jenis materi yang aktif untuk menampilkan pengaturan cakupannya.
                    </p>
                  </div>

                  {/* Type Pills */}
                  <div className="flex flex-wrap gap-2">
                    {CONTENT_TYPE_OPTIONS.map((opt) => {
                      const active = form.contentTypes.includes(opt.key)
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleContentType(opt.key)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                            active
                              ? 'bg-[#7d061d] text-white'
                              : 'bg-[#fff0ef] text-[#584141] border border-[#dfbfbe]/60 hover:bg-[#ffe9e8]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{opt.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Aksara / Script Filter (multi-language safe: only shown if language has >1 script) */}
                  {availableScripts.length > 1 && (
                    <div className="rounded-2xl bg-[#f7f2f3] border border-[#dfbfbe]/60 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-[#251818]">
                            Aksara / Kategori Tulisan
                          </span>
                          <p className="text-[11px] text-[#584141]">
                            {form.scripts.length === 0
                              ? 'Semua aksara aktif (Hiragana, Katakana, Campuran, dll).'
                              : `Dibatasi ke: ${form.scripts
                                  .map((s) => scriptMeta(s).label)
                                  .join(', ')}`}
                          </p>
                        </div>
                        {form.scripts.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setForm({ ...form, scripts: [] })}
                            className="text-[11px] font-semibold text-[#7d061d] hover:underline cursor-pointer"
                          >
                            Semua Aksara
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {availableScripts.map((sc) => {
                          const selected = form.scripts.includes(sc)
                          const meta = SCRIPT_META[sc]
                          return (
                            <button
                              key={sc}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setForm({ ...form, scripts: toggleStr(form.scripts, sc) })
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                                selected
                                  ? 'bg-[#251818] text-white'
                                  : 'bg-white border border-[#dfbfbe]/70 text-[#584141] hover:bg-[#fff0ef]'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                              <span>{meta.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Cakupan Huruf */}
                  {showCharsPicker && (
                    <div className="rounded-2xl bg-[#fff0ef]/70 border border-[#dfbfbe]/45 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#251818]">
                          Cakupan Huruf (
                          {form.groups.length === 0
                            ? 'Semua grup'
                            : `${form.groups.length} grup dipilih`}
                          )
                        </span>
                        <span className="text-xs font-semibold text-[#7d061d] tabular-nums">
                          {matchedChars.length} huruf aktif
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {availableGroups.map((g) => {
                          const selected = form.groups.includes(g)
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                setForm({ ...form, groups: toggleStr(form.groups, g) })
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                selected
                                  ? 'bg-[#ffe9e8] border border-[#7d061d]/40 text-[#7d061d]'
                                  : 'bg-white border border-[#dfbfbe]/60 text-[#584141] hover:bg-[#fff0ef]'
                              }`}
                            >
                              {g}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Cakupan Kosakata */}
                  {showWordsPicker && (
                    <div className="rounded-2xl bg-[#004441]/5 border border-[#004441]/20 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#251818]">
                          Cakupan Kosakata (
                          {form.wordCategories.length === 0
                            ? 'Semua kategori'
                            : `${form.wordCategories.length} kategori`}
                          )
                        </span>
                        <span className="text-xs font-semibold text-[#004441] tabular-nums">
                          {matchedWords.length} kata aktif
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {availableWordCategories.map((cat) => {
                          const selected = form.wordCategories.includes(cat)
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() =>
                                setForm({
                                  ...form,
                                  wordCategories: toggleStr(form.wordCategories, cat),
                                })
                              }
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                                selected
                                  ? 'bg-[#004441] text-white'
                                  : 'bg-white border border-[#dfbfbe]/60 text-[#584141] hover:bg-[#f0f7f6]'
                              }`}
                            >
                              {cat}
                            </button>
                          )
                        })}
                      </div>

                      <details className="pt-1">
                        <summary className="text-xs font-semibold text-[#004441] cursor-pointer select-none">
                          Pilih kata spesifik ({form.wordIds.length} dipilih)
                        </summary>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto pt-2.5 pr-1">
                          {pickerWords.map((w) => {
                            const selected = form.wordIds.includes(w.id)
                            const meta = scriptMeta(w.script)
                            return (
                              <button
                                key={w.id}
                                type="button"
                                onClick={() =>
                                  setForm({ ...form, wordIds: toggleStr(form.wordIds, w.id) })
                                }
                                className={`rounded-xl px-2.5 py-1.5 text-left text-xs border cursor-pointer ${
                                  selected
                                    ? 'bg-[#004441] text-white border-[#004441]'
                                    : 'bg-white text-[#251818] border-[#cde0df]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <p className="font-bold font-jp-serif truncate">{w.word}</p>
                                  {availableScripts.length > 1 && (
                                    <span
                                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                        selected ? 'bg-white/20 text-white' : meta.badgeCls
                                      }`}
                                    >
                                      {meta.label}
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`text-[10px] truncate ${
                                    selected ? 'text-white/80' : 'text-[#584141]'
                                  }`}
                                >
                                  {w.romaji} • {w.meaningId}
                                </p>
                              </button>
                            )
                          })}
                        </div>
                      </details>
                    </div>
                  )}

                  {/* Cakupan Kalimat */}
                  {showSentencesPicker && (
                    <div className="rounded-2xl bg-[#6d28d9]/5 border border-[#6d28d9]/20 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#251818]">
                          Cakupan Kalimat (
                          {form.sentenceLevels.length === 0
                            ? 'Semua level'
                            : `${form.sentenceLevels.length} level`}
                          )
                        </span>
                        <span className="text-xs font-semibold text-[#6d28d9] tabular-nums">
                          {matchedSentences.length} kalimat aktif
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {availableSentenceLevels.map((lv) => {
                          const selected = form.sentenceLevels.includes(lv)
                          return (
                            <button
                              key={lv}
                              type="button"
                              onClick={() =>
                                setForm({
                                  ...form,
                                  sentenceLevels: toggleNum(form.sentenceLevels, lv),
                                })
                              }
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                                selected
                                  ? 'bg-[#6d28d9] text-white'
                                  : 'bg-white border border-[#ddd6fe] text-[#6d28d9]'
                              }`}
                            >
                              {formatProficiencyLevel(
                                lv,
                                (item?.languageId || 'lang-ja').replace(/^lang-/, ''),
                              )}
                            </button>
                          )
                        })}
                      </div>

                      <details className="pt-1">
                        <summary className="text-xs font-semibold text-[#6d28d9] cursor-pointer select-none">
                          Pilih kalimat spesifik ({form.sentenceIds.length} dipilih)
                        </summary>
                        <div className="space-y-1.5 max-h-56 overflow-y-auto pt-2.5 pr-1">
                          {pickerSentences.map((s) => {
                            const selected = form.sentenceIds.includes(s.id)
                            const meta = scriptMeta(s.script)
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() =>
                                  setForm({
                                    ...form,
                                    sentenceIds: toggleStr(form.sentenceIds, s.id),
                                  })
                                }
                                className={`w-full rounded-xl px-3 py-2 text-left text-xs border cursor-pointer ${
                                  selected
                                    ? 'bg-[#6d28d9] text-white border-[#6d28d9]'
                                    : 'bg-white text-[#251818] border-[#e5e0f8]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-bold font-jp-serif">{s.sentence}</p>
                                  {availableScripts.length > 1 && (
                                    <span
                                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                        selected ? 'bg-white/20 text-white' : meta.badgeCls
                                      }`}
                                    >
                                      {meta.label}
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`text-[10px] ${
                                    selected ? 'text-white/80' : 'text-[#584141]'
                                  }`}
                                >
                                  {s.romaji} — {s.meaningId} (Lv.{s.level})
                                </p>
                              </button>
                            )
                          })}
                        </div>
                      </details>
                    </div>
                  )}
                </section>
              </fieldset>
              </form>

              {/* Card: Daftar Banyak Pembahasan (1-ke-Banyak) */}
              <section className="rounded-3xl bg-white p-6 shadow-sm">
                <fieldset disabled={!canEditItem} className="min-w-0">
                <AdminMaterialItemsPanel
                  materialId={item.id}
                  materialTitle={form.title || item.title}
                  languageCode={
                    item.languageId === 'lang-ja'
                      ? 'ja'
                      : (item.languageId || '').replace(/^lang-/, '')
                  }
                  onNotify={notify}
                />
                </fieldset>
              </section>
              </div>

              {/* Right Column: Sticky Live Preview (5 cols) */}
              <aside
                className="lg:col-span-5 lg:sticky lg:top-20 rounded-3xl bg-white border border-[#dfbfbe]/50 p-6 space-y-4"
                aria-label="Pratinjau Materi Terpasang"
              >
                <div className="space-y-0.5">
                  <h2 className="text-base font-bold text-[#251818]">Pratinjau Terpasang</h2>
                  <p className="text-xs text-[#584141] tabular-nums">
                    Total {totalPreviewCount} item aktif di materi ini
                  </p>
                </div>

                {/* Segmented Tabs */}
                <div className="flex flex-wrap items-center gap-2" role="tablist">
                  {showCharsPicker && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={resolvedPreviewTab === 'chars'}
                      onClick={() => setPreviewTab('chars')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        resolvedPreviewTab === 'chars'
                          ? 'bg-[#7d061d] text-white'
                          : 'bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8]'
                      }`}
                    >
                      Huruf ({activePreviewChars.length})
                    </button>
                  )}
                  {showWordsPicker && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={resolvedPreviewTab === 'words'}
                      onClick={() => setPreviewTab('words')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        resolvedPreviewTab === 'words'
                          ? 'bg-[#7d061d] text-white'
                          : 'bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8]'
                      }`}
                    >
                      Kosakata ({activePreviewWords.length})
                    </button>
                  )}
                  {showSentencesPicker && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={resolvedPreviewTab === 'sentences'}
                      onClick={() => setPreviewTab('sentences')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        resolvedPreviewTab === 'sentences'
                          ? 'bg-[#7d061d] text-white'
                          : 'bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8]'
                      }`}
                    >
                      Kalimat ({activePreviewSentences.length})
                    </button>
                  )}
                </div>

                {totalPreviewCount > 12 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#584141] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={previewSearch}
                      onChange={(e) => setPreviewSearch(e.target.value)}
                      placeholder="Filter pratinjau..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#fff0ef]/60 border border-[#dfbfbe]/60 text-xs outline-none focus:border-[#7d061d]"
                    />
                  </div>
                )}

                {resolvedPreviewTab === 'words' && showWordsPicker ? (
                  filteredWords.length === 0 ? (
                    <p className="rounded-2xl bg-[#fff0ef]/60 p-6 text-center text-xs text-[#584141]">
                      Tidak ada kosakata yang cocok.
                    </p>
                  ) : (
                    <div className="max-h-[460px] overflow-y-auto divide-y divide-[#dfbfbe]/40 pr-1">
                      {filteredWords.map((w) => {
                        const meta = scriptMeta(w.script)
                        return (
                          <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-jp-serif text-base font-bold text-[#251818] truncate">
                                {w.word}
                              </span>
                              {availableScripts.length > 1 && (
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${meta.badgeCls}`}
                                >
                                  {meta.label}
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-[#584141] truncate text-right">
                              {w.romaji} • {w.meaningId}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )
                ) : resolvedPreviewTab === 'sentences' && showSentencesPicker ? (
                  filteredSentences.length === 0 ? (
                    <p className="rounded-2xl bg-[#fff0ef]/60 p-6 text-center text-xs text-[#584141]">
                      Tidak ada kalimat yang cocok.
                    </p>
                  ) : (
                    <div className="max-h-[460px] overflow-y-auto divide-y divide-[#dfbfbe]/40 pr-1">
                      {filteredSentences.map((s) => {
                        const meta = scriptMeta(s.script)
                        return (
                          <div key={s.id} className="py-2.5 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-jp-serif text-sm font-bold text-[#251818]">
                                {s.sentence}
                              </p>
                              <div className="flex items-center gap-1 shrink-0">
                                {availableScripts.length > 1 && (
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${meta.badgeCls}`}
                                  >
                                    {meta.label}
                                  </span>
                                )}
                                <span className="rounded-full bg-[#6d28d9]/10 px-2 py-0.5 text-[10px] font-bold text-[#6d28d9]">
                                  {formatProficiencyLevel(
                                    s.level,
                                    (item?.languageId || 'lang-ja').replace(/^lang-/, ''),
                                  )}
                                </span>
                              </div>
                            </div>
                            <p className="text-xs text-[#584141]">
                              {s.romaji} • {s.meaningId}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )
                ) : showCharsPicker ? (
                  filteredChars.length === 0 ? (
                    <p className="rounded-2xl bg-[#fff0ef]/60 p-6 text-center text-xs text-[#584141]">
                      Tidak ada huruf yang cocok.
                    </p>
                  ) : (
                    <div className="grid grid-cols-4 gap-2 max-h-[460px] overflow-y-auto pr-1">
                      {filteredChars.map((c) => {
                        const meta = scriptMeta(c.script)
                        return (
                          <div
                            key={c.id}
                            className="rounded-xl bg-[#fff0ef]/75 border border-[#dfbfbe]/40 py-2.5 px-1.5 flex flex-col items-center justify-center relative"
                          >
                            {availableScripts.length > 1 && c.script === 'katakana' && (
                              <span
                                title="Katakana"
                                className="absolute top-1 right-1 rounded px-1 text-[8px] font-bold bg-[#005e5a]/15 text-[#005e5a]"
                              >
                                K
                              </span>
                            )}
                            <span className="font-jp-serif text-2xl font-bold text-[#7d061d] leading-none">
                              {c.char}
                            </span>
                            <span className="mt-1 text-[11px] font-semibold text-[#251818]">
                              {c.romaji}
                            </span>
                            {availableScripts.length > 1 && form.scripts.length !== 1 && (
                              <span className="mt-0.5 text-[9px] text-[#584141]">
                                {meta.label}
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                ) : (
                  <p className="rounded-2xl bg-[#fff0ef]/60 p-6 text-center text-xs text-[#584141]">
                    Pilih jenis materi untuk melihat pratinjau.
                  </p>
                )}
              </aside>
            </div>
          </>
        ) : null}
      </div>

      <RequestAccessModal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        languageId={languageInfo?.id ?? item?.languageId}
        langCode={languageInfo?.code}
        languageName={languageInfo?.name}
        defaultScope={item?.curriculumUnitId ? 'unit' : item?.levelId ? 'level' : 'full_language'}
        defaultTargetId={item?.curriculumUnitId ?? item?.levelId ?? ''}
        defaultTargetLabel={item?.title}
        onNotify={notify}
        onSubmitted={() => void load()}
      />
    </AdminShell>
  )
}
