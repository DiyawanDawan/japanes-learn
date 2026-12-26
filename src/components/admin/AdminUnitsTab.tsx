'use client'

import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FolderOpen,
  Lock,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { RequestAccessModal } from './AdminCollaboratorsTab'
import { useAdminConfirm } from './AdminConfirmDialog'
import { AdminLanguageBadge } from './AdminLanguageBar'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import { SCRIPT_META, type JapaneseScript } from '@/lib/japaneseScript'
import type {
  CurriculumUnitRow,
  LanguageLevelRow,
  LanguagePermissions,
  LanguageRow,
  LearningSectionRow,
  LearningUnitItemRow,
  LearningUnitRow,
} from './types'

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
  'w-full rounded-xl border border-[#dfbfbe]/80 bg-[#fff0ef]/60 px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white focus:ring-2 focus:ring-[#7d061d]/10'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnOutline =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#251818] transition hover:bg-[#fff0ef] cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe9e8] cursor-pointer whitespace-nowrap'

function typeLabel(ct: string) {
  if (ct === 'sentences') return 'Susun Kalimat'
  if (ct === 'words') return 'Kosakata'
  if (ct === 'meaning') return 'Cari Arti'
  if (ct === 'arrange') return 'Susun Kata'
  return 'Huruf'
}

export default function AdminUnitsTab({
  onNotify,
  mode = 'all',
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
}: {
  onNotify: (msg: string, isError?: boolean) => void
  mode?: 'all' | 'learn' | 'game'
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
}) {
  const confirm = useAdminConfirm()
  const isGameMode = mode === 'game'
  const isLearnMode = mode === 'learn'
  const activeLanguage = languages.find((l) => l.code === selectedLang) ?? null

  const [units, setUnits] = useState<LearningUnitRow[]>([])
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [sections, setSections] = useState<LearningSectionRow[]>([])
  const [curriculumLevels, setCurriculumLevels] = useState<LanguageLevelRow[]>([])
  const [curriculumUnits, setCurriculumUnits] = useState<CurriculumUnitRow[]>([])
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableScripts, setAvailableScripts] = useState<JapaneseScript[]>([])
  const [availableWordCategories, setAvailableWordCategories] = useState<string[]>([])
  const [availableWords, setAvailableWords] = useState<
    Array<{ id: string; word: string; romaji: string; meaningId: string; category: string; script?: string }>
  >([])
  const [availableSentenceLevels, setAvailableSentenceLevels] = useState<number[]>([])
  const [availableSentences, setAvailableSentences] = useState<
    Array<{ id: string; sentence: string; romaji: string; meaningId: string; level: number; script?: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [savingSection, setSavingSection] = useState(false)
  const [savingUnit, setSavingUnit] = useState(false)
  const [savingItem, setSavingItem] = useState(false)

  // Filter & menu state
  const [bagianFilter, setBagianFilter] = useState<string>('all')
  const [unitSearch, setUnitSearch] = useState('')
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null)

  // Modals (progressive disclosure — Stitch redesign)
  const [bagianModalOpen, setBagianModalOpen] = useState(false)
  const [unitModalOpen, setUnitModalOpen] = useState(false)
  const [itemModalUnitId, setItemModalUnitId] = useState<string | null>(null)

  // Forms
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [sectionForm, setSectionForm] = useState({
    sectionNumber: 1,
    title: '',
    subtitle: '',
    accentColor: '#7d061d',
    isActive: true,
    order: 1,
  })

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null)
  const [unitForm, setUnitForm] = useState({
    id: '',
    sectionId: '',
    unitNumber: 1,
    jpTag: '',
    title: '',
    subtitle: '',
    guidebookText: '',
    accentColor: isGameMode ? '#004441' : '#7d061d',
    kind: (isGameMode ? 'game' : 'learn') as 'learn' | 'game',
    sequentialLock: !isGameMode,
    isActive: true,
    order: 1,
  })

  const [itemForm, setItemForm] = useState({
    unitId: '',
    levelId: '',
    curriculumUnitId: '',
    sectionKey: '',
    stepNumber: 1,
    title: '',
    subtitle: '',
    materialNotes: '',
    contentType: 'chars' as 'chars' | 'words' | 'sentences',
    scripts: [] as string[],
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

  const [quickWord, setQuickWord] = useState({
    word: '',
    romaji: '',
    meaningId: '',
    category: 'Umum',
  })
  const [savingQuickWord, setSavingQuickWord] = useState(false)
  const [quickSentence, setQuickSentence] = useState({
    sentence: '',
    romaji: '',
    meaningId: '',
    level: 1,
  })
  const [savingQuickSentence, setSavingQuickSentence] = useState(false)

  useEffect(() => {
    const closeMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-kebab-menu="true"]')) return
      setOpenMenuKey(null)
    }
    document.addEventListener('mousedown', closeMenu)
    return () => document.removeEventListener('mousedown', closeMenu)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [json, lvJson, cuJson] = await Promise.all([
        fetch(`/api/admin/units?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()),
        fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/admin/curriculum-units?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
          r.json(),
        ),
      ])
      if (lvJson?.ok) setCurriculumLevels(lvJson.data ?? [])
      if (cuJson?.ok) setCurriculumUnits(cuJson.data ?? [])
      if (json.ok) {
        if (json.permissions) setLangPermissions(json.permissions)
        const list: LearningUnitRow[] = json.data ?? []
        const secList: LearningSectionRow[] = json.sections ?? []
        setUnits(list)
        setSections(secList)
        setAvailableGroups(json.availableGroups ?? [])
        setAvailableScripts(json.availableScripts ?? [])
        setAvailableWordCategories(json.availableWordCategories ?? [])
        setAvailableWords(json.availableWords ?? [])
        setAvailableSentenceLevels(json.availableSentenceLevels ?? [])
        setAvailableSentences(json.availableSentences ?? [])
      } else {
        onNotify(json.message || 'Gagal memuat unit.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [onNotify, selectedLang])

  useEffect(() => {
    load()
  }, [load])

  // --- Bagian CRUD ---
  const openBagianModal = () => {
    const nextNum = sections.reduce((m, s) => Math.max(m, s.sectionNumber), 0) + 1
    setEditingSectionId(null)
    setSectionForm({
      sectionNumber: nextNum,
      title: '',
      subtitle: '',
      accentColor: '#7d061d',
      isActive: true,
      order: nextNum,
    })
    setBagianModalOpen(true)
  }

  const saveSection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingSection) return
    setSavingSection(true)
    try {
      const wasEditing = Boolean(editingSectionId)
      const res = await fetch('/api/admin/sections', {
        method: wasEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          wasEditing
            ? { id: editingSectionId, ...sectionForm }
            : { ...sectionForm, lang: selectedLang },
        ),
      })
      const json = await res.json()
      if (json.ok) {
        onNotify(wasEditing ? 'Bagian diperbarui.' : 'Bagian baru ditambahkan.')
        setEditingSectionId(null)
        setBagianModalOpen(false)
        const nextNum = sections.reduce((m, s) => Math.max(m, s.sectionNumber), 0) + (wasEditing ? 1 : 2)
        setSectionForm({
          sectionNumber: nextNum,
          title: '',
          subtitle: '',
          accentColor: '#7d061d',
          isActive: true,
          order: nextNum,
        })
        await load()
      } else onNotify(json.message || 'Gagal menyimpan Bagian.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingSection(false)
    }
  }

  const deleteSection = async (s: LearningSectionRow) => {
    const ok = await confirm({
      title: 'Hapus Bagian',
      message: `Hapus "${s.title}"?\nUnit di dalamnya tetap aman (tanpa Bagian).`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/sections?id=${encodeURIComponent(s.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify('Bagian dihapus.')
      if (bagianFilter === s.id) setBagianFilter('all')
      load()
    } else onNotify(json.message || 'Gagal menghapus Bagian.', true)
  }

  // --- Unit CRUD ---
  const openNewUnitModal = () => {
    const nextNum = units.reduce((m, u) => Math.max(m, u.unitNumber), 0) + 1
    const nextOrder = units.reduce((m, u) => Math.max(m, u.order), 0) + 1
    setEditingUnitId(null)
    setUnitForm({
      id: '',
      sectionId: sections[0]?.id || '',
      unitNumber: nextNum,
      jpTag: '',
      title: '',
      subtitle: '',
      guidebookText: '',
      accentColor: isGameMode ? '#004441' : '#7d061d',
      kind: isGameMode ? 'game' : 'learn',
      sequentialLock: !isGameMode,
      isActive: true,
      order: nextOrder,
    })
    setUnitModalOpen(true)
  }

  const openEditUnitModal = (u: LearningUnitRow) => {
    setEditingUnitId(u.id)
    setUnitForm({
      id: u.id,
      sectionId: u.sectionId || '',
      unitNumber: u.unitNumber,
      jpTag: u.jpTag,
      title: u.title,
      subtitle: u.subtitle,
      guidebookText: u.guidebookText ?? '',
      accentColor: u.accentColor,
      kind: u.kind === 'game' ? 'game' : 'learn',
      sequentialLock: u.sequentialLock,
      isActive: u.isActive,
      order: u.order,
    })
    setUnitModalOpen(true)
  }

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingUnit) return
    setSavingUnit(true)
    try {
      const res = await fetch('/api/admin/units', {
        method: editingUnitId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingUnitId ? { ...unitForm, id: editingUnitId } : { ...unitForm, lang: selectedLang },
        ),
      })
      const json = await res.json()
      if (json.ok) {
        onNotify(editingUnitId ? 'Unit diperbarui.' : 'Unit baru ditambahkan.')
        setUnitModalOpen(false)
        setEditingUnitId(null)
        await load()
      } else onNotify(json.message || 'Gagal menyimpan unit.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingUnit(false)
    }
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

  const deleteUnit = async (u: LearningUnitRow) => {
    const ok = await confirm({
      title: 'Hapus Unit & Materi',
      message: `Hapus "${u.title}" beserta seluruh materi di dalamnya?\nTindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Hapus Unit',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/units?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.ok) {
      onNotify('Unit dihapus.')
      load()
    } else onNotify(json.message || 'Gagal menghapus unit.', true)
  }

  // --- Item CRUD ---
  const openNewItem = (unit: LearningUnitRow) => {
    const totalItems = units.reduce((acc, u) => acc + u.items.length, 0)
    const nextOrder = unit.items.reduce((m, i) => Math.max(m, i.order), 0) + 1
    const matchedCu =
      curriculumUnits.find((cu) => cu.legacyUnitId === unit.id) ?? curriculumUnits[0] ?? null
    const defaultLevelId = matchedCu?.levelId ?? curriculumLevels[0]?.id ?? ''
    setItemModalUnitId(unit.id)
    setItemForm({
      unitId: unit.id,
      levelId: defaultLevelId,
      curriculumUnitId: matchedCu?.id ?? '',
      sectionKey: '',
      stepNumber: totalItems + 1,
      title: '',
      subtitle: '',
      materialNotes: '',
      contentType: 'chars',
      scripts: [],
      groups: [],
      wordCategories: [],
      wordIds: [],
      sentenceLevels: [],
      sentenceIds: [],
      iconKey: isGameMode ? 'gamepad' : 'book',
      minUnlockedLevel: 1,
      totalParts: 4,
      partLabels: 'Kenali, Latih, Ulang, Ujian',
      isActive: true,
      order: nextOrder,
    })
  }

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingItem) return
    if (curriculumLevels.length > 0 && (!itemForm.levelId || !itemForm.curriculumUnitId)) {
      onNotify('Wajib pilih Level / Bagian dan Unit Kurikulum tujuan terlebih dahulu.', true)
      return
    }
    setSavingItem(true)
    try {
      const res = await fetch('/api/admin/unit-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(itemForm),
      })
      const json = await res.json()
      if (json.ok) {
        onNotify('Materi baru ditambahkan ke unit.')
        setItemModalUnitId(null)
        await load()
      } else onNotify(json.message || 'Gagal menyimpan materi.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingItem(false)
    }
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
    const ok = await confirm({
      title: 'Hapus Materi',
      message: `Hapus materi "${item.title}" (${item.sectionKey})?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/unit-items?id=${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (json.ok) {
      onNotify('Materi dihapus.')
      load()
    } else onNotify(json.message || 'Gagal menghapus materi.', true)
  }

  const createQuickWord = async () => {
    const isJa = selectedLang === 'ja'
    if (!quickWord.word.trim() || (isJa && !quickWord.romaji.trim()) || !quickWord.meaningId.trim()) {
      onNotify(
        isJa ? 'Isi kata, romaji, dan arti.' : 'Isi kata/frasa dan arti Indonesia.',
        true,
      )
      return
    }
    setSavingQuickWord(true)
    try {
      const payload = isJa
        ? { ...quickWord, order: availableWords.length + 1, lang: selectedLang }
        : {
            word: quickWord.word,
            romaji: '',
            phonetic: quickWord.romaji.trim() || null,
            meaningId: quickWord.meaningId,
            category: quickWord.category,
            order: availableWords.length + 1,
            lang: selectedLang,
          }
      const res = await fetch('/api/admin/hiragana-words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        onNotify(json.message || 'Gagal menambah kata baru.', true)
        return
      }
      const created = json.data
      setAvailableWords((prev) => [...prev, created])
      setAvailableWordCategories((prev) =>
        prev.includes(created.category) ? prev : [...prev, created.category].sort(),
      )
      setItemForm((prev) => ({
        ...prev,
        wordIds: prev.wordIds.includes(created.id) ? prev.wordIds : [...prev.wordIds, created.id],
      }))
      setQuickWord({ word: '', romaji: '', meaningId: '', category: created.category })
      onNotify(`Kata "${created.word}" ditambahkan & dipilih.`)
    } finally {
      setSavingQuickWord(false)
    }
  }

  const createQuickSentence = async () => {
    const isJa = selectedLang === 'ja'
    if (!quickSentence.sentence.trim() || (isJa && !quickSentence.romaji.trim()) || !quickSentence.meaningId.trim()) {
      onNotify(
        isJa ? 'Isi kalimat, romaji, dan arti.' : 'Isi kalimat dan arti Indonesia.',
        true,
      )
      return
    }
    setSavingQuickSentence(true)
    try {
      const payload = isJa
        ? { ...quickSentence, order: availableSentences.length + 1, lang: selectedLang }
        : {
            sentence: quickSentence.sentence,
            romaji: '',
            phonetic: quickSentence.romaji.trim() || null,
            meaningId: quickSentence.meaningId,
            level: quickSentence.level,
            order: availableSentences.length + 1,
            lang: selectedLang,
          }
      const res = await fetch('/api/admin/sentences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !json.data) {
        onNotify(json.message || 'Gagal menambah kalimat baru.', true)
        return
      }
      const created = json.data
      setAvailableSentences((prev) => [...prev, created])
      setAvailableSentenceLevels((prev) =>
        prev.includes(created.level) ? prev : [...prev, created.level].sort((a, b) => a - b),
      )
      setItemForm((prev) => ({
        ...prev,
        sentenceIds: prev.sentenceIds.includes(created.id)
          ? prev.sentenceIds
          : [...prev.sentenceIds, created.id],
      }))
      setQuickSentence({ sentence: '', romaji: '', meaningId: '', level: created.level })
      onNotify(`Kalimat "${created.sentence}" ditambahkan & dipilih.`)
    } finally {
      setSavingQuickSentence(false)
    }
  }

  const modeUnits = units.filter((u) => {
    if (isGameMode) return u.kind === 'game'
    if (isLearnMode) return u.kind !== 'game'
    return true
  })

  const canEditWholeLang = Boolean(langPermissions?.canEditLanguage)
  const canEditItemRow = (item: LearningUnitItemRow) =>
    canEditWholeLang ||
    Boolean(
      langPermissions &&
        ((item.levelId && langPermissions.editableLevelIds.includes(item.levelId)) ||
          (item.curriculumUnitId &&
            langPermissions.editableUnitIds.includes(item.curriculumUnitId))),
    )

  const filteredUnits = modeUnits.filter((u) => {
    if (bagianFilter !== 'all' && u.sectionId !== bagianFilter) return false
    const term = unitSearch.trim().toLowerCase()
    if (!term) return true
    return (
      u.title.toLowerCase().includes(term) ||
      u.jpTag.toLowerCase().includes(term) ||
      u.subtitle.toLowerCase().includes(term) ||
      u.items.some(
        (it) =>
          it.title.toLowerCase().includes(term) ||
          it.subtitle.toLowerCase().includes(term) ||
          it.sectionKey.toLowerCase().includes(term),
      )
    )
  })

  const toggleStr = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
  const toggleNum = (list: number[], value: number) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value]

  return (
    <div className="space-y-5">
      {/* Stitch Page Header + Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-[22px] font-bold tracking-tight text-[#251818]">
            {isGameMode ? 'Arena Game' : 'Materi Belajar'}
          </h1>
          <p className="text-sm text-[#584141]">
            {isGameMode
              ? 'Atur daftar stage permainan, aturan buka level, dan pasangkan materi yang diujikan.'
              : 'Susun bagian, unit, dan materi latihan yang tampil berurutan di aplikasi.'}
          </p>
        </div>

        {canEditWholeLang ? (
          <div className="flex items-center gap-2.5">
            {!isGameMode && (
              <button type="button" onClick={openBagianModal} className={btnOutline}>
                <FolderOpen className="w-4 h-4 text-[#584141]" />
                <span>Kelola Bagian</span>
              </button>
            )}
            <button type="button" onClick={openNewUnitModal} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              <span>{isGameMode ? 'Stage Baru' : 'Unit Baru'}</span>
            </button>
          </div>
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
            {langPermissions.isCollaborator ? (
              <>
                <strong>Akses Kolaborator Terbatas</strong> — Anda dapat mengatur{' '}
                {isGameMode ? 'stage Arena Game' : 'materi'} yang terhubung ke level/unit Anda.
                Item lainnya berstatus Lihat Saja.
              </>
            ) : (
              <>
                <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin untuk menambah atau
                mengubah {isGameMode ? 'Arena Game' : 'Unit Belajar'} pada bahasa ini.
              </>
            )}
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

      {/* Stitch Compact Filter Tabs & Pill Search Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter Bagian">
          <button
            type="button"
            role="tab"
            aria-selected={bagianFilter === 'all'}
            onClick={() => setBagianFilter('all')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
              bagianFilter === 'all'
                ? 'bg-[#7d061d] text-white'
                : 'bg-white border border-[#dfbfbe]/70 text-[#584141] hover:bg-[#fff0ef]'
            }`}
          >
            Semua {isGameMode ? 'Arena' : 'Unit'} ({modeUnits.length})
          </button>
          {!isGameMode &&
            sections.map((s) => {
              const active = bagianFilter === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setBagianFilter(s.id)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#7d061d] text-white'
                      : 'bg-white border border-[#dfbfbe]/70 text-[#584141] hover:bg-[#fff0ef]'
                  }`}
                >
                  Bagian {s.sectionNumber}: {s.title.replace(/^Bagian \d+:\s*/i, '')}
                </button>
              )
            })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#584141] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={unitSearch}
            onChange={(e) => setUnitSearch(e.target.value)}
            placeholder={isGameMode ? 'Cari stage atau game...' : 'Cari unit atau materi...'}
            className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-[#dfbfbe]/70 text-sm text-[#251818] placeholder:text-[#8c7170] outline-none focus:border-[#7d061d]"
          />
        </div>
      </div>

      {/* Ringkas Unit Cards */}
      {loading ? (
        <JapanLoading
          message={
            isGameMode ? 'Memuat daftar Arena Game...' : 'Memuat daftar unit & materi...'
          }
        />
      ) : filteredUnits.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#dfbfbe] bg-white p-10 text-center space-y-3">
          <div className="flex justify-center">
            <AdminLanguageBadge language={activeLanguage} />
          </div>
          <p className="text-sm font-bold text-[#251818]">
            {unitSearch.trim()
              ? 'Tidak ada hasil yang cocok.'
              : isGameMode
                ? `Belum ada stage game untuk ${activeLanguage?.name ?? 'bahasa ini'}.`
                : `Belum ada unit materi belajar untuk ${activeLanguage?.name ?? 'bahasa ini'}.`}
          </p>
          <p className="text-xs text-[#584141]">
            {unitSearch.trim()
              ? 'Coba kata kunci lain atau hapus filter pencarian.'
              : isGameMode
                ? 'Buat arena game pertama untuk bahasa ini lalu pasangkan materi yang diujikan.'
                : 'Buat unit pertama untuk mulai menyusun kurikulum bahasa ini.'}
          </p>
          {unitSearch.trim() || bagianFilter !== 'all' ? (
            <button
              type="button"
              onClick={() => {
                setUnitSearch('')
                setBagianFilter('all')
              }}
              className={btnSoft}
            >
              Reset Filter
            </button>
          ) : canEditWholeLang ? (
            <button type="button" onClick={openNewUnitModal} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              {isGameMode ? 'Buat Stage Pertama' : 'Buat Unit Pertama'}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredUnits.map((unit, uIdx) => {
            const unitMenuKey = `u:${unit.id}`
            const secText = unit.section ? `Bagian ${unit.section.sectionNumber} • ` : ''
            const kindText = unit.kind === 'game' ? 'Arena Game' : 'Jalur Belajar'
            return (
              <section
                key={unit.id}
                className={`rounded-3xl bg-white border overflow-visible transition ${
                  unit.isActive
                    ? 'border-[#dfbfbe]/60'
                    : 'border-dashed border-gray-300 opacity-75'
                }`}
              >
                {/* Unit Header */}
                <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dfbfbe]/40">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-white text-sm font-bold shrink-0"
                      style={{ backgroundColor: unit.accentColor || (isGameMode ? '#004441' : '#7d061d') }}
                    >
                      U{unit.unitNumber}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-bold text-[#251818] truncate">
                          {unit.title}
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ffe9e8] text-[#7d061d] text-[11px] font-semibold">
                          {unit.sequentialLock ? 'Kunci Bertahap' : 'Bebas Pilih'}
                        </span>
                        {!unit.isActive && (
                          <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-semibold">
                            Tersembunyi
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#584141]">
                        {secText}
                        {kindText} • {unit.items.length} materi terpasang
                      </p>
                    </div>
                  </div>

                  {canEditWholeLang ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openNewItem(unit)}
                      className={btnPrimary}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isGameMode ? 'Stage' : 'Materi'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditUnitModal(unit)}
                      className={btnSoft}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Unit</span>
                    </button>
                    <div className="relative" data-kebab-menu="true">
                      <button
                        type="button"
                        aria-label={`Opsi lainnya ${unit.title}`}
                        onClick={() =>
                          setOpenMenuKey((prev) => (prev === unitMenuKey ? null : unitMenuKey))
                        }
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {openMenuKey === unitMenuKey && (
                        <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#dfbfbe]/60 bg-white shadow-xl z-30 p-1.5 space-y-0.5">
                          <Link
                            href={`/admin/units/${encodeURIComponent(unit.id)}`}
                            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef]"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#584141]" />
                            Halaman Detail Unit
                          </Link>
                          <button
                            type="button"
                            disabled={uIdx === 0}
                            onClick={() => {
                              setOpenMenuKey(null)
                              moveUnit(filteredUnits, uIdx, -1)
                            }}
                            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5 text-[#584141]" />
                            Geser Naik
                          </button>
                          <button
                            type="button"
                            disabled={uIdx === filteredUnits.length - 1}
                            onClick={() => {
                              setOpenMenuKey(null)
                              moveUnit(filteredUnits, uIdx, 1)
                            }}
                            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5 text-[#584141]" />
                            Geser Turun
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuKey(null)
                              toggleUnitActive(unit)
                            }}
                            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] cursor-pointer"
                          >
                            {unit.isActive ? (
                              <EyeOff className="w-3.5 h-3.5 text-[#584141]" />
                            ) : (
                              <Eye className="w-3.5 h-3.5 text-[#584141]" />
                            )}
                            {unit.isActive ? 'Sembunyikan' : 'Tampilkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuKey(null)
                              deleteUnit(unit)
                            }}
                            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus Unit
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  ) : (
                    <span
                      title="Akses hanya lihat (Read Only)"
                      className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                    >
                      <Lock className="w-3 h-3" />
                      Lihat Saja
                    </span>
                  )}
                </div>

                {/* Divider-Separated Compact Materi Rows */}
                {unit.items.length === 0 ? (
                  <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#584141]">
                    <span>
                      {isGameMode
                        ? 'Belum ada stage di arena ini.'
                        : 'Belum ada materi di unit ini.'}
                    </span>
                    {canEditWholeLang && (
                      <button type="button" onClick={() => openNewItem(unit)} className={btnSoft}>
                        <Plus className="w-3.5 h-3.5" />
                        {isGameMode ? 'Tambah Stage' : 'Tambah Materi'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[#dfbfbe]/35">
                    {unit.items.map((item, iIdx) => {
                      const itemMenuKey = `i:${item.id}`
                      const types =
                        Array.isArray(item.contentTypes) && item.contentTypes.length > 0
                          ? item.contentTypes
                          : [item.contentType || 'chars']
                      const combinedTypes = types.map(typeLabel).join(' + ')
                      const miCount = item._count?.materialItems ?? 0
                      const scopeChip = (() => {
                        if (miCount > 0) {
                          return `${miCount} Pembahasan`
                        }
                        const parts: string[] = []
                        if (item.scripts && item.scripts.length > 0) {
                          parts.push(
                            item.scripts
                              .map((sc) => SCRIPT_META[sc as JapaneseScript]?.label ?? sc)
                              .join('/'),
                          )
                        }
                        if (types.includes('chars')) {
                          parts.push(
                            item.groups.length > 0
                              ? `${item.groups.length} grup`
                              : 'Semua huruf',
                          )
                        }
                        if (
                          types.includes('words') ||
                          types.includes('meaning') ||
                          types.includes('arrange')
                        ) {
                          if (item.wordIds?.length > 0) parts.push(`${item.wordIds.length} kata`)
                          else if (item.wordCategories?.length > 0) {
                            parts.push(`${item.wordCategories.length} kategori`)
                          } else parts.push('Semua kata')
                        }
                        if (types.includes('sentences')) {
                          if (item.sentenceIds?.length > 0) {
                            parts.push(`${item.sentenceIds.length} kalimat`)
                          } else if (item.sentenceLevels?.length > 0) {
                            parts.push(`Lv.${item.sentenceLevels.join(',')}`)
                          } else parts.push('Semua kalimat')
                        }
                        return `${parts.join(', ')} • ${item.totalParts || 4} tahap`
                      })()

                      return (
                        <div
                          key={item.id}
                          className={`px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#fff0ef]/45 transition ${
                            !item.isActive ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#ffe9e8] text-[#7d061d] text-xs font-bold tabular-nums shrink-0">
                              #{item.stepNumber}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#251818] truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#584141] truncate">
                                {item.subtitle || item.sectionKey}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span className="px-2.5 py-1 rounded-full bg-[#fff0ef] text-[#584141] text-[11px] font-semibold">
                              {combinedTypes}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-[#004441]/10 text-[#004441] text-[11px] font-semibold tabular-nums">
                              {scopeChip}
                            </span>
                            {!item.isActive && (
                              <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-[11px] font-semibold">
                                Nonaktif
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!canEditItemRow(item) && (
                              <span
                                title="Akses hanya lihat (Read Only)"
                                className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                              >
                                <Lock className="w-3 h-3" />
                                Lihat Saja
                              </span>
                            )}
                            <Link
                              href={`/admin/items/${encodeURIComponent(item.id)}`}
                              className="px-3.5 py-1.5 rounded-full bg-[#fff0ef] text-[#7d061d] hover:bg-[#ffe9e8] text-xs font-semibold transition"
                            >
                              {canEditItemRow(item) ? 'Atur' : 'Lihat'}
                            </Link>
                            {canEditItemRow(item) && (
                            <div className="relative" data-kebab-menu="true">
                              <button
                                type="button"
                                aria-label={`Opsi ${item.title}`}
                                onClick={() =>
                                  setOpenMenuKey((prev) =>
                                    prev === itemMenuKey ? null : itemMenuKey,
                                  )
                                }
                                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#584141] hover:bg-[#fff0ef] cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                              {openMenuKey === itemMenuKey && (
                                <div className="absolute right-0 mt-1.5 w-44 rounded-2xl border border-[#dfbfbe]/60 bg-white shadow-xl z-30 p-1.5 space-y-0.5">
                                  <button
                                    type="button"
                                    disabled={iIdx === 0}
                                    onClick={() => {
                                      setOpenMenuKey(null)
                                      moveItem(unit, iIdx, -1)
                                    }}
                                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] disabled:opacity-40 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5 text-[#584141]" />
                                    Geser Naik
                                  </button>
                                  <button
                                    type="button"
                                    disabled={iIdx === unit.items.length - 1}
                                    onClick={() => {
                                      setOpenMenuKey(null)
                                      moveItem(unit, iIdx, 1)
                                    }}
                                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] disabled:opacity-40 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5 text-[#584141]" />
                                    Geser Turun
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuKey(null)
                                      toggleItemActive(item)
                                    }}
                                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] cursor-pointer"
                                  >
                                    {item.isActive ? (
                                      <EyeOff className="w-3.5 h-3.5 text-[#584141]" />
                                    ) : (
                                      <Eye className="w-3.5 h-3.5 text-[#584141]" />
                                    )}
                                    {item.isActive ? 'Sembunyikan' : 'Tampilkan'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuKey(null)
                                      deleteItem(item)
                                    }}
                                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Hapus
                                  </button>
                                </div>
                              )}
                            </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      {/* Modal: Kelola Bagian */}
      <AdminModal
        open={bagianModalOpen}
        title="Kelola Bagian Kurikulum"
        subtitle="Kelompokkan unit belajar ke dalam Bagian besar agar alur belajar mudah diikuti."
        maxWidthClass="max-w-xl"
        onClose={() => {
          setBagianModalOpen(false)
          setEditingSectionId(null)
        }}
      >
        <div className="space-y-4">
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {sections.length === 0 ? (
              <p className="text-xs text-[#584141]">Belum ada bagian.</p>
            ) : (
              sections.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#dfbfbe]/50 bg-[#fff0ef]/50 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: s.accentColor }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#251818] truncate">
                        Bagian {s.sectionNumber}: {s.title.replace(/^Bagian \d+:\s*/i, '')}
                      </p>
                      {s.subtitle && (
                        <p className="text-[11px] text-[#584141] truncate">{s.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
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
                      className="p-1.5 rounded-full hover:bg-white text-[#584141] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(s)}
                      className="p-1.5 rounded-full hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={saveSection}
            className="space-y-3 border-t border-[#dfbfbe]/40 pt-4"
          >
            <p className="text-xs font-bold text-[#251818]">
              {editingSectionId ? 'Edit Bagian' : 'Tambah Bagian Baru'}
            </p>
            <div className="grid grid-cols-4 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Nomor</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={sectionForm.sectionNumber}
                  onChange={(e) =>
                    setSectionForm({ ...sectionForm, sectionNumber: Number(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
              <div className="col-span-3">
                <label className="text-[11px] font-semibold text-[#584141]">Judul Bagian</label>
                <input
                  required
                  value={sectionForm.title}
                  onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
                  placeholder="Contoh: Bagian 3: Percakapan"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex items-end gap-2.5">
              <div className="flex-1">
                <label className="text-[11px] font-semibold text-[#584141]">Deskripsi Singkat</label>
                <input
                  value={sectionForm.subtitle}
                  onChange={(e) => setSectionForm({ ...sectionForm, subtitle: e.target.value })}
                  placeholder="Fokus materi bagian ini..."
                  className={inputCls}
                />
              </div>
              <input
                type="color"
                value={sectionForm.accentColor}
                onChange={(e) => setSectionForm({ ...sectionForm, accentColor: e.target.value })}
                className="h-[42px] w-12 rounded-xl border border-[#dfbfbe]/80 bg-white p-1 cursor-pointer shrink-0"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              {editingSectionId && (
                <button
                  type="button"
                  disabled={savingSection}
                  onClick={() => {
                    const nextNum = sections.reduce((m, s) => Math.max(m, s.sectionNumber), 0) + 1
                    setEditingSectionId(null)
                    setSectionForm({
                      sectionNumber: nextNum,
                      title: '',
                      subtitle: '',
                      accentColor: '#7d061d',
                      isActive: true,
                      order: nextNum,
                    })
                  }}
                  className={btnSoft}
                >
                  Batal Edit
                </button>
              )}
              <button type="submit" disabled={savingSection} className={btnPrimary}>
                {savingSection
                  ? 'Menyimpan...'
                  : editingSectionId
                    ? 'Simpan Bagian'
                    : 'Tambah Bagian'}
              </button>
            </div>
          </form>
        </div>
      </AdminModal>

      {/* Modal: Tambah / Edit Unit (Progressive Disclosure — Stitch) */}
      <AdminModal
        open={unitModalOpen}
        title={editingUnitId ? 'Edit Unit' : isGameMode ? 'Tambah Arena Game Baru' : 'Tambah Unit Baru'}
        subtitle="Isi informasi dasar unit. Urutan dan panduan bisa diatur di bawah."
        maxWidthClass="max-w-lg"
        onClose={() => {
          setUnitModalOpen(false)
          setEditingUnitId(null)
        }}
      >
        <form onSubmit={saveUnit} className="space-y-4">
          {activeLanguage && (
            <div className="flex items-center justify-between rounded-xl bg-[#fff0ef] px-3 py-2 text-xs">
              <span className="font-semibold text-[#584141]">Bahasa target:</span>
              <AdminLanguageBadge language={activeLanguage} />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#251818]">Judul Unit</label>
            <input
              required
              value={unitForm.title}
              onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
              placeholder={
                isGameMode ? 'Contoh: Arena Tantangan Hiragana' : 'Contoh: Unit 5: Dakuten & Yoon'
              }
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Bagian Induk</label>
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
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Kategori</label>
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
                <option value="game">Arena Game</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#251818]">Deskripsi Singkat</label>
            <input
              value={unitForm.subtitle}
              onChange={(e) => setUnitForm({ ...unitForm, subtitle: e.target.value })}
              placeholder="Ringkasan singkat isi unit..."
              className={inputCls}
            />
          </div>

          <details className="rounded-2xl border border-[#dfbfbe]/50 bg-[#fff0ef]/40 p-3.5">
            <summary className="text-xs font-semibold text-[#7d061d] cursor-pointer select-none">
              Pengaturan Lanjutan (No. Unit, Urutan, Tag JP, Warna, Panduan)
            </summary>
            <div className="pt-3 space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-[#584141]">No. Unit</label>
                  <input
                    type="number"
                    min={1}
                    value={unitForm.unitNumber}
                    onChange={(e) => setUnitForm({ ...unitForm, unitNumber: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#584141]">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={unitForm.order}
                    onChange={(e) => setUnitForm({ ...unitForm, order: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#584141]">Warna</label>
                  <input
                    type="color"
                    value={unitForm.accentColor}
                    onChange={(e) => setUnitForm({ ...unitForm, accentColor: e.target.value })}
                    className="h-[42px] w-full rounded-xl border border-[#dfbfbe]/80 bg-white p-1 cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Tag Jepang</label>
                <input
                  value={unitForm.jpTag}
                  onChange={(e) => setUnitForm({ ...unitForm, jpTag: e.target.value })}
                  placeholder="第五単元 • LANJUTAN"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Buku Panduan Unit</label>
                <textarea
                  rows={2}
                  value={unitForm.guidebookText}
                  onChange={(e) => setUnitForm({ ...unitForm, guidebookText: e.target.value })}
                  placeholder="Ringkasan teori atau contoh kalimat..."
                  className={inputCls}
                />
              </div>
            </div>
          </details>

          <div className="flex items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#251818] cursor-pointer">
              <input
                type="checkbox"
                checked={unitForm.sequentialLock}
                onChange={(e) => setUnitForm({ ...unitForm, sequentialLock: e.target.checked })}
                className="rounded text-[#7d061d]"
              />
              Kunci Bertahap
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#251818] cursor-pointer">
              <input
                type="checkbox"
                checked={unitForm.isActive}
                onChange={(e) => setUnitForm({ ...unitForm, isActive: e.target.checked })}
                className="rounded text-[#7d061d]"
              />
              Aktif
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#dfbfbe]/40">
            <button
              type="button"
              onClick={() => {
                setUnitModalOpen(false)
                setEditingUnitId(null)
              }}
              className={btnSoft}
            >
              Batal
            </button>
            <button type="submit" disabled={savingUnit} className={btnPrimary}>
              {savingUnit
                ? 'Menyimpan...'
                : editingUnitId
                  ? 'Simpan Unit'
                  : 'Tambah Unit'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Modal: Tambah Materi / Stage Baru */}
      <AdminModal
        open={Boolean(itemModalUnitId)}
        title={isGameMode ? 'Tambah Stage / Game Baru' : 'Tambah Materi Baru ke Unit'}
        subtitle="Isi informasi dasar dulu. Setelah tersimpan, klik Atur untuk memilih multi-materi & melihat pratinjau langsung."
        maxWidthClass="max-w-2xl"
        onClose={() => setItemModalUnitId(null)}
      >
        <form onSubmit={saveItem} className="space-y-4">
          {curriculumLevels.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#fff8f8] p-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#7d061d]">
                  Level / Bagian (Wajib) *
                </label>
                <select
                  required
                  value={itemForm.levelId}
                  onChange={(e) => {
                    const nextLvId = e.target.value
                    const firstCu =
                      curriculumUnits.find((cu) => cu.levelId === nextLvId)?.id ?? ''
                    setItemForm({
                      ...itemForm,
                      levelId: nextLvId,
                      curriculumUnitId: firstCu,
                    })
                  }}
                  className={inputCls}
                >
                  <option value="">-- Pilih Level / Bagian --</option>
                  {curriculumLevels.map((lv) => (
                    <option key={lv.id} value={lv.id}>
                      {lv.code} — {lv.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#7d061d]">
                  Unit Kurikulum Tujuan (Wajib) *
                </label>
                <select
                  required
                  value={itemForm.curriculumUnitId}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, curriculumUnitId: e.target.value })
                  }
                  className={inputCls}
                >
                  <option value="">-- Pilih Unit Kurikulum --</option>
                  {curriculumUnits
                    .filter((cu) => !itemForm.levelId || cu.levelId === itemForm.levelId)
                    .map((cu) => (
                      <option key={cu.id} value={cu.id}>
                        {cu.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Judul</label>
              <input
                required
                value={itemForm.title}
                onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
                placeholder="Contoh: Flashcard Kosakata Dasar"
                className={inputCls}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#251818]">Jenis Aktivitas</label>
              <input
                list="section-key-presets"
                required
                value={itemForm.sectionKey}
                onChange={(e) => setItemForm({ ...itemForm, sectionKey: e.target.value })}
                placeholder="mis. gojuon, flashcards"
                className={inputCls}
              />
              <datalist id="section-key-presets">
                {SECTION_KEY_PRESETS.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#251818]">Subjudul Singkat</label>
            <input
              value={itemForm.subtitle}
              onChange={(e) => setItemForm({ ...itemForm, subtitle: e.target.value })}
              placeholder="Deskripsi singkat 1 baris..."
              className={inputCls}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#251818]">Jenis Konten Utama</label>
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
                  onClick={() => setItemForm({ ...itemForm, contentType: val })}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                    itemForm.contentType === val
                      ? 'bg-[#7d061d] text-white'
                      : 'bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {availableScripts.length > 1 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#251818]">
                  Aksara / Kategori Tulisan
                </label>
                {itemForm.scripts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setItemForm({ ...itemForm, scripts: [] })}
                    className="text-[11px] font-semibold text-[#7d061d] hover:underline cursor-pointer"
                  >
                    Semua Aksara
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableScripts.map((sc) => {
                  const selected = itemForm.scripts.includes(sc)
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() =>
                        setItemForm({ ...itemForm, scripts: toggleStr(itemForm.scripts, sc) })
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                        selected
                          ? 'bg-[#251818] text-white'
                          : 'bg-[#fff0ef] text-[#584141] border border-[#dfbfbe]/60 hover:bg-[#ffe9e8]'
                      }`}
                    >
                      {SCRIPT_META[sc].label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {itemForm.contentType === 'chars' && availableGroups.length > 0 && (
            <div className="rounded-2xl bg-[#fff0ef]/60 border border-[#dfbfbe]/40 p-3 space-y-2">
              <p className="text-xs font-semibold text-[#251818]">
                Grup Huruf (kosongkan = semua huruf)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {availableGroups.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setItemForm({ ...itemForm, groups: toggleStr(itemForm.groups, g) })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      itemForm.groups.includes(g)
                        ? 'bg-[#ffe9e8] border border-[#7d061d]/40 text-[#7d061d]'
                        : 'bg-white border border-[#dfbfbe]/60 text-[#584141]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          )}

          {itemForm.contentType === 'words' && (
            <div className="rounded-2xl bg-[#004441]/5 border border-[#004441]/20 p-3 space-y-2.5">
              <p className="text-xs font-semibold text-[#251818]">Kategori Kosakata</p>
              <div className="flex flex-wrap gap-1.5">
                {availableWordCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setItemForm({
                        ...itemForm,
                        wordCategories: toggleStr(itemForm.wordCategories, cat),
                      })
                    }
                    className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                      itemForm.wordCategories.includes(cat)
                        ? 'bg-[#004441] text-white'
                        : 'bg-white border border-[#dfbfbe]/60 text-[#584141]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <details className="pt-1">
                <summary className="text-xs font-semibold text-[#004441] cursor-pointer">
                  + Tambah kosakata baru langsung
                </summary>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                  <input
                    value={quickWord.word}
                    onChange={(e) => setQuickWord({ ...quickWord, word: e.target.value })}
                    placeholder={selectedLang === 'ja' ? 'Kata (Hiragana)' : 'Kata / Frasa'}
                    className={inputCls}
                  />
                  <input
                    value={quickWord.romaji}
                    onChange={(e) => setQuickWord({ ...quickWord, romaji: e.target.value })}
                    placeholder={selectedLang === 'ja' ? 'Romaji' : 'Fonetik / IPA (opsional)'}
                    className={inputCls}
                  />
                  <input
                    value={quickWord.meaningId}
                    onChange={(e) => setQuickWord({ ...quickWord, meaningId: e.target.value })}
                    placeholder="Arti"
                    className={inputCls}
                  />
                  <select
                    value={quickWord.category}
                    onChange={(e) => setQuickWord({ ...quickWord, category: e.target.value })}
                    className={inputCls}
                  >
                    {Array.from(new Set([...availableWordCategories, 'Umum']))
                      .sort((a, b) => a.localeCompare(b, 'id'))
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingQuickWord}
                    onClick={createQuickWord}
                    className="rounded-xl bg-[#004441] px-3 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {savingQuickWord ? '...' : 'Simpan'}
                  </button>
                </div>
              </details>
            </div>
          )}

          {itemForm.contentType === 'sentences' && (
            <div className="rounded-2xl bg-[#6d28d9]/5 border border-[#6d28d9]/20 p-3 space-y-2.5">
              <p className="text-xs font-semibold text-[#251818]">Level Kalimat</p>
              <div className="flex flex-wrap gap-1.5">
                {availableSentenceLevels.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      setItemForm({
                        ...itemForm,
                        sentenceLevels: toggleNum(itemForm.sentenceLevels, lvl),
                      })
                    }
                    className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                      itemForm.sentenceLevels.includes(lvl)
                        ? 'bg-[#6d28d9] text-white'
                        : 'bg-white border border-[#dfbfbe]/60 text-[#584141]'
                    }`}
                  >
                    Lv.{lvl}
                  </button>
                ))}
              </div>
              <details className="pt-1">
                <summary className="text-xs font-semibold text-[#6d28d9] cursor-pointer">
                  + Tambah kalimat baru langsung
                </summary>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                  <input
                    value={quickSentence.sentence}
                    onChange={(e) => setQuickSentence({ ...quickSentence, sentence: e.target.value })}
                    placeholder={selectedLang === 'ja' ? 'わたし は ...' : 'Kalimat contoh...'}
                    className={inputCls}
                  />
                  <input
                    value={quickSentence.romaji}
                    onChange={(e) => setQuickSentence({ ...quickSentence, romaji: e.target.value })}
                    placeholder={selectedLang === 'ja' ? 'Romaji' : 'Fonetik / IPA (opsional)'}
                    className={inputCls}
                  />
                  <input
                    value={quickSentence.meaningId}
                    onChange={(e) => setQuickSentence({ ...quickSentence, meaningId: e.target.value })}
                    placeholder="Arti"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    disabled={savingQuickSentence}
                    onClick={createQuickSentence}
                    className="rounded-xl bg-[#6d28d9] px-3 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {savingQuickSentence ? '...' : 'Simpan'}
                  </button>
                </div>
              </details>
            </div>
          )}

          <details className="rounded-2xl border border-[#dfbfbe]/50 bg-[#fff0ef]/40 p-3.5">
            <summary className="text-xs font-semibold text-[#7d061d] cursor-pointer select-none">
              Pengaturan Lanjutan (Step, Urutan, Level, Ikon, Tahapan)
            </summary>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3">
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">No. Step</label>
                <input
                  type="number"
                  min={1}
                  value={itemForm.stepNumber}
                  onChange={(e) => setItemForm({ ...itemForm, stepNumber: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Urutan</label>
                <input
                  type="number"
                  min={1}
                  value={itemForm.order}
                  onChange={(e) => setItemForm({ ...itemForm, order: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Min. Lv</label>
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
                <label className="text-[11px] font-semibold text-[#584141]">Tahapan</label>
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
              <div>
                <label className="text-[11px] font-semibold text-[#584141]">Ikon</label>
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
            <div className="pt-2.5">
              <label className="text-[11px] font-semibold text-[#584141]">
                Label Tahapan (dipisah koma)
              </label>
              <input
                value={itemForm.partLabels}
                onChange={(e) => setItemForm({ ...itemForm, partLabels: e.target.value })}
                className={inputCls}
              />
            </div>
          </details>

          <div className="flex items-center justify-between pt-3 border-t border-[#dfbfbe]/40">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#251818] cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isActive}
                onChange={(e) => setItemForm({ ...itemForm, isActive: e.target.checked })}
                className="rounded text-[#7d061d]"
              />
              Tampilkan di aplikasi
            </label>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setItemModalUnitId(null)} className={btnSoft}>
                Batal
              </button>
              <button type="submit" disabled={savingItem} className={btnPrimary}>
                {savingItem ? 'Menyimpan...' : 'Tambahkan'}
              </button>
            </div>
          </div>
        </form>
      </AdminModal>
      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        langCode={selectedLang}
        languageName={activeLanguage?.name ?? selectedLang.toUpperCase()}
        defaultScope="full_language"
        onNotify={onNotify}
      />
    </div>
  )
}
