'use client'

import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Info,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import type { LearningSectionRow, LearningUnitItemRow, LearningUnitRow } from './types'

const SECTION_KEY_PRESETS = [
  'gojuon',
  'flashcards',
  'reading',
  'writing',
  'writing-quiz',
  'listening',
  'level1',
  'level2',
  'level3',
  'matching',
  'shooter',
  'vocab-review',
  'kotoblade',
  'words-drill',
  'sentence-arrange',
]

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

const inputCls =
  'w-full rounded-xl border border-[#e7cdd2] bg-white px-3 py-2 text-sm text-[#2b171b] outline-none focus:border-[#9e2431] focus:ring-2 focus:ring-[#9e2431]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9e2431] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#821c27] disabled:opacity-50 cursor-pointer'
const btnSoft =
  'inline-flex items-center justify-center gap-1 rounded-xl bg-[#f9eaed] px-2.5 py-1.5 text-xs font-semibold text-[#6f4e56] transition hover:bg-[#f1d5db] hover:text-[#2b171b] cursor-pointer'

export default function AdminUnitsTab({
  onNotify,
  mode = 'all',
}: {
  onNotify: (msg: string, isError?: boolean) => void
  mode?: 'all' | 'learn' | 'game'
}) {
  const isGameMode = mode === 'game'
  const isLearnMode = mode === 'learn'
  const unitFormRef = useRef<HTMLFormElement | null>(null)
  const unitTitleInputRef = useRef<HTMLInputElement | null>(null)
  const [units, setUnits] = useState<LearningUnitRow[]>([])
  const [sections, setSections] = useState<LearningSectionRow[]>([])
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableWordCategories, setAvailableWordCategories] = useState<string[]>([])
  const [availableWords, setAvailableWords] = useState<
    Array<{ id: string; word: string; romaji: string; meaningId: string; category: string }>
  >([])
  const [availableSentenceLevels, setAvailableSentenceLevels] = useState<number[]>([])
  const [availableSentences, setAvailableSentences] = useState<
    Array<{ id: string; sentence: string; romaji: string; meaningId: string; level: number }>
  >([])
  const [quickSentence, setQuickSentence] = useState({
    sentence: '',
    romaji: '',
    meaningId: '',
    level: 1,
  })
  const [savingQuickSentence, setSavingQuickSentence] = useState(false)
  const [quickWord, setQuickWord] = useState({
    word: '',
    romaji: '',
    meaningId: '',
    category: 'Umum',
  })
  const [savingQuickWord, setSavingQuickWord] = useState(false)
  const [loading, setLoading] = useState(true)

  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [sectionForm, setSectionForm] = useState({
    sectionNumber: 1,
    title: '',
    subtitle: '',
    accentColor: '#9e2431',
    isActive: true,
    order: 1,
  })

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null)
  const [kindFilter, setKindFilter] = useState<'all' | 'learn' | 'game'>(
    mode === 'game' ? 'game' : mode === 'learn' ? 'learn' : 'all',
  )
  const [unitSearch, setUnitSearch] = useState('')
  const [unitForm, setUnitForm] = useState({
    id: '',
    sectionId: '',
    unitNumber: 1,
    jpTag: '',
    title: '',
    subtitle: '',
    guidebookText: '',
    accentColor: mode === 'game' ? '#005e5a' : '#9e2431',
    kind: (mode === 'game' ? 'game' : 'learn') as 'learn' | 'game',
    sequentialLock: mode !== 'game',
    isActive: true,
    order: 1,
  })

  const [itemModalUnitId, setItemModalUnitId] = useState<string | null>(null)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [itemForm, setItemForm] = useState({
    unitId: '',
    sectionKey: 'gojuon',
    stepNumber: 1,
    title: '',
    subtitle: '',
    materialNotes: '',
    contentType: 'chars' as 'chars' | 'words' | 'sentences',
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
    order: 1,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/units')
      const json = await res.json()
      if (json.ok) {
        const list: LearningUnitRow[] = json.data ?? []
        const secList: LearningSectionRow[] = json.sections ?? []
        setUnits(list)
        setSections(secList)
        setAvailableGroups(json.availableGroups ?? [])
        setAvailableWordCategories(json.availableWordCategories ?? [])
        setAvailableWords(json.availableWords ?? [])
        setAvailableSentenceLevels(json.availableSentenceLevels ?? [])
        setAvailableSentences(json.availableSentences ?? [])
        const nextSecNum = secList.reduce((m, s) => Math.max(m, s.sectionNumber), 0) + 1
        setSectionForm((prev) =>
          editingSectionId === null ? { ...prev, sectionNumber: nextSecNum, order: nextSecNum } : prev,
        )
        const nextNum = list.reduce((m, u) => Math.max(m, u.unitNumber), 0) + 1
        const nextOrder = list.reduce((m, u) => Math.max(m, u.order), 0) + 1
        setUnitForm((prev) =>
          editingUnitId === null
            ? {
                ...prev,
                unitNumber: nextNum,
                order: nextOrder,
                sectionId: prev.sectionId || secList[0]?.id || '',
              }
            : prev,
        )
      } else {
        onNotify(json.message || 'Gagal memuat unit.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [editingUnitId, editingSectionId, onNotify])

  useEffect(() => {
    load()
  }, [load])

  const resetSectionForm = () => {
    const nextNum = sections.reduce((m, s) => Math.max(m, s.sectionNumber), 0) + 1
    setEditingSectionId(null)
    setSectionForm({
      sectionNumber: nextNum,
      title: '',
      subtitle: '',
      accentColor: '#9e2431',
      isActive: true,
      order: nextNum,
    })
  }

  const saveSection = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/sections', {
      method: editingSectionId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingSectionId ? { id: editingSectionId, ...sectionForm } : sectionForm),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingSectionId ? 'Bagian diperbarui.' : 'Bagian baru ditambahkan.')
      resetSectionForm()
      load()
    } else onNotify(json.message || 'Gagal menyimpan Bagian.', true)
  }

  const deleteSection = async (s: LearningSectionRow) => {
    if (!window.confirm(`Hapus "${s.title}"? Unit di dalamnya tetap aman (tanpa Bagian).`)) return
    const res = await fetch(`/api/admin/sections?id=${encodeURIComponent(s.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify('Bagian dihapus.')
      load()
    } else onNotify(json.message || 'Gagal menghapus Bagian.', true)
  }

  const resetUnitForm = () => {
    const nextNum = units.reduce((m, u) => Math.max(m, u.unitNumber), 0) + 1
    setEditingUnitId(null)
    setUnitForm({
      id: '',
      sectionId: sections[0]?.id || '',
      unitNumber: nextNum,
      jpTag: '',
      title: '',
      subtitle: '',
      guidebookText: '',
      accentColor: isGameMode ? '#005e5a' : '#9e2431',
      kind: isGameMode ? 'game' : 'learn',
      sequentialLock: !isGameMode,
      isActive: true,
      order: nextNum,
    })
  }

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/units', {
      method: editingUnitId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingUnitId ? { ...unitForm, id: editingUnitId } : unitForm),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingUnitId ? 'Unit diperbarui.' : 'Unit baru ditambahkan.')
      resetUnitForm()
      load()
    } else onNotify(json.message || 'Gagal menyimpan unit.', true)
  }

  const toggleUnitActive = async (u: LearningUnitRow) => {
    const res = await fetch('/api/admin/units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    })
    if (res.ok) {
      onNotify(`Unit ${u.unitNumber} ${!u.isActive ? 'diaktifkan' : 'disembunyikan'}.`)
      load()
    }
  }

  const moveUnit = async (list: LearningUnitRow[], idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= list.length) return
    const a = list[idx]
    const b = list[target]
    const res = await Promise.all([
      fetch('/api/admin/units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: a.id, order: b.order === a.order ? target + 1 : b.order }),
      }),
      fetch('/api/admin/units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, order: a.order === b.order ? idx + 1 : a.order }),
      }),
    ])
    if (res.every((r) => r.ok)) {
      onNotify('Urutan unit diperbarui.')
      load()
    } else {
      onNotify('Gagal mengubah urutan unit.', true)
    }
  }

  const focusNewUnitForm = () => {
    unitFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => unitTitleInputRef.current?.focus(), 250)
  }

  const deleteUnit = async (u: LearningUnitRow) => {
    if (!window.confirm(`Hapus "${u.title}" beserta seluruh materi di dalamnya?`)) return
    const res = await fetch(`/api/admin/units?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.ok) {
      onNotify('Unit dihapus.')
      load()
    } else onNotify(json.message || 'Gagal menghapus unit.', true)
  }

  const openNewItem = (unit: LearningUnitRow) => {
    const totalItems = units.reduce((acc, u) => acc + u.items.length, 0)
    const nextOrder = unit.items.reduce((m, i) => Math.max(m, i.order), 0) + 1
    setEditingItemId(null)
    setItemModalUnitId(unit.id)
    setItemForm({
      unitId: unit.id,
      sectionKey: '',
      stepNumber: totalItems + 1,
      title: '',
      subtitle: '',
      materialNotes: '',
      contentType: 'chars',
      groups: [],
      wordCategories: [],
      wordIds: [],
      sentenceLevels: [],
      sentenceIds: [],
      iconKey: 'book',
      minUnlockedLevel: 1,
      totalParts: 4,
      partLabels: 'Kenali, Latih, Ulang, Ujian',
      isActive: true,
      order: nextOrder,
    })
  }

  const openEditItem = (item: LearningUnitItemRow) => {
    setEditingItemId(item.id)
    setItemModalUnitId(item.unitId)
    setItemForm({
      unitId: item.unitId,
      sectionKey: item.sectionKey,
      stepNumber: item.stepNumber,
      title: item.title,
      subtitle: item.subtitle,
      materialNotes: item.materialNotes ?? '',
      contentType:
        item.contentType === 'words' || item.contentType === 'sentences'
          ? item.contentType
          : 'chars',
      groups: [...item.groups],
      wordCategories: [...(item.wordCategories ?? [])],
      wordIds: [...(item.wordIds ?? [])],
      sentenceLevels: [...(item.sentenceLevels ?? [])],
      sentenceIds: [...(item.sentenceIds ?? [])],
      iconKey: item.iconKey,
      minUnlockedLevel: item.minUnlockedLevel,
      totalParts: item.totalParts || 4,
      partLabels: (item.partLabels ?? []).join(', '),
      isActive: item.isActive,
      order: item.order,
    })
  }

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/unit-items', {
      method: editingItemId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingItemId ? { id: editingItemId, ...itemForm } : itemForm),
    })
    const json = await res.json()
    if (json.ok) {
      onNotify(editingItemId ? 'Materi unit diperbarui.' : 'Materi baru ditambahkan ke unit.')
      setItemModalUnitId(null)
      setEditingItemId(null)
      load()
    } else onNotify(json.message || 'Gagal menyimpan materi.', true)
  }

  const toggleItemActive = async (item: LearningUnitItemRow) => {
    const res = await fetch('/api/admin/unit-items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    })
    if (res.ok) {
      onNotify(`Materi "${item.title}" ${!item.isActive ? 'diaktifkan' : 'disembunyikan'}.`)
      load()
    }
  }

  const moveItem = async (unit: LearningUnitRow, idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= unit.items.length) return
    const a = unit.items[idx]
    const b = unit.items[target]
    await Promise.all([
      fetch('/api/admin/unit-items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: a.id, order: b.order === a.order ? target + 1 : b.order }),
      }),
      fetch('/api/admin/unit-items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, order: a.order === b.order ? idx + 1 : a.order }),
      }),
    ])
    onNotify('Urutan materi diperbarui.')
    load()
  }

  const deleteItem = async (item: LearningUnitItemRow) => {
    if (!window.confirm(`Hapus materi "${item.title}" (${item.sectionKey})?`)) return
    const res = await fetch(`/api/admin/unit-items?id=${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify('Materi dihapus.')
      load()
    } else onNotify(json.message || 'Gagal menghapus materi.', true)
  }

  const toggleGroup = (g: string) => {
    setItemForm((prev) => ({
      ...prev,
      groups: prev.groups.includes(g) ? prev.groups.filter((x) => x !== g) : [...prev.groups, g],
    }))
  }

  const toggleWordCategory = (cat: string) => {
    setItemForm((prev) => ({
      ...prev,
      wordCategories: prev.wordCategories.includes(cat)
        ? prev.wordCategories.filter((x) => x !== cat)
        : [...prev.wordCategories, cat],
    }))
  }

  const toggleWordId = (id: string) => {
    setItemForm((prev) => ({
      ...prev,
      wordIds: prev.wordIds.includes(id)
        ? prev.wordIds.filter((x) => x !== id)
        : [...prev.wordIds, id],
    }))
  }

  const toggleSentenceLevel = (lvl: number) => {
    setItemForm((prev) => ({
      ...prev,
      sentenceLevels: prev.sentenceLevels.includes(lvl)
        ? prev.sentenceLevels.filter((x) => x !== lvl)
        : [...prev.sentenceLevels, lvl],
    }))
  }

  const toggleSentenceId = (id: string) => {
    setItemForm((prev) => ({
      ...prev,
      sentenceIds: prev.sentenceIds.includes(id)
        ? prev.sentenceIds.filter((x) => x !== id)
        : [...prev.sentenceIds, id],
    }))
  }

  const createQuickSentence = async () => {
    const sentence = quickSentence.sentence.trim()
    const romaji = quickSentence.romaji.trim()
    const meaningId = quickSentence.meaningId.trim()
    if (!sentence || !romaji || !meaningId) {
      onNotify('Isi kalimat (pisahkan spasi antar kata), romaji, dan arti.', true)
      return
    }
    setSavingQuickSentence(true)
    try {
      const res = await fetch('/api/admin/sentences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence,
          romaji,
          meaningId,
          level: quickSentence.level,
          order: availableSentences.length + 1,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        onNotify(json.message || 'Gagal menambah kalimat baru.', true)
        return
      }
      const created = json.data as {
        id: string
        sentence: string
        romaji: string
        meaningId: string
        level: number
      }
      setAvailableSentences((prev) => [...prev, created])
      setAvailableSentenceLevels((prev) =>
        prev.includes(created.level)
          ? prev
          : [...prev, created.level].sort((a, b) => a - b),
      )
      setItemForm((prev) => ({
        ...prev,
        sentenceIds: prev.sentenceIds.includes(created.id)
          ? prev.sentenceIds
          : [...prev.sentenceIds, created.id],
      }))
      setQuickSentence({ sentence: '', romaji: '', meaningId: '', level: created.level })
      onNotify(`Kalimat "${created.sentence}" ditambahkan & langsung dipilih.`)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingQuickSentence(false)
    }
  }

  const createQuickWord = async () => {
    const word = quickWord.word.trim()
    const romaji = quickWord.romaji.trim()
    const meaningId = quickWord.meaningId.trim()
    const category = quickWord.category.trim() || 'Umum'
    if (!word || !romaji || !meaningId) {
      onNotify('Isi kata Hiragana, romaji, dan arti.', true)
      return
    }
    setSavingQuickWord(true)
    try {
      const res = await fetch('/api/admin/hiragana-words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word,
          romaji,
          meaningId,
          category,
          order: availableWords.length + 1,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        onNotify(json.message || 'Gagal menambah kata baru.', true)
        return
      }
      const created = json.data as {
        id: string
        word: string
        romaji: string
        meaningId: string
        category: string
      }
      setAvailableWords((prev) => [...prev, created])
      setAvailableWordCategories((prev) =>
        prev.includes(created.category) ? prev : [...prev, created.category].sort(),
      )
      setItemForm((prev) => ({
        ...prev,
        wordIds: prev.wordIds.includes(created.id)
          ? prev.wordIds
          : [...prev.wordIds, created.id],
      }))
      setQuickWord({ word: '', romaji: '', meaningId: '', category: created.category })
      onNotify(`Kata "${created.word}" ditambahkan & langsung dipilih.`)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingQuickWord(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Alur Kerja 2 Langkah & Helper 1 Baris */}
      <div className="rounded-2xl border border-[#f0dce0] bg-[#fffafb] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-[#2b171b]">
          {isGameMode
            ? 'Atur daftar stage/mode game, aturan buka level, dan pasangkan materi yang diujikan di tiap game.'
            : 'Kelola bagian, unit pelajaran, serta isi materi (huruf, kosakata, atau kalimat) yang dipelajari pengguna.'}
        </p>
        <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              !isGameMode ? 'bg-[#9e2431] text-white' : 'bg-[#f4e4e7] text-[#6f4e56]'
            }`}
          >
            1. Buat Materi Belajar
          </span>
          <span className="text-[#a07680]">→</span>
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              isGameMode ? 'bg-[#005e5a] text-white' : 'bg-[#f4e4e7] text-[#6f4e56]'
            }`}
          >
            2. Pasangkan di Arena Game
          </span>
        </div>
      </div>

      {/* Bagian (Section) Management — hanya tampil di mode Kurikulum Belajar */}
      {!isGameMode && (
      <div className="rounded-2xl border border-[#f0dce0] bg-white p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-[#2b171b]">
            Pengelompokan Bagian
          </h3>
          <p className="text-[11px] text-[#6f4e56]">
            Kelompokkan beberapa unit belajar ke dalam satu Bagian besar agar mudah diikuti.
          </p>
        </div>

        <form onSubmit={saveSection} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">No. Bagian</label>
            <input
              type="number"
              min={1}
              required
              value={sectionForm.sectionNumber}
              onChange={(e) => setSectionForm({ ...sectionForm, sectionNumber: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-bold text-[#6f4e56]">Judul Bagian</label>
            <input
              required
              value={sectionForm.title}
              onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
              placeholder="Bagian 3: Percakapan"
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-bold text-[#6f4e56]">Deskripsi</label>
            <input
              value={sectionForm.subtitle}
              onChange={(e) => setSectionForm({ ...sectionForm, subtitle: e.target.value })}
              placeholder="Fokus materi bagian ini..."
              className={inputCls}
            />
          </div>
          <div className="flex gap-1.5">
            <input
              type="color"
              value={sectionForm.accentColor}
              onChange={(e) => setSectionForm({ ...sectionForm, accentColor: e.target.value })}
              className="h-[38px] w-11 rounded-xl border border-[#e7cdd2] bg-white p-1 cursor-pointer shrink-0"
            />
            <button type="submit" className={`${btnPrimary} flex-1`}>
              {editingSectionId ? 'Simpan' : 'Tambah'}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2">
          {sections.map((s) => (
            <div
              key={s.id}
              className="inline-flex items-center gap-2 rounded-2xl border border-[#f0dce0] bg-[#fdf4f5] px-3 py-1.5 text-xs"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.accentColor }}
              />
              <span className="font-bold text-[#2b171b]">
                Bagian {s.sectionNumber}: {s.title.replace(/^Bagian \d+:\s*/i, '')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingSectionId(s.id)
                  setSectionForm({
                    sectionNumber: s.sectionNumber,
                    title: s.title,
                    subtitle: s.subtitle,
                    accentColor: s.accentColor,
                    isActive: s.isActive,
                    order: s.order,
                  })
                }}
                className="text-[#6f4e56] hover:text-[#9e2431] cursor-pointer"
                title="Edit Bagian"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => deleteSection(s)}
                className="text-red-600 hover:text-red-800 cursor-pointer"
                title="Hapus Bagian"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          {editingSectionId && (
            <button type="button" onClick={resetSectionForm} className={btnSoft}>
              Batal Edit Bagian
            </button>
          )}
        </div>
      </div>
      )}

      {/* Unit Create/Edit Form */}
      <form
        ref={unitFormRef}
        onSubmit={saveUnit}
        className="rounded-2xl border border-[#f0dce0] bg-white p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#2b171b]">
              {editingUnitId
                ? `Edit Unit (${editingUnitId})`
                : isGameMode
                  ? 'Tambah Unit Arena Game Baru'
                  : 'Tambah Unit Materi Belajar Baru'}
            </h3>
            <p className="text-[11px] text-[#6f4e56]">
              {isGameMode
                ? 'Game di Tab Arena bebas dipilih langsung oleh pemain; level/stage di dalam tiap game tetap terkunci progresif.'
                : 'Atur nama, urutan, tema warna, serta materi yang tampil berurutan di Tab Belajar.'}
            </p>
          </div>
          <button type="button" onClick={load} className={btnSoft}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">No. Unit</label>
            <input
              type="number"
              min={1}
              required
              value={unitForm.unitNumber}
              onChange={(e) => setUnitForm({ ...unitForm, unitNumber: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Urutan</label>
            <input
              type="number"
              min={1}
              required
              value={unitForm.order}
              onChange={(e) => setUnitForm({ ...unitForm, order: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Tag JP</label>
            <input
              value={unitForm.jpTag}
              onChange={(e) => setUnitForm({ ...unitForm, jpTag: e.target.value })}
              placeholder="第五単元 • LANJUTAN"
              className={inputCls}
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-bold text-[#6f4e56]">
              {isGameMode ? 'Nama Kelompok Game' : 'Judul Unit'}
            </label>
            <input
              ref={unitTitleInputRef}
              required
              value={unitForm.title}
              onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
              placeholder={isGameMode ? 'Arena Tantangan Hiragana' : 'Unit 5: Dakuten & Yoon'}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Warna Aksen</label>
            <input
              type="color"
              value={unitForm.accentColor}
              onChange={(e) => setUnitForm({ ...unitForm, accentColor: e.target.value })}
              className="h-[38px] w-full rounded-xl border border-[#e7cdd2] bg-white p-1 cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="text-[10px] font-bold text-[#6f4e56]">Bagian Induk</label>
            <select
              value={unitForm.sectionId}
              onChange={(e) => setUnitForm({ ...unitForm, sectionId: e.target.value })}
              className={inputCls}
            >
              <option value="">(Tanpa Bagian)</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  Bagian {s.sectionNumber}: {s.title.replace(/^Bagian \d+:\s*/i, '')}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="text-[10px] font-bold text-[#6f4e56]">Deskripsi Unit</label>
            <input
              value={unitForm.subtitle}
              onChange={(e) => setUnitForm({ ...unitForm, subtitle: e.target.value })}
              placeholder="Penjelasan singkat materi yang dipelajari di unit ini..."
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="text-[10px] font-bold text-[#6f4e56]">
              Buku Panduan Unit (Guidebook — ala ikon buku di kanan banner Duolingo)
            </label>
            <input
              value={unitForm.guidebookText}
              onChange={(e) => setUnitForm({ ...unitForm, guidebookText: e.target.value })}
              placeholder="Ringkasan teori / contoh kalimat..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">Kategori Halaman</label>
            <select
              value={unitForm.kind}
              onChange={(e) => {
                const nextKind = e.target.value === 'game' ? 'game' : 'learn'
                setUnitForm({
                  ...unitForm,
                  kind: nextKind,
                  sequentialLock: nextKind === 'learn',
                })
              }}
              className={inputCls}
            >
              <option value="learn">Belajar (Kurikulum)</option>
              <option value="game">Game (Arena)</option>
            </select>
          </div>
          <div className="sm:col-span-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#6f4e56] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={unitForm.sequentialLock}
                onChange={(e) => setUnitForm({ ...unitForm, sequentialLock: e.target.checked })}
              />
              Kunci Bertahap
            </label>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#6f4e56] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={unitForm.isActive}
                onChange={(e) => setUnitForm({ ...unitForm, isActive: e.target.checked })}
              />
              Aktif
            </label>
            <button type="submit" className={`${btnPrimary} flex-1`}>
              <Plus className="w-3.5 h-3.5" />
              {editingUnitId ? 'Simpan Unit' : 'Tambah Unit'}
            </button>
            {editingUnitId && (
              <button type="button" onClick={resetUnitForm} className={btnSoft}>
                Batal
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Modal Item Editor */}
      <AdminModal
        open={Boolean(itemModalUnitId)}
        title={editingItemId ? `Edit Materi: ${itemForm.title}` : 'Tambah Materi Baru ke Unit'}
        subtitle="Pilih jenis konten Huruf (Kana), Kosakata (Kata), atau Susun Kalimat — bisa tambah kata/kalimat baru langsung."
        maxWidthClass="max-w-4xl"
        onClose={() => {
          setItemModalUnitId(null)
          setEditingItemId(null)
        }}
      >
        <form onSubmit={saveItem} className="space-y-3">

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Unit Tujuan</label>
              <select
                value={itemForm.unitId}
                onChange={(e) => setItemForm({ ...itemForm, unitId: e.target.value })}
                className={inputCls}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}: {u.title.replace(/^Unit \d+:\s*/i, '')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Jenis Aktivitas</label>
              <input
                list="section-key-presets"
                required
                value={itemForm.sectionKey}
                onChange={(e) => setItemForm({ ...itemForm, sectionKey: e.target.value })}
                placeholder="Pilih atau ketik (mis. gojuon)"
                className={inputCls}
              />
              <datalist id="section-key-presets">
                {SECTION_KEY_PRESETS.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">No. Step</label>
              <input
                type="number"
                min={1}
                value={itemForm.stepNumber}
                onChange={(e) => setItemForm({ ...itemForm, stepNumber: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Urutan</label>
              <input
                type="number"
                min={1}
                value={itemForm.order}
                onChange={(e) => setItemForm({ ...itemForm, order: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Syarat Min. Lv</label>
              <input
                type="number"
                min={1}
                max={100}
                value={itemForm.minUnlockedLevel}
                onChange={(e) =>
                  setItemForm({ ...itemForm, minUnlockedLevel: Number(e.target.value) })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Ikon</label>
              <select
                value={itemForm.iconKey}
                onChange={(e) => setItemForm({ ...itemForm, iconKey: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Judul Materi</label>
              <input
                required
                value={itemForm.title}
                onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">Subjudul Singkat</label>
              <input
                value={itemForm.subtitle}
                onChange={(e) => setItemForm({ ...itemForm, subtitle: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
            <div>
              <label className="text-[10px] font-bold text-[#6f4e56]">
                Jumlah Bagian (1–12)
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={itemForm.totalParts}
                onChange={(e) =>
                  setItemForm({ ...itemForm, totalParts: Math.max(1, Math.min(12, Number(e.target.value) || 4)) })
                }
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-5">
              <label className="text-[10px] font-bold text-[#6f4e56]">
                Label Tiap Bagian (dipisah koma — default: Kenali, Latih, Ulang, Ujian)
              </label>
              <input
                value={itemForm.partLabels}
                onChange={(e) => setItemForm({ ...itemForm, partLabels: e.target.value })}
                placeholder="Kenali, Latih, Ulang, Ujian"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-[#6f4e56]">
              Panduan / Isi Materi (ditampilkan sebagai keterangan kurikulum)
            </label>
            <textarea
              rows={2}
              value={itemForm.materialNotes}
              onChange={(e) => setItemForm({ ...itemForm, materialNotes: e.target.value })}
              placeholder="Jelaskan materi seperti apa yang dipelajari dan bagaimana cara mengerjakannya..."
              className={inputCls}
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
              Jenis Konten Materi
            </label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['chars', 'Huruf (Kana)'],
                  ['words', 'Kosakata (Kata)'],
                  ['sentences', 'Susun Kalimat'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    const nextKey =
                      !editingItemId && !itemForm.sectionKey.trim()
                        ? val === 'words'
                          ? 'words-drill'
                          : val === 'sentences'
                            ? 'sentence-arrange'
                            : ''
                        : itemForm.sectionKey
                    setItemForm({ ...itemForm, contentType: val, sectionKey: nextKey })
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                    itemForm.contentType === val
                      ? 'bg-[#9e2431] text-white'
                      : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0d3d9]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {itemForm.contentType === 'chars' && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                Cakupan Grup Huruf (kosongkan jika semua huruf)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {availableGroups.map((g) => {
                  const selected = itemForm.groups.includes(g)
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGroup(g)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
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
          )}

          {itemForm.contentType === 'words' && (
            <div className="space-y-3 rounded-2xl border border-[#f2e1e5] bg-white p-3">
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                  Kategori Kosakata (kosongkan jika semua kategori)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableWordCategories.map((cat) => {
                    const selected = itemForm.wordCategories.includes(cat)
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleWordCategory(cat)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          selected
                            ? 'bg-[#005e5a] text-white'
                            : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0d3d9]'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                  Pilih Kata Spesifik (opsional — {itemForm.wordIds.length} dipilih)
                </p>
                <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 pr-1">
                  {availableWords.map((w) => {
                    const selected = itemForm.wordIds.includes(w.id)
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => toggleWordId(w.id)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer border ${
                          selected
                            ? 'bg-[#005e5a] text-white border-[#005e5a]'
                            : 'bg-[#fdf8f9] text-[#2b171b] border-[#ebd3d8] hover:bg-[#f9eaed]'
                        }`}
                      >
                        {w.word} ({w.meaningId})
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="rounded-xl bg-[#f4fbfa] border border-[#cde5e2] p-2.5 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#005e5a]">
                  + Tambah Kosakata Baru Langsung (otomatis dipilih)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                  <input
                    value={quickWord.word}
                    onChange={(e) => setQuickWord({ ...quickWord, word: e.target.value })}
                    placeholder="Kata (mis. パン / さくら)"
                    className={inputCls}
                  />
                  <input
                    value={quickWord.romaji}
                    onChange={(e) => setQuickWord({ ...quickWord, romaji: e.target.value })}
                    placeholder="Romaji (mis. sakura)"
                    className={inputCls}
                  />
                  <input
                    value={quickWord.meaningId}
                    onChange={(e) => setQuickWord({ ...quickWord, meaningId: e.target.value })}
                    placeholder="Arti (mis. Bunga sakura)"
                    className={inputCls}
                  />
                  <input
                    list="quick-word-categories"
                    value={quickWord.category}
                    onChange={(e) => setQuickWord({ ...quickWord, category: e.target.value })}
                    placeholder="Kategori"
                    className={inputCls}
                  />
                  <datalist id="quick-word-categories">
                    {availableWordCategories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    disabled={savingQuickWord}
                    onClick={createQuickWord}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#005e5a] px-3 py-2 text-xs font-bold text-white hover:bg-[#004845] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {savingQuickWord ? 'Menyimpan...' : 'Simpan & Pilih'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {itemForm.contentType === 'sentences' && (
            <div className="space-y-3 rounded-2xl border border-[#f2e1e5] bg-white p-3">
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                  Level Kalimat (kosongkan jika semua level)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableSentenceLevels.map((lvl) => {
                    const selected = itemForm.sentenceLevels.includes(lvl)
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => toggleSentenceLevel(lvl)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          selected
                            ? 'bg-[#6d28d9] text-white'
                            : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0d3d9]'
                        }`}
                      >
                        Level {lvl}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                  Pilih Kalimat Spesifik (opsional — {itemForm.sentenceIds.length} dipilih)
                </p>
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                  {availableSentences.map((s) => {
                    const selected = itemForm.sentenceIds.includes(s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSentenceId(s.id)}
                        className={`w-full text-left rounded-lg px-2.5 py-1.5 text-[11px] cursor-pointer border flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-[#6d28d9]/10 text-[#4c1d95] border-[#6d28d9]'
                            : 'bg-[#fdf8f9] text-[#2b171b] border-[#ebd3d8] hover:bg-[#f9eaed]'
                        }`}
                      >
                        <span className="truncate font-semibold">
                          {s.sentence} — <span className="font-normal">{s.meaningId}</span>
                        </span>
                        <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold">
                          Lv.{s.level}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="rounded-xl bg-[#f6f2ff] border border-[#ddd6fe] p-2.5 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6d28d9]">
                  + Tambah Kalimat Baru Langsung (pisahkan spasi antar kata untuk potongan susun)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                  <input
                    value={quickSentence.sentence}
                    onChange={(e) =>
                      setQuickSentence({ ...quickSentence, sentence: e.target.value })
                    }
                    placeholder="わたし は がくせい です"
                    className={`${inputCls} sm:col-span-2`}
                  />
                  <input
                    value={quickSentence.romaji}
                    onChange={(e) =>
                      setQuickSentence({ ...quickSentence, romaji: e.target.value })
                    }
                    placeholder="watashi wa gakusei desu"
                    className={inputCls}
                  />
                  <input
                    value={quickSentence.meaningId}
                    onChange={(e) =>
                      setQuickSentence({ ...quickSentence, meaningId: e.target.value })
                    }
                    placeholder="Saya adalah pelajar"
                    className={inputCls}
                  />
                  <select
                    value={quickSentence.level}
                    onChange={(e) =>
                      setQuickSentence({ ...quickSentence, level: Number(e.target.value) })
                    }
                    className={inputCls}
                  >
                    <option value={1}>Level 1</option>
                    <option value={2}>Level 2</option>
                    <option value={3}>Level 3</option>
                    <option value={4}>Level 4</option>
                  </select>
                  <button
                    type="button"
                    disabled={savingQuickSentence}
                    onClick={createQuickSentence}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#6d28d9] px-3 py-2 text-xs font-bold text-white hover:bg-[#5b21b6] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {savingQuickSentence ? 'Menyimpan...' : 'Simpan & Pilih'}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#2b171b] cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isActive}
                onChange={(e) => setItemForm({ ...itemForm, isActive: e.target.checked })}
              />
              Tampilkan materi ini di aplikasi
            </label>
            <button type="submit" className={btnPrimary}>
              {editingItemId ? 'Simpan Perubahan Materi' : 'Tambahkan Materi'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Filter Kategori & Search Unit */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#9a737c] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={unitSearch}
            onChange={(e) => setUnitSearch(e.target.value)}
            placeholder="Cari judul unit, tag JP, atau materi..."
            className={`${inputCls} pl-9`}
          />
        </div>
        {mode === 'all' &&
          (
            [
              ['all', `Semua (${units.length})`],
              ['learn', `Belajar (${units.filter((u) => u.kind !== 'game').length})`],
              ['game', `Game (${units.filter((u) => u.kind === 'game').length})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setKindFilter(val)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                kindFilter === val
                  ? 'bg-[#9e2431] text-white'
                  : 'bg-white border border-[#e7cdd2] text-[#6f4e56] hover:bg-[#fffafb]'
              }`}
            >
              {label}
            </button>
          ))}
      </div>

      {/* Unit Cards */}
      {loading ? (
        <JapanLoading
          message={
            isGameMode
              ? 'Memuat daftar Arena Game...'
              : 'Memuat daftar unit & materi...'
          }
        />
      ) : (() => {
        const filteredUnits = units.filter((u) => {
          const effectiveKind = isGameMode ? 'game' : isLearnMode ? 'learn' : kindFilter
          const matchKind =
            effectiveKind === 'all'
              ? true
              : effectiveKind === 'game'
                ? u.kind === 'game'
                : u.kind !== 'game'
          if (!matchKind) return false
          const term = unitSearch.trim().toLowerCase()
          if (!term) return true
          return (
            u.title.toLowerCase().includes(term) ||
            u.jpTag.toLowerCase().includes(term) ||
            u.subtitle.toLowerCase().includes(term) ||
            u.items.some(
              (it) =>
                it.title.toLowerCase().includes(term) ||
                it.sectionKey.toLowerCase().includes(term),
            )
          )
        })
        if (filteredUnits.length === 0) {
          return (
            <div className="rounded-3xl border border-dashed border-[#e7cdd2] bg-white p-8 text-center space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#2b171b]">
                  {unitSearch.trim()
                    ? 'Tidak ada hasil yang cocok.'
                    : isGameMode
                      ? 'Belum ada stage game.'
                      : 'Belum ada unit materi belajar.'}
                </p>
                <p className="text-xs text-[#6f4e56]">
                  {unitSearch.trim()
                    ? 'Coba kata kunci lain atau hapus pencarian.'
                    : isGameMode
                      ? 'Buat unit game pertama lalu pasangkan materi belajar yang akan diujikan.'
                      : 'Buat unit pertama untuk mulai menyusun huruf, kosakata, dan kalimat belajar.'}
                </p>
              </div>
              {unitSearch.trim() ? (
                <button type="button" onClick={() => setUnitSearch('')} className={btnSoft}>
                  Reset Pencarian
                </button>
              ) : (
                <button type="button" onClick={focusNewUnitForm} className={btnPrimary}>
                  <Plus className="w-3.5 h-3.5" />
                  {isGameMode ? 'Buat Stage Pertama' : 'Buat Unit Pertama'}
                </button>
              )}
            </div>
          )
        }
        return (
          <div className="space-y-4">
            {filteredUnits.map((unit, uIdx) => (
            <section
              key={unit.id}
              className={`rounded-3xl border bg-white p-5 shadow-sm space-y-3 ${
                unit.isActive ? 'border-[#f0dce0]' : 'border-dashed border-gray-300 opacity-75'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-2xl text-white font-bold text-sm flex items-center justify-center shrink-0"
                    style={{ backgroundColor: unit.accentColor }}
                  >
                    U{unit.unitNumber}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9e2431]">
                      {unit.section
                        ? `BAGIAN ${unit.section.sectionNumber}, UNIT ${unit.unitNumber} • `
                        : `UNIT ${unit.unitNumber} • `}
                      {unit.jpTag} {!unit.isActive ? '• NONAKTIF' : ''}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          unit.kind === 'game'
                            ? 'bg-[#005e5a]/10 text-[#005e5a]'
                            : 'bg-[#9e2431]/10 text-[#9e2431]'
                        }`}
                      >
                        {unit.kind === 'game' ? 'ARENA GAME' : 'JALUR BELAJAR'}
                      </span>
                      <span className="rounded-md bg-[#f5eef0] px-2 py-0.5 text-[10px] font-semibold text-[#6f4e56]">
                        {unit.sequentialLock ? 'Kunci Bertahap' : 'Bebas Pilih'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#2b171b]">{unit.title}</h3>
                    <p className="text-xs text-[#6f4e56]">{unit.subtitle}</p>
                    {unit.guidebookText && (
                      <p className="mt-1 text-[11px] text-[#005e5a] bg-[#005e5a]/5 rounded-lg px-2 py-1 inline-block">
                        Buku Panduan: {unit.guidebookText}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={uIdx === 0}
                    onClick={() => moveUnit(filteredUnits, uIdx, -1)}
                    className={`${btnSoft} disabled:opacity-30`}
                    title="Geser Unit Naik"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={uIdx === filteredUnits.length - 1}
                    onClick={() => moveUnit(filteredUnits, uIdx, 1)}
                    className={`${btnSoft} disabled:opacity-30`}
                    title="Geser Unit Turun"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleUnitActive(unit)}
                    className={btnSoft}
                    title={unit.isActive ? 'Sembunyikan Unit' : 'Aktifkan Unit'}
                  >
                    {unit.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <Link
                    href={`/admin/units/${encodeURIComponent(unit.id)}`}
                    className={btnSoft}
                    title="Lihat & Edit Detail Unit"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Detail</span>
                  </Link>
                  <Link
                    href={`/admin/units/${encodeURIComponent(unit.id)}`}
                    className={btnSoft}
                    title="Edit Detail Unit di Halaman Khusus"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => openNewItem(unit)}
                    className={btnPrimary}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isGameMode ? 'Stage / Game' : 'Materi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteUnit(unit)}
                    className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                    title="Hapus Unit"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                {unit.items.length === 0 ? (
                  <div className="rounded-2xl bg-[#fdf4f5] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6f4e56]">
                    <span>
                      {isGameMode
                        ? 'Belum ada stage di kelompok game ini.'
                        : 'Belum ada materi di unit ini.'}
                    </span>
                    <button type="button" onClick={() => openNewItem(unit)} className={btnSoft}>
                      <Plus className="w-3 h-3" />
                      {isGameMode ? 'Buat Stage Pertama' : 'Tambah Materi'}
                    </button>
                  </div>
                ) : (
                  unit.items.map((item, iIdx) => {
                    const attachedBadge =
                      item.contentType === 'words'
                        ? item.wordIds?.length > 0
                          ? `${item.wordIds.length} kata terpasang`
                          : item.wordCategories?.length > 0
                            ? `${item.wordCategories.length} kategori kata`
                            : 'Semua kosakata'
                        : item.contentType === 'sentences'
                          ? item.sentenceIds?.length > 0
                            ? `${item.sentenceIds.length} kalimat terpasang`
                            : item.sentenceLevels?.length > 0
                              ? `Kalimat ${item.sentenceLevels.map((l) => `Lv.${l}`).join(', ')}`
                              : 'Semua kalimat'
                          : item.groups.length > 0
                            ? `${item.groups.length} grup huruf terpasang`
                            : 'Semua huruf'
                    return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border px-3.5 py-3 flex flex-wrap items-start justify-between gap-3 ${
                        item.isActive
                          ? 'bg-[#fdf8f9] border-[#f2e1e5]'
                          : 'bg-gray-50 border-dashed border-gray-300 opacity-70'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-white border border-[#ebd3d8] px-2 py-0.5 text-[11px] font-bold text-[#9e2431] tabular-nums">
                            #{item.stepNumber}
                          </span>
                          <p className="text-sm font-bold text-[#2b171b]">{item.title}</p>
                          {(Array.isArray(item.contentTypes) && item.contentTypes.length > 0
                            ? item.contentTypes
                            : [item.contentType || 'chars']
                          ).map((ct) => {
                            const label =
                              ct === 'sentences'
                                ? 'KALIMAT'
                                : ct === 'words'
                                  ? 'KATA'
                                  : ct === 'meaning'
                                    ? 'CARI ARTI'
                                    : ct === 'arrange'
                                      ? 'SUSUN KATA'
                                      : 'HURUF'
                            const cls =
                              ct === 'sentences'
                                ? 'bg-[#6d28d9]/10 text-[#6d28d9]'
                                : ct === 'words'
                                  ? 'bg-[#005e5a]/10 text-[#005e5a]'
                                  : ct === 'meaning'
                                    ? 'bg-amber-100 text-amber-800'
                                    : ct === 'arrange'
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-[#9e2431]/10 text-[#9e2431]'
                            return (
                              <span
                                key={ct}
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}
                              >
                                {label}
                              </span>
                            )
                          })}
                          <span className="rounded-full bg-[#005e5a]/10 px-2 py-0.5 text-[10px] font-bold text-[#005e5a]">
                            {attachedBadge}
                          </span>
                          {item.minUnlockedLevel > 1 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <Lock className="w-2.5 h-2.5" />
                              Min. Lv.{item.minUnlockedLevel}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#9e2431]/10 px-2 py-0.5 text-[10px] font-bold text-[#9e2431]">
                            <span className="inline-flex gap-0.5">
                              {Array.from({ length: Math.min(item.totalParts || 4, 8) }).map((_, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className="w-1.5 h-1.5 rounded-full bg-[#9e2431]"
                                />
                              ))}
                            </span>
                            {item.totalParts || 4} bagian
                          </span>
                          {!item.isActive && (
                            <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-700">
                              Disembunyikan
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6f4e56]">{item.subtitle}</p>
                        {item.partLabels?.length > 0 && (
                          <p className="text-[10px] text-[#9e2431] font-semibold">
                            Sub-bagian ({item.totalParts || 4}): {item.partLabels.join(' → ')}
                          </p>
                        )}
                        {item.materialNotes && (
                          <p className="text-[11px] text-[#5c3d44] bg-white/80 rounded-xl px-2.5 py-1.5 border border-[#f2e1e5]">
                            {item.materialNotes}
                          </p>
                        )}
                        {item.groups.length > 0 && (
                          <p className="text-[10px] text-[#6f4e56]">
                            <strong>Grup huruf:</strong> {item.groups.join(', ')}
                          </p>
                        )}
                        {item.contentType === 'words' && (
                          <p className="text-[10px] text-[#005e5a]">
                            <strong>Kosakata:</strong>{' '}
                            {item.wordCategories?.length > 0
                              ? item.wordCategories.join(', ')
                              : 'Semua kategori'}
                            {item.wordIds?.length > 0
                              ? ` • ${item.wordIds.length} kata spesifik`
                              : ''}
                          </p>
                        )}
                        {item.contentType === 'sentences' && (
                          <p className="text-[10px] text-[#6d28d9]">
                            <strong>Kalimat:</strong>{' '}
                            {item.sentenceLevels?.length > 0
                              ? item.sentenceLevels.map((l) => `Lv.${l}`).join(', ')
                              : 'Semua level'}
                            {item.sentenceIds?.length > 0
                              ? ` • ${item.sentenceIds.length} kalimat spesifik`
                              : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={iIdx === 0}
                          onClick={() => moveItem(unit, iIdx, -1)}
                          className={`${btnSoft} disabled:opacity-30`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={iIdx === unit.items.length - 1}
                          onClick={() => moveItem(unit, iIdx, 1)}
                          className={`${btnSoft} disabled:opacity-30`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => toggleItemActive(item)} className={btnSoft}>
                          {item.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <Link
                          href={`/admin/items/${encodeURIComponent(item.id)}`}
                          className={btnSoft}
                          title="Lihat & Edit Detail"
                        >
                          <Info className="w-3.5 h-3.5" />
                          <span>Detail</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteItem(item)}
                          className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )})
                )}
              </div>
            </section>
          ))}
        </div>
        )
      })()}
    </div>
  )
}
