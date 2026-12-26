'use client'

import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Gamepad2,
  Languages,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Unlink,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminMaterialItemsPanel from './AdminMaterialItemsPanel'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import type {
  CurriculumUnitRow,
  GameStageRow,
  LanguageLevelRow,
  LanguageRow,
  LearningUnitItemRow,
  LevelExamRow,
} from './types'

interface CurriculumUnitDetail extends CurriculumUnitRow {
  items: LearningUnitItemRow[]
  stages: GameStageRow[]
}

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export default function AdminCurriculumTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
}: {
  onNotify: (msg: string, isError?: boolean) => void
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
}) {
  const confirm = useAdminConfirm()

  const [loading, setLoading] = useState(true)
  const [levels, setLevels] = useState<LanguageLevelRow[]>([])
  const [selectedLevelId, setSelectedLevelId] = useState<string>('')
  const [units, setUnits] = useState<CurriculumUnitDetail[]>([])
  const [selectedUnitId, setSelectedUnitId] = useState<string>('')
  const [sectionView, setSectionView] = useState<'units' | 'exam'>('units')

  const [allItems, setAllItems] = useState<LearningUnitItemRow[]>([])
  const [allStages, setAllStages] = useState<GameStageRow[]>([])
  const [legacyUnits, setLegacyUnits] = useState<Array<{ id: string; unitNumber: number; title: string }>>([])
  const [attachItemId, setAttachItemId] = useState('')
  const [attachStageId, setAttachStageId] = useState('')

  const [activeMaterialPanel, setActiveMaterialPanel] = useState<{ id: string; title: string } | null>(null)
  const [moveUnitModalOpen, setMoveUnitModalOpen] = useState(false)
  const [moveUnitTargetLevelId, setMoveUnitTargetLevelId] = useState('')
  const [moveItemTarget, setMoveItemTarget] = useState<{
    id: string
    title: string
    levelId: string
    curriculumUnitId: string
  } | null>(null)
  const [newMaterialOpen, setNewMaterialOpen] = useState(false)
  const [savingNewMaterial, setSavingNewMaterial] = useState(false)
  const [newMaterialForm, setNewMaterialForm] = useState({
    levelId: '',
    curriculumUnitId: '',
    title: '',
    subtitle: '',
    sectionKey: 'material-lesson',
    contentType: 'words' as 'chars' | 'words' | 'sentences',
    xpReward: 20,
  })

  const [examLoading, setExamLoading] = useState(false)
  const [examSaving, setExamSaving] = useState(false)
  const [examStats, setExamStats] = useState({ totalAttempts: 0, passedCount: 0, averageScore: 0 })
  const [examWords, setExamWords] = useState<
    Array<{ id: string; word: string; romaji: string; meaningId: string }>
  >([])
  const [examSentences, setExamSentences] = useState<
    Array<{ id: string; sentence: string; romaji: string; meaningId: string; level: number }>
  >([])
  const [examWordSearch, setExamWordSearch] = useState('')
  const [examSentenceSearch, setExamSentenceSearch] = useState('')
  const [examForm, setExamForm] = useState<{
    requireExam: boolean
    title: string
    description: string
    questionCount: number
    minPassScore: number
    timeLimitMinutes: number
    maxAttemptsPerDay: number
    includeChars: boolean
    includeWords: boolean
    includeSentences: boolean
    includeListening: boolean
    selectedWordIds: string[]
    selectedSentenceIds: string[]
    rewardXp: number
    isActive: boolean
  }>({
    requireExam: true,
    title: '',
    description: '',
    questionCount: 20,
    minPassScore: 80,
    timeLimitMinutes: 15,
    maxAttemptsPerDay: 0,
    includeChars: true,
    includeWords: true,
    includeSentences: true,
    includeListening: false,
    selectedWordIds: [],
    selectedSentenceIds: [],
    rewardXp: 150,
    isActive: true,
  })

  const [levelModalOpen, setLevelModalOpen] = useState(false)
  const [editingLevelId, setEditingLevelId] = useState<string | null>(null)
  const [levelForm, setLevelForm] = useState({
    code: '',
    name: '',
    standardLabel: selectedLang === 'ja' ? 'JLPT' : 'CEFR',
    description: '',
    accentColor: '#9e2431',
    sequentialLock: true,
    requireExam: true,
    sortOrder: 1,
    isActive: true,
  })

  const [unitModalOpen, setUnitModalOpen] = useState(false)
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null)
  const [unitForm, setUnitForm] = useState({
    levelId: '',
    unitNumber: 1,
    title: '',
    description: '',
    guidebookText: '',
    accentColor: '#9e2431',
    sequentialLock: true,
    sortOrder: 1,
    isActive: true,
  })

  const loadLevelsAndPool = useCallback(async () => {
    setLoading(true)
    try {
      const [lvRes, unitRes, stageRes] = await Promise.all([
        fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/admin/units?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()),
        fetch(`/api/admin/stages?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()),
      ])

      if (lvRes.ok) {
        const list: LanguageLevelRow[] = lvRes.data ?? []
        setLevels(list)
        setSelectedLevelId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : (list[0]?.id ?? ''),
        )
      } else {
        onNotify(lvRes.message || 'Gagal memuat jenjang kurikulum.', true)
      }

      if (unitRes.ok) {
        const fetchedUnits: Array<{
          id: string
          unitNumber: number
          title: string
          items?: LearningUnitItemRow[]
        }> = unitRes.data ?? []
        setLegacyUnits(fetchedUnits.map((u) => ({ id: u.id, unitNumber: u.unitNumber, title: u.title })))
        setAllItems(fetchedUnits.flatMap((u) => u.items ?? []))
      }
      if (stageRes.ok) {
        setAllStages(stageRes.data ?? [])
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [onNotify, selectedLang])

  const loadUnitsAndExam = useCallback(async () => {
    if (!selectedLevelId) {
      setUnits([])
      setSelectedUnitId('')
      return
    }
    setExamLoading(true)
    try {
      const [cuRes, exRes] = await Promise.all([
        fetch(
          `/api/admin/curriculum-units?lang=${encodeURIComponent(selectedLang)}&levelId=${encodeURIComponent(selectedLevelId)}`,
        ).then((r) => r.json()),
        fetch(`/api/admin/level-exams?levelId=${encodeURIComponent(selectedLevelId)}`).then((r) =>
          r.json(),
        ),
      ])

      if (cuRes.ok) {
        const list: CurriculumUnitDetail[] = cuRes.data ?? []
        setUnits(list)
        setSelectedUnitId((prev) =>
          prev && list.some((u) => u.id === prev) ? prev : (list[0]?.id ?? ''),
        )
      }
      if (exRes.ok && exRes.data) {
        const ex = exRes.data as LevelExamRow
        setExamStats(exRes.stats ?? { totalAttempts: 0, passedCount: 0, averageScore: 0 })
        setExamWords(exRes.availableWords ?? [])
        setExamSentences(exRes.availableSentences ?? [])
        setExamForm({
          requireExam: exRes.requireExam !== false,
          title: ex.title,
          description: ex.description ?? '',
          questionCount: ex.questionCount,
          minPassScore: ex.minPassScore,
          timeLimitMinutes: Math.round((ex.timeLimitSeconds || 0) / 60),
          maxAttemptsPerDay: ex.maxAttemptsPerDay,
          includeChars: ex.includeChars,
          includeWords: ex.includeWords,
          includeSentences: ex.includeSentences,
          includeListening: ex.includeListening,
          selectedWordIds: ex.selectedWordIds ?? [],
          selectedSentenceIds: ex.selectedSentenceIds ?? [],
          rewardXp: ex.rewardXp,
          isActive: ex.isActive,
        })
      }
    } finally {
      setExamLoading(false)
    }
  }, [selectedLang, selectedLevelId])

  useEffect(() => {
    loadLevelsAndPool()
  }, [loadLevelsAndPool])

  useEffect(() => {
    loadUnitsAndExam()
  }, [loadUnitsAndExam])

  const selectedLevel = levels.find((l) => l.id === selectedLevelId) ?? null
  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? null

  const shortLevelLabel = (lv: LanguageLevelRow) => {
    const parts = lv.name.split(/\s*[-—]\s*/)
    const suffix = parts.length > 1 ? parts[parts.length - 1].trim() : ''
    if (!suffix || suffix.toLowerCase() === lv.code.toLowerCase()) return lv.code
    return `${lv.code} ${suffix}`
  }

  const createPreset = async (preset: 'jlpt' | 'cefr') => {
    const res = await fetch('/api/admin/language-levels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang: selectedLang, preset }),
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify(`Paket jenjang ${preset.toUpperCase()} berhasil dibuat.`)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal membuat paket jenjang.', true)
    }
  }

  const openNewLevel = () => {
    const nextOrder = levels.reduce((m, l) => Math.max(m, l.sortOrder), 0) + 1
    setEditingLevelId(null)
    setLevelForm({
      code: '',
      name: '',
      standardLabel: selectedLang === 'ja' ? 'JLPT' : 'CEFR',
      description: '',
      accentColor: '#9e2431',
      sequentialLock: levels.length > 0,
      requireExam: true,
      sortOrder: nextOrder,
      isActive: true,
    })
    setLevelModalOpen(true)
  }

  const openEditLevel = (lv: LanguageLevelRow) => {
    setEditingLevelId(lv.id)
    setLevelForm({
      code: lv.code,
      name: lv.name,
      standardLabel: lv.standardLabel ?? '',
      description: lv.description ?? '',
      accentColor: lv.accentColor,
      sequentialLock: lv.sequentialLock,
      requireExam: lv.requireExam,
      sortOrder: lv.sortOrder,
      isActive: lv.isActive,
    })
    setLevelModalOpen(true)
  }

  const saveLevel = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/language-levels', {
      method: editingLevelId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        editingLevelId
          ? { id: editingLevelId, ...levelForm }
          : { lang: selectedLang, ...levelForm },
      ),
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify(editingLevelId ? 'Jenjang diperbarui.' : 'Jenjang baru ditambahkan.')
      setLevelModalOpen(false)
      if (!editingLevelId && json.data?.id) setSelectedLevelId(json.data.id)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal menyimpan jenjang.', true)
    }
  }

  const moveLevel = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= levels.length) return
    const a = levels[idx]
    const b = levels[target]
    await Promise.all([
      fetch('/api/admin/language-levels', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: a.id, sortOrder: b.sortOrder === a.sortOrder ? target + 1 : b.sortOrder }),
      }),
      fetch('/api/admin/language-levels', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, sortOrder: a.sortOrder === b.sortOrder ? idx + 1 : a.sortOrder }),
      }),
    ])
    onNotify('Urutan jenjang diperbarui.')
    loadLevelsAndPool()
  }

  const toggleLevelActive = async (lv: LanguageLevelRow) => {
    const res = await fetch('/api/admin/language-levels', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lv.id, isActive: !lv.isActive }),
    })
    if (res.ok) {
      onNotify(`Jenjang ${lv.code} ${!lv.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`)
      loadLevelsAndPool()
    }
  }

  const deleteLevel = async (lv: LanguageLevelRow) => {
    const ok = await confirm({
      title: `Hapus Jenjang ${lv.code}`,
      message: `Hapus jenjang "${lv.name}" beserta unit dan konfigurasi ujian di dalamnya? (Materi belajar tetap aman di bank materi.)`,
      confirmLabel: 'Ya, Hapus Jenjang',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/language-levels?id=${encodeURIComponent(lv.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify(`Jenjang ${lv.code} dihapus.`)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal menghapus jenjang.', true)
    }
  }

  const saveExam = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedLevelId) return
    setExamSaving(true)
    try {
      const res = await fetch('/api/admin/level-exams', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          levelId: selectedLevelId,
          requireExam: examForm.requireExam,
          title: examForm.title,
          description: examForm.description,
          questionCount: examForm.questionCount,
          minPassScore: examForm.minPassScore,
          timeLimitSeconds: Math.max(0, examForm.timeLimitMinutes) * 60,
          maxAttemptsPerDay: examForm.maxAttemptsPerDay,
          includeChars: examForm.includeChars,
          includeWords: examForm.includeWords,
          includeSentences: examForm.includeSentences,
          includeListening: examForm.includeListening,
          selectedWordIds: examForm.selectedWordIds,
          selectedSentenceIds: examForm.selectedSentenceIds,
          rewardXp: examForm.rewardXp,
          isActive: examForm.isActive,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify('Aturan ujian kelulusan jenjang berhasil disimpan.')
        loadLevelsAndPool()
        loadUnitsAndExam()
      } else {
        onNotify(json.message || 'Gagal menyimpan pengaturan ujian.', true)
      }
    } finally {
      setExamSaving(false)
    }
  }

  const openNewUnit = () => {
    const nextNum = units.reduce((m, u) => Math.max(m, u.unitNumber), 0) + 1
    const nextOrder = units.reduce((m, u) => Math.max(m, u.sortOrder), 0) + 1
    setEditingUnitId(null)
    setUnitForm({
      levelId: selectedLevelId || levels[0]?.id || '',
      unitNumber: nextNum,
      title: `Unit ${nextNum}: `,
      description: '',
      guidebookText: '',
      accentColor: selectedLevel?.accentColor ?? '#9e2431',
      sequentialLock: true,
      sortOrder: nextOrder,
      isActive: true,
    })
    setUnitModalOpen(true)
  }

  const openEditUnit = (u: CurriculumUnitDetail) => {
    setEditingUnitId(u.id)
    setUnitForm({
      levelId: u.levelId,
      unitNumber: u.unitNumber,
      title: u.title,
      description: u.description ?? '',
      guidebookText: u.guidebookText ?? '',
      accentColor: u.accentColor,
      sequentialLock: u.sequentialLock,
      sortOrder: u.sortOrder,
      isActive: u.isActive,
    })
    setUnitModalOpen(true)
  }

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!unitForm.levelId) {
      onNotify('Wajib pilih Level / Bagian terlebih dahulu.', true)
      return
    }
    const res = await fetch('/api/admin/curriculum-units', {
      method: editingUnitId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        editingUnitId
          ? { id: editingUnitId, ...unitForm, action: 'moveUnit' }
          : { ...unitForm },
      ),
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      const movedLevel = editingUnitId && unitForm.levelId !== selectedLevelId
      onNotify(
        movedLevel
          ? 'Unit berhasil dipindahkan ke level lain.'
          : editingUnitId
            ? 'Unit diperbarui.'
            : 'Unit baru ditambahkan.',
      )
      setUnitModalOpen(false)
      if (unitForm.levelId && unitForm.levelId !== selectedLevelId) {
        setSelectedLevelId(unitForm.levelId)
      }
      if (!editingUnitId && json.data?.id) setSelectedUnitId(json.data.id)
      loadLevelsAndPool()
      loadUnitsAndExam()
    } else {
      onNotify(json.message || 'Gagal menyimpan unit.', true)
    }
  }

  const openMoveUnit = (u: CurriculumUnitDetail) => {
    const otherLevel = levels.find((l) => l.id !== u.levelId)
    setMoveUnitTargetLevelId(otherLevel?.id ?? u.levelId)
    setMoveUnitModalOpen(true)
  }

  const confirmMoveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUnit || !moveUnitTargetLevelId) return
    if (moveUnitTargetLevelId === selectedUnit.levelId) {
      setMoveUnitModalOpen(false)
      return
    }
    const res = await fetch('/api/admin/curriculum-units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: selectedUnit.id,
        action: 'moveUnit',
        levelId: moveUnitTargetLevelId,
      }),
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      const dest = levels.find((l) => l.id === moveUnitTargetLevelId)
      onNotify(`Unit dipindahkan ke ${dest ? shortLevelLabel(dest) : 'level tujuan'}.`)
      setMoveUnitModalOpen(false)
      setSelectedLevelId(moveUnitTargetLevelId)
      setSelectedUnitId(selectedUnit.id)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal memindahkan unit.', true)
    }
  }

  const openNewMaterialModal = () => {
    if (!selectedLevelId || !selectedUnitId) {
      onNotify('Pilih Level dan Unit terlebih dahulu sebelum menambah materi.', true)
      return
    }
    setNewMaterialForm({
      levelId: selectedLevelId,
      curriculumUnitId: selectedUnitId,
      title: '',
      subtitle: '',
      sectionKey: 'material-lesson',
      contentType: 'words',
      xpReward: 20,
    })
    setNewMaterialOpen(true)
  }

  const saveNewMaterial = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMaterialForm.levelId || !newMaterialForm.curriculumUnitId) {
      onNotify('Wajib pilih Level / Bagian dan Unit tujuan.', true)
      return
    }
    const destCu = levels
      .flatMap((l) => l.units ?? [])
      .find((u) => u.id === newMaterialForm.curriculumUnitId)
    const fallbackUnitId = destCu?.legacyUnitId || selectedUnit?.legacyUnitId || legacyUnits[0]?.id || ''
    if (!fallbackUnitId) {
      onNotify('Buat minimal 1 unit di menu Materi Belajar untuk bahasa ini terlebih dahulu.', true)
      return
    }
    setSavingNewMaterial(true)
    try {
      const nextStep = allItems.reduce((m, i) => Math.max(m, i.stepNumber), 0) + 1
      const res = await fetch('/api/admin/unit-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unitId: fallbackUnitId,
          levelId: newMaterialForm.levelId,
          curriculumUnitId: newMaterialForm.curriculumUnitId,
          sectionKey: newMaterialForm.sectionKey || 'material-lesson',
          stepNumber: nextStep,
          title: newMaterialForm.title.trim(),
          subtitle: newMaterialForm.subtitle.trim(),
          contentType: newMaterialForm.contentType,
          contentTypes: [newMaterialForm.contentType],
          xpReward: newMaterialForm.xpReward,
          totalParts: 1,
          partLabels: ['Pembahasan'],
          isActive: true,
          order: (selectedUnit?.items.length ?? 0) + 1,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify('Materi utama ditambahkan. Sekarang Anda bisa mengisi banyak pembahasan.')
        setNewMaterialOpen(false)
        await loadLevelsAndPool()
        await loadUnitsAndExam()
        if (json.data?.id) {
          setActiveMaterialPanel({ id: json.data.id, title: json.data.title })
        }
      } else {
        onNotify(json.message || 'Gagal menambah materi utama.', true)
      }
    } finally {
      setSavingNewMaterial(false)
    }
  }

  const confirmMoveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!moveItemTarget || !moveItemTarget.levelId || !moveItemTarget.curriculumUnitId) {
      onNotify('Wajib pilih Level dan Unit tujuan.', true)
      return
    }
    const res = await fetch('/api/admin/unit-items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: moveItemTarget.id,
        levelId: moveItemTarget.levelId,
        curriculumUnitId: moveItemTarget.curriculumUnitId,
      }),
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      const destCu = levels
        .flatMap((l) => l.units ?? [])
        .find((u) => u.id === moveItemTarget.curriculumUnitId)
      onNotify(`Materi dipindahkan ke ${destCu?.title ?? 'unit tujuan'}.`)
      setMoveItemTarget(null)
      loadLevelsAndPool()
      loadUnitsAndExam()
    } else {
      onNotify(json.message || 'Gagal memindahkan materi.', true)
    }
  }

  const moveUnit = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= units.length) return
    const a = units[idx]
    const b = units[target]
    await Promise.all([
      fetch('/api/admin/curriculum-units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: a.id, sortOrder: b.sortOrder === a.sortOrder ? target + 1 : b.sortOrder }),
      }),
      fetch('/api/admin/curriculum-units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, sortOrder: a.sortOrder === b.sortOrder ? idx + 1 : a.sortOrder }),
      }),
    ])
    onNotify('Urutan unit diperbarui.')
    loadUnitsAndExam()
  }

  const toggleUnitActive = async (u: CurriculumUnitDetail) => {
    const res = await fetch('/api/admin/curriculum-units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    })
    if (res.ok) {
      onNotify(`Unit ${!u.isActive ? 'diaktifkan' : 'disembunyikan'}.`)
      loadUnitsAndExam()
    }
  }

  const deleteUnit = async (u: CurriculumUnitDetail) => {
    const ok = await confirm({
      title: 'Hapus Unit',
      message: `Hapus "${u.title}"? Materi & stage di dalamnya tidak terhapus, hanya dilepas dari unit ini.`,
      confirmLabel: 'Ya, Hapus Unit',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/curriculum-units?id=${encodeURIComponent(u.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify('Unit dihapus.')
      loadLevelsAndPool()
      loadUnitsAndExam()
    } else {
      onNotify(json.message || 'Gagal menghapus unit.', true)
    }
  }

  const attachItem = async () => {
    if (!selectedUnitId || !attachItemId) return
    const res = await fetch('/api/admin/curriculum-units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedUnitId, action: 'attachItem', itemId: attachItemId }),
    })
    if (res.ok) {
      onNotify('Materi dipasangkan ke unit.')
      setAttachItemId('')
      loadLevelsAndPool()
      loadUnitsAndExam()
    } else onNotify('Gagal memasangkan materi.', true)
  }

  const detachItem = async (itemId: string) => {
    if (!selectedUnitId) return
    const res = await fetch('/api/admin/curriculum-units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedUnitId, action: 'detachItem', itemId }),
    })
    if (res.ok) {
      onNotify('Materi dilepas dari unit.')
      loadLevelsAndPool()
      loadUnitsAndExam()
    }
  }

  const attachStage = async () => {
    if (!selectedUnitId || !attachStageId) return
    const res = await fetch('/api/admin/curriculum-units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedUnitId, action: 'attachStage', stageId: Number(attachStageId) }),
    })
    if (res.ok) {
      onNotify('Stage game dipasangkan ke unit.')
      setAttachStageId('')
      loadLevelsAndPool()
      loadUnitsAndExam()
    } else onNotify('Gagal memasangkan stage.', true)
  }

  const detachStage = async (stageId: number) => {
    if (!selectedUnitId) return
    const res = await fetch('/api/admin/curriculum-units', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedUnitId, action: 'detachStage', stageId }),
    })
    if (res.ok) {
      onNotify('Stage game dilepas dari unit.')
      loadLevelsAndPool()
      loadUnitsAndExam()
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <JapanLoading message="Memuat kurikulum berjenjang..." />
      </div>
    )
  }

  const attachedItemIds = new Set(selectedUnit?.items.map((i) => i.id) ?? [])
  const attachedStageIds = new Set(selectedUnit?.stages.map((s) => s.id) ?? [])
  const unitTitleById = new Map<string, string>(
    levels.flatMap((l) => (l.units ?? []).map((u) => [u.id, `${l.code} • ${u.title}`] as const)),
  )
  const availableBankCount = examWords.length + examSentences.length
  const showLowBankWarning =
    examForm.requireExam &&
    availableBankCount > 0 &&
    availableBankCount < examForm.questionCount &&
    !examForm.includeChars

  return (
    <div className="space-y-5">
      {/* Header Bar: Bahasa + Tambah Level */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">Kurikulum Berjenjang</h2>
          <p className="text-xs text-[#584141]">
            Atur jenjang, unit, materi belajar, dan syarat kelulusan per bahasa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {languages.length > 0 && onSelectLang && (
            <div className="relative inline-flex items-center rounded-full bg-white shadow-sm px-3.5 py-2">
              <Languages className="w-3.5 h-3.5 text-[#7d061d] shrink-0 mr-2 pointer-events-none" />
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
          <button type="button" onClick={openNewLevel} className={btnPrimary}>
            <Plus className="w-3.5 h-3.5" />
            Tambah Level
          </button>
        </div>
      </div>

      {/* Level Pills + Toggle Unit & Materi / Ujian Kelulusan */}
      {levels.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <p className="text-sm font-bold text-[#251818]">
            Bahasa ini belum memiliki jenjang level.
          </p>
          <p className="text-xs text-[#584141]">
            Mulai cepat dengan paket standar atau tambah level manual.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button type="button" onClick={() => createPreset('jlpt')} className={btnSoft}>
              <Sparkles className="w-3.5 h-3.5 text-[#7d061d]" />
              Buat Paket JLPT (N5–N1)
            </button>
            <button type="button" onClick={() => createPreset('cefr')} className={btnSoft}>
              <Sparkles className="w-3.5 h-3.5 text-[#004441]" />
              Buat Paket CEFR (A1–C2)
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {levels.map((lv) => {
                const selected = lv.id === selectedLevelId
                const unitCnt = lv._count?.units ?? 0
                return (
                  <button
                    key={lv.id}
                    type="button"
                    onClick={() => setSelectedLevelId(lv.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                      selected
                        ? 'bg-[#7d061d] text-white shadow-sm'
                        : 'bg-white text-[#584141] hover:bg-[#fff0ef] shadow-sm'
                    } ${!lv.isActive ? 'opacity-60' : ''}`}
                  >
                    <span>{shortLevelLabel(lv)}</span>
                    {unitCnt > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#fff0ef] text-[#7d061d]'
                        }`}
                      >
                        {unitCnt} Unit
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setSectionView('units')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  sectionView === 'units'
                    ? 'bg-[#fff0ef] text-[#7d061d]'
                    : 'text-[#584141] hover:text-[#251818]'
                }`}
              >
                Unit &amp; Materi
              </button>
              <button
                type="button"
                onClick={() => setSectionView('exam')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  sectionView === 'exam'
                    ? 'bg-[#fff0ef] text-[#7d061d]'
                    : 'text-[#584141] hover:text-[#251818]'
                }`}
              >
                Ujian Kelulusan
              </button>
            </div>
          </div>

          {/* Summary Strip Level Terpilih (Minimalist Stitch) */}
          {selectedLevel && (
            <div className="rounded-2xl bg-white shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="text-sm font-bold text-[#251818]">
                  {selectedLevel.name}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    selectedLevel.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {selectedLevel.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
                <span className="text-[#584141] tabular-nums">
                  {selectedLevel._count?.units ?? 0} Unit • {selectedLevel._count?.unitItems ?? 0} Materi • {selectedLevel._count?.stages ?? 0} Stage •{' '}
                  {selectedLevel.requireExam
                    ? `KKM ${selectedLevel.exam?.minPassScore ?? 80}%`
                    : 'Tanpa Ujian'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => openEditLevel(selectedLevel)}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#584141] hover:bg-white transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Ubah Info Level
              </button>
            </div>
          )}

          {selectedLevel && sectionView === 'units' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Kiri (5 cols): Daftar Unit (Clean Borderless Card + Dividers) */}
              <section className="lg:col-span-5 rounded-3xl bg-white p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#251818]">
                    Daftar Unit <span className="text-[#584141] font-medium">({units.length})</span>
                  </h3>
                  <button type="button" onClick={openNewUnit} className={btnSoft}>
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Unit
                  </button>
                </div>

                {units.length === 0 ? (
                  <div className="rounded-2xl bg-[#fff8f8] p-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#251818]">
                      Belum ada unit di {selectedLevel.code}.
                    </p>
                    <button type="button" onClick={openNewUnit} className={btnSoft}>
                      <Plus className="w-3.5 h-3.5" />
                      Buat Unit Pertama
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#f3e5e7]">
                    {units.map((u) => {
                      const isSelected = u.id === selectedUnitId
                      const itemCnt = u._count?.items ?? u.items.length
                      const stageCnt = u._count?.stages ?? u.stages.length
                      const isEmpty = itemCnt === 0 && stageCnt === 0

                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setSelectedUnitId(u.id)}
                          className={`w-full text-left px-3.5 py-3 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer ${
                            isSelected ? 'bg-[#fff0ef]' : 'hover:bg-[#faf5f6]'
                          } ${!u.isActive ? 'opacity-60' : ''}`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold truncate ${
                                isSelected ? 'text-[#7d061d]' : 'text-[#251818]'
                              }`}
                            >
                              {u.title}
                            </p>
                            <p className="text-[11px] text-[#584141] tabular-nums mt-0.5">
                              {isEmpty
                                ? 'Kosong — perlu diisi'
                                : `${itemCnt} Materi • ${stageCnt} Stage Game`}
                            </p>
                          </div>
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-[#7d061d]' : 'text-[#a38b8e]'
                            }`}
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Kanan (7 cols): Detail Unit Terpilih (Borderless) */}
              <section className="lg:col-span-7 rounded-3xl bg-white p-6 shadow-sm space-y-6">
                {!selectedUnit ? (
                  <div className="py-12 text-center text-xs text-[#584141]">
                    Pilih atau buat Unit di sebelah kiri untuk mengelola Materi Belajar dan Stage Game.
                  </div>
                ) : (
                  <>
                    {/* Header Unit */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7d061d]">
                          UNIT {selectedUnit.unitNumber} • {selectedLevel.name}
                        </p>
                        <h3 className="text-lg font-bold text-[#251818]">
                          {selectedUnit.title.replace(/^Unit\s*\d+\s*:\s*/i, '')}
                        </h3>
                        {selectedUnit.description && (
                          <p className="text-xs text-[#584141]">{selectedUnit.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {levels.length > 1 && (
                          <button
                            type="button"
                            onClick={() => openMoveUnit(selectedUnit)}
                            className={btnSoft}
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            Pindahkan Unit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditUnit(selectedUnit)}
                          className={btnSoft}
                        >
                          <Pencil className="w-3 h-3" />
                          Edit Unit
                        </button>
                      </div>
                    </div>

                    {/* Materi Belajar */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-bold text-[#251818]">
                          <BookOpen className="w-4 h-4 text-[#7d061d]" />
                          Materi Utama
                          <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-xs font-semibold text-[#584141] tabular-nums">
                            {selectedUnit.items.length}
                          </span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={openNewMaterialModal}
                            className={btnPrimary}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Materi Baru
                          </button>
                          <select
                            value={attachItemId}
                            onChange={(e) => setAttachItemId(e.target.value)}
                            className="rounded-full bg-[#faf3f4] px-3.5 py-1.5 text-xs text-[#251818] max-w-[210px] outline-none"
                          >
                            <option value="">+ Pasang materi ada...</option>
                            {allItems
                              .filter((i) => !attachedItemIds.has(i.id))
                              .map((i) => {
                                const currentUnitLabel = i.curriculumUnitId
                                  ? unitTitleById.get(i.curriculumUnitId)
                                  : undefined
                                return (
                                  <option key={i.id} value={i.id}>
                                    #{i.stepNumber} {i.title}
                                    {currentUnitLabel ? ` (di ${currentUnitLabel})` : ''}
                                  </option>
                                )
                              })}
                          </select>
                          {attachItemId && (
                            <button
                              type="button"
                              onClick={attachItem}
                              className={btnSoft}
                            >
                              Pasangkan
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedUnit.items.length === 0 ? (
                        <div className="rounded-2xl bg-[#fff8f8] px-4 py-5 text-center space-y-2">
                          <p className="text-xs text-[#584141]">
                            Belum ada materi utama di unit ini. Tambahkan materi baru atau pasangkan yang sudah ada.
                          </p>
                          <button type="button" onClick={openNewMaterialModal} className={btnSoft}>
                            <Plus className="w-3.5 h-3.5" />
                            Tambah Materi Utama Pertama
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-[#f3e5e7]">
                          {selectedUnit.items.map((item) => {
                            const miCount = item._count?.materialItems ?? 0
                            return (
                              <div
                                key={item.id}
                                className="py-3 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-xs font-bold text-[#251818] truncate">
                                      #{item.stepNumber} {item.title}
                                    </p>
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                        miCount > 0
                                          ? 'bg-[#004441]/10 text-[#004441]'
                                          : 'bg-amber-50 text-amber-800'
                                      }`}
                                    >
                                      {miCount > 0 ? `${miCount} Pembahasan` : '0 Pembahasan'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#584141] truncate mt-0.5">
                                    {item.subtitle || item.sectionKey}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveMaterialPanel({ id: item.id, title: item.title })
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-[#fff0ef] px-3 py-1 text-xs font-semibold text-[#7d061d] hover:bg-[#ffe4e2] transition cursor-pointer"
                                  >
                                    <ListChecks className="w-3 h-3" />
                                    Pembahasan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMoveItemTarget({
                                        id: item.id,
                                        title: item.title,
                                        levelId: selectedUnit.levelId,
                                        curriculumUnitId: selectedUnit.id,
                                      })
                                    }
                                    title="Pindahkan ke Unit / Level lain"
                                    className="inline-flex items-center gap-1 rounded-full bg-[#faf3f4] px-2.5 py-1 text-xs font-semibold text-[#584141] hover:bg-[#fff0ef] transition cursor-pointer"
                                  >
                                    <ArrowRightLeft className="w-3 h-3" />
                                    Pindah
                                  </button>
                                  <Link
                                    href={`/admin/items/${encodeURIComponent(item.id)}`}
                                    className="rounded-full bg-[#faf3f4] px-3 py-1 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] transition"
                                  >
                                    Atur
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => detachItem(item.id)}
                                    title="Lepas dari unit ini"
                                    className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                  >
                                    <Unlink className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {/* Stage Arena Game */}
                    <div className="space-y-3 pt-2 border-t border-[#f3e5e7]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-bold text-[#251818]">
                          <Gamepad2 className="w-4 h-4 text-[#004441]" />
                          Stage Arena Game
                          <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-xs font-semibold text-[#584141] tabular-nums">
                            {selectedUnit.stages.length}
                          </span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={attachStageId}
                            onChange={(e) => setAttachStageId(e.target.value)}
                            className="rounded-full bg-[#faf3f4] px-3.5 py-1.5 text-xs text-[#251818] max-w-[230px] outline-none"
                          >
                            <option value="">+ Pilih stage...</option>
                            {allStages
                              .filter((s) => !attachedStageIds.has(s.id))
                              .map((s) => {
                                const currentUnitLabel = s.curriculumUnitId
                                  ? unitTitleById.get(s.curriculumUnitId)
                                  : undefined
                                return (
                                  <option key={s.id} value={String(s.id)}>
                                    Stage #{s.id}: {s.title}
                                    {currentUnitLabel ? ` (di ${currentUnitLabel})` : ''}
                                  </option>
                                )
                              })}
                          </select>
                          <button
                            type="button"
                            disabled={!attachStageId}
                            onClick={attachStage}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#004441] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer"
                          >
                            Pasangkan
                          </button>
                        </div>
                      </div>

                      {selectedUnit.stages.length === 0 ? (
                        <div className="rounded-2xl bg-[#fff8f8] px-4 py-3 text-center text-xs text-[#584141]">
                          Belum ada stage arena game di unit ini.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#f3e5e7]">
                          {selectedUnit.stages.map((st) => (
                            <div
                              key={st.id}
                              className="py-3 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#251818] truncate">
                                  Stage #{st.id}: {st.title}
                                </p>
                                <p className="text-[11px] text-[#584141] truncate mt-0.5">
                                  {st.type} • {st.questionCount} soal • Grup: {st.groups.join(', ') || 'Semua'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => detachStage(st.id)}
                                title="Lepas stage dari unit ini"
                                className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer shrink-0"
                              >
                                <Unlink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {/* Tab Ujian Kelulusan Jenjang (Clean Borderless Card) */}
          {selectedLevel && sectionView === 'exam' && (
            <section className="rounded-3xl bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#251818] flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#7d061d]" />
                    Ujian Kelulusan Jenjang {selectedLevel.code}
                  </h3>
                  <p className="text-xs text-[#584141]">
                    Pelajar wajib mencapai nilai minimum (KKM) pada ujian ini sebelum jenjang berikutnya terbuka.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className="rounded-full bg-[#faf3f4] px-3 py-1 font-semibold text-[#251818]">
                    {examStats.totalAttempts} percobaan
                  </span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-900">
                    {examStats.passedCount} lulus
                  </span>
                  <span className="rounded-full bg-[#004441]/10 px-3 py-1 font-semibold text-[#004441]">
                    Rata-rata {examStats.averageScore}%
                  </span>
                </div>
              </div>

              {examLoading ? (
                <JapanLoading message="Memuat pengaturan ujian..." />
              ) : (
                <form onSubmit={saveExam} className="space-y-4">
                  {showLowBankWarning && (
                    <div className="rounded-2xl bg-amber-50 px-4 py-3 flex items-center gap-2 text-xs text-amber-900">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Stok kosakata &amp; kalimat ({availableBankCount}) saat ini lebih sedikit dari jumlah soal ujian ({examForm.questionCount}).
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fff5f5] px-4 py-3">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#251818] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={examForm.requireExam}
                        onChange={(e) => setExamForm({ ...examForm, requireExam: e.target.checked })}
                      />
                      <span>Wajib lulus ujian ini untuk membuka jenjang berikutnya</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#584141] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={examForm.isActive}
                        onChange={(e) => setExamForm({ ...examForm, isActive: e.target.checked })}
                      />
                      <span>Ujian aktif di aplikasi</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">Judul Ujian</label>
                      <input
                        required
                        value={examForm.title}
                        onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">
                        Nilai Minimum Lulus (KKM %)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={examForm.minPassScore}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            minPassScore: Math.max(1, Math.min(100, Number(e.target.value) || 80)),
                          })
                        }
                        className={`${inputCls} tabular-nums font-bold`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">Jumlah Soal</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={examForm.questionCount}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            questionCount: Math.max(1, Math.min(100, Number(e.target.value) || 20)),
                          })
                        }
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                    <div className="md:col-span-2 space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">Deskripsi Singkat</label>
                      <input
                        value={examForm.description}
                        onChange={(e) => setExamForm({ ...examForm, description: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">
                        Batas Waktu (Menit, 0 = bebas)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={examForm.timeLimitMinutes}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            timeLimitMinutes: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#251818]">
                        Hadiah XP Lulus Pertama
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={2000}
                        value={examForm.rewardXp}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            rewardXp: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#251818]">
                      <span>Jenis Soal:</span>
                      {(
                        [
                          ['includeChars', 'Huruf'],
                          ['includeWords', 'Kosakata'],
                          ['includeSentences', 'Susun Kalimat'],
                          ['includeListening', 'Mendengar'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={examForm[key]}
                            onChange={(e) => setExamForm({ ...examForm, [key]: e.target.checked })}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>

                    <button type="submit" disabled={examSaving} className={btnPrimary}>
                      <Save className="w-4 h-4" />
                      {examSaving ? 'Menyimpan...' : 'Simpan Pengaturan Ujian'}
                    </button>
                  </div>

                  <details className="rounded-2xl bg-[#faf3f4] p-4">
                    <summary className="text-xs font-semibold text-[#7d061d] cursor-pointer select-none">
                      Pengaturan Lanjutan (Batas Percobaan/Hari &amp; Pilih Soal Spesifik)
                    </summary>
                    <div className="pt-3 space-y-3">
                      <div className="max-w-xs space-y-1">
                        <label className="text-xs font-semibold text-[#251818]">
                          Maksimal Percobaan per Hari (0 = bebas mengulang)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={examForm.maxAttemptsPerDay}
                          onChange={(e) =>
                            setExamForm({
                              ...examForm,
                              maxAttemptsPerDay: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded-xl bg-white px-3.5 py-2 text-sm text-[#251818] outline-none tabular-nums"
                        />
                      </div>
                      <p className="text-[11px] text-[#584141]">
                        Kosongkan pilihan di bawah agar soal diambil otomatis dari bank materi level/bahasa ini ({examWords.length} kata, {examSentences.length} kalimat tersedia).
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div className="rounded-2xl bg-white p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#251818]">
                              Kosakata Pilihan (
                              {examForm.selectedWordIds.length === 0
                                ? 'Otomatis'
                                : `${examForm.selectedWordIds.length} dipilih`}
                              )
                            </span>
                            {examForm.selectedWordIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExamForm({ ...examForm, selectedWordIds: [] })}
                                className="text-[11px] font-bold text-[#7d061d] hover:underline cursor-pointer"
                              >
                                Reset Otomatis
                              </button>
                            )}
                          </div>
                          <input
                            type="search"
                            value={examWordSearch}
                            onChange={(e) => setExamWordSearch(e.target.value)}
                            placeholder="Cari kata atau arti..."
                            className="w-full rounded-xl bg-[#faf3f4] px-3 py-1.5 text-xs outline-none"
                          />
                          <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                            {examWords
                              .filter((w) => {
                                const q = examWordSearch.trim().toLowerCase()
                                if (!q) return true
                                return (
                                  w.word.toLowerCase().includes(q) ||
                                  w.romaji.toLowerCase().includes(q) ||
                                  w.meaningId.toLowerCase().includes(q)
                                )
                              })
                              .map((w) => {
                                const checked = examForm.selectedWordIds.includes(w.id)
                                return (
                                  <label
                                    key={w.id}
                                    className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs cursor-pointer ${
                                      checked
                                        ? 'bg-[#fff0ef] text-[#251818] font-semibold'
                                        : 'hover:bg-[#faf5f6] text-[#584141]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setExamForm((prev) => ({
                                          ...prev,
                                          selectedWordIds: checked
                                            ? prev.selectedWordIds.filter((id) => id !== w.id)
                                            : [...prev.selectedWordIds, w.id],
                                        }))
                                      }
                                    />
                                    <span className="font-jp-serif font-bold">{w.word}</span>
                                    <span className="truncate text-[11px]">
                                      ({w.romaji}) — {w.meaningId}
                                    </span>
                                  </label>
                                )
                              })}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-white p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#251818]">
                              Kalimat Pilihan (
                              {examForm.selectedSentenceIds.length === 0
                                ? 'Otomatis'
                                : `${examForm.selectedSentenceIds.length} dipilih`}
                              )
                            </span>
                            {examForm.selectedSentenceIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExamForm({ ...examForm, selectedSentenceIds: [] })}
                                className="text-[11px] font-bold text-[#7d061d] hover:underline cursor-pointer"
                              >
                                Reset Otomatis
                              </button>
                            )}
                          </div>
                          <input
                            type="search"
                            value={examSentenceSearch}
                            onChange={(e) => setExamSentenceSearch(e.target.value)}
                            placeholder="Cari kalimat atau arti..."
                            className="w-full rounded-xl bg-[#faf3f4] px-3 py-1.5 text-xs outline-none"
                          />
                          <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                            {examSentences
                              .filter((s) => {
                                const q = examSentenceSearch.trim().toLowerCase()
                                if (!q) return true
                                return (
                                  s.sentence.toLowerCase().includes(q) ||
                                  s.romaji.toLowerCase().includes(q) ||
                                  s.meaningId.toLowerCase().includes(q)
                                )
                              })
                              .map((s) => {
                                const checked = examForm.selectedSentenceIds.includes(s.id)
                                return (
                                  <label
                                    key={s.id}
                                    className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-xs cursor-pointer ${
                                      checked
                                        ? 'bg-[#f5f0ff] text-[#251818] font-semibold'
                                        : 'hover:bg-[#faf5f6] text-[#584141]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      className="mt-0.5"
                                      checked={checked}
                                      onChange={() =>
                                        setExamForm((prev) => ({
                                          ...prev,
                                          selectedSentenceIds: checked
                                            ? prev.selectedSentenceIds.filter((id) => id !== s.id)
                                            : [...prev.selectedSentenceIds, s.id],
                                        }))
                                      }
                                    />
                                    <div className="min-w-0">
                                      <p className="font-jp-serif font-bold truncate">{s.sentence}</p>
                                      <p className="text-[11px] truncate">
                                        {s.meaningId} (Lv.{s.level})
                                      </p>
                                    </div>
                                  </label>
                                )
                              })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </details>
                </form>
              )}
            </section>
          )}
        </>
      )}

      {/* Modal Tambah / Edit Level */}
      <AdminModal
        open={levelModalOpen}
        title={editingLevelId ? `Edit Jenjang ${levelForm.code}` : 'Tambah Jenjang Baru'}
        onClose={() => setLevelModalOpen(false)}
      >
        <form onSubmit={saveLevel} className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Kode Level</label>
              <input
                required
                value={levelForm.code}
                onChange={(e) => setLevelForm({ ...levelForm, code: e.target.value })}
                placeholder="N5 / A1"
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Standar</label>
              <input
                value={levelForm.standardLabel}
                onChange={(e) => setLevelForm({ ...levelForm, standardLabel: e.target.value })}
                placeholder="JLPT / CEFR"
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Urutan</label>
              <input
                type="number"
                min={1}
                value={levelForm.sortOrder}
                onChange={(e) => setLevelForm({ ...levelForm, sortOrder: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Nama Lengkap</label>
            <input
              required
              value={levelForm.name}
              onChange={(e) => setLevelForm({ ...levelForm, name: e.target.value })}
              placeholder="JLPT N5 - Pemula"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Deskripsi Singkat</label>
            <textarea
              rows={2}
              value={levelForm.description}
              onChange={(e) => setLevelForm({ ...levelForm, description: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-[#251818]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={levelForm.sequentialLock}
                onChange={(e) => setLevelForm({ ...levelForm, sequentialLock: e.target.checked })}
              />
              <span>Kunci berurutan (wajib selesaikan level sebelumnya)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={levelForm.requireExam}
                onChange={(e) => setLevelForm({ ...levelForm, requireExam: e.target.checked })}
              />
              <span>Wajib Ujian Kelulusan</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={levelForm.isActive}
                onChange={(e) => setLevelForm({ ...levelForm, isActive: e.target.checked })}
              />
              <span>Aktif di Aplikasi</span>
            </label>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            {editingLevelId ? (
              <button
                type="button"
                onClick={() => {
                  const lv = levels.find((l) => l.id === editingLevelId)
                  setLevelModalOpen(false)
                  if (lv) deleteLevel(lv)
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Level
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setLevelModalOpen(false)} className={btnSoft}>
                Batal
              </button>
              <button type="submit" className={btnPrimary}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Simpan Level
              </button>
            </div>
          </div>
        </form>
      </AdminModal>

      {/* Modal Tambah / Edit Unit */}
      <AdminModal
        open={unitModalOpen}
        title={editingUnitId ? 'Edit Unit' : 'Tambah Unit Baru'}
        onClose={() => setUnitModalOpen(false)}
      >
        <form onSubmit={saveUnit} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Level / Bagian (Wajib) *
            </label>
            <select
              required
              value={unitForm.levelId}
              onChange={(e) => setUnitForm({ ...unitForm, levelId: e.target.value })}
              className={inputCls}
            >
              <option value="">-- Pilih Level / Bagian --</option>
              {levels.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {shortLevelLabel(lv)} — {lv.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Nomor Unit</label>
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
                value={unitForm.sortOrder}
                onChange={(e) => setUnitForm({ ...unitForm, sortOrder: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Judul Unit</label>
            <input
              required
              value={unitForm.title}
              onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
              placeholder="Unit 1: Salam & Perkenalan"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Deskripsi</label>
            <input
              value={unitForm.description}
              onChange={(e) => setUnitForm({ ...unitForm, description: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#251818]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={unitForm.sequentialLock}
                onChange={(e) => setUnitForm({ ...unitForm, sequentialLock: e.target.checked })}
              />
              <span>Kunci berurutan</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={unitForm.isActive}
                onChange={(e) => setUnitForm({ ...unitForm, isActive: e.target.checked })}
              />
              <span>Aktif di Aplikasi</span>
            </label>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            {editingUnitId ? (
              <button
                type="button"
                onClick={() => {
                  const u = units.find((x) => x.id === editingUnitId)
                  setUnitModalOpen(false)
                  if (u) deleteUnit(u)
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Unit
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setUnitModalOpen(false)} className={btnSoft}>
                Batal
              </button>
              <button type="submit" className={btnPrimary}>
                <Layers className="w-3.5 h-3.5" />
                Simpan Unit
              </button>
            </div>
          </div>
        </form>
      </AdminModal>

      {/* Modal Kelola Banyak Pembahasan (1-ke-Banyak) */}
      <AdminModal
        open={Boolean(activeMaterialPanel)}
        title={activeMaterialPanel ? `Pembahasan: ${activeMaterialPanel.title}` : 'Pembahasan'}
        maxWidthClass="max-w-3xl"
        onClose={() => {
          setActiveMaterialPanel(null)
          loadUnitsAndExam()
        }}
      >
        {activeMaterialPanel && (
          <AdminMaterialItemsPanel
            materialId={activeMaterialPanel.id}
            materialTitle={activeMaterialPanel.title}
            languageCode={selectedLang}
            availableMaterials={allItems.map((it) => ({
              id: it.id,
              title: it.title,
              unitLabel: it.curriculumUnitId ? unitTitleById.get(it.curriculumUnitId) : undefined,
            }))}
            onNotify={onNotify}
            onChanged={() => {
              loadUnitsAndExam()
            }}
          />
        )}
      </AdminModal>

      {/* Modal Pindahkan Unit ke Level Lain */}
      <AdminModal
        open={moveUnitModalOpen}
        title={selectedUnit ? `Pindahkan Unit: ${selectedUnit.title}` : 'Pindahkan Unit'}
        subtitle="Seluruh Materi Utama dan Stage Game di dalam unit ini akan ikut berpindah ke Level tujuan."
        onClose={() => setMoveUnitModalOpen(false)}
      >
        <form onSubmit={confirmMoveUnit} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Level / Bagian Tujuan *</label>
            <select
              required
              value={moveUnitTargetLevelId}
              onChange={(e) => setMoveUnitTargetLevelId(e.target.value)}
              className={inputCls}
            >
              {levels.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {shortLevelLabel(lv)} — {lv.name}
                  {lv.id === selectedUnit?.levelId ? ' (lokasi sekarang)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMoveUnitModalOpen(false)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Pindahkan Unit
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Modal Tambah Materi Utama Baru (Wajib Pilih Level & Unit) */}
      <AdminModal
        open={newMaterialOpen}
        title="Tambah Materi Utama Baru"
        subtitle="Pilih Level dan Unit tujuan. Setelah tersimpan, Anda dapat langsung mengisi banyak Pembahasan di dalamnya."
        onClose={() => setNewMaterialOpen(false)}
      >
        <form onSubmit={saveNewMaterial} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Level / Bagian *</label>
              <select
                required
                value={newMaterialForm.levelId}
                onChange={(e) => {
                  const nextLvId = e.target.value
                  const firstCu =
                    levels.find((l) => l.id === nextLvId)?.units?.[0]?.id ?? ''
                  setNewMaterialForm({
                    ...newMaterialForm,
                    levelId: nextLvId,
                    curriculumUnitId: firstCu,
                  })
                }}
                className={inputCls}
              >
                <option value="">-- Pilih Level --</option>
                {levels.map((lv) => (
                  <option key={lv.id} value={lv.id}>
                    {shortLevelLabel(lv)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Unit Tujuan *</label>
              <select
                required
                value={newMaterialForm.curriculumUnitId}
                onChange={(e) =>
                  setNewMaterialForm({ ...newMaterialForm, curriculumUnitId: e.target.value })
                }
                className={inputCls}
              >
                <option value="">-- Pilih Unit --</option>
                {(levels.find((l) => l.id === newMaterialForm.levelId)?.units ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Judul Materi Utama *</label>
            <input
              required
              value={newMaterialForm.title}
              onChange={(e) => setNewMaterialForm({ ...newMaterialForm, title: e.target.value })}
              placeholder="Contoh: Everyday Greetings / Ungkapan Salam Harian"
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Subjudul Singkat</label>
            <input
              value={newMaterialForm.subtitle}
              onChange={(e) => setNewMaterialForm({ ...newMaterialForm, subtitle: e.target.value })}
              placeholder="Contoh: Sapaan sehari-hari"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Jenis Materi</label>
              <select
                value={newMaterialForm.contentType}
                onChange={(e) =>
                  setNewMaterialForm({
                    ...newMaterialForm,
                    contentType: e.target.value as 'chars' | 'words' | 'sentences',
                  })
                }
                className={inputCls}
              >
                <option value="words">Kosakata / Ungkapan</option>
                <option value="sentences">Kalimat</option>
                <option value="chars">Huruf / Karakter</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Hadiah XP</label>
              <input
                type="number"
                min={0}
                max={500}
                value={newMaterialForm.xpReward}
                onChange={(e) =>
                  setNewMaterialForm({
                    ...newMaterialForm,
                    xpReward: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewMaterialOpen(false)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" disabled={savingNewMaterial} className={btnPrimary}>
              <Plus className="w-3.5 h-3.5" />
              {savingNewMaterial ? 'Menyimpan...' : 'Simpan & Isi Pembahasan'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Modal Pindahkan Materi Utama ke Unit / Level Lain */}
      <AdminModal
        open={Boolean(moveItemTarget)}
        title={moveItemTarget ? `Pindahkan: ${moveItemTarget.title}` : 'Pindahkan Materi'}
        subtitle="Seluruh Pembahasan di dalam materi ini akan tetap menempel dan ikut berpindah."
        onClose={() => setMoveItemTarget(null)}
      >
        {moveItemTarget && (
          <form onSubmit={confirmMoveItem} className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Level / Bagian Tujuan *</label>
              <select
                required
                value={moveItemTarget.levelId}
                onChange={(e) => {
                  const nextLvId = e.target.value
                  const firstCu = levels.find((l) => l.id === nextLvId)?.units?.[0]?.id ?? ''
                  setMoveItemTarget({
                    ...moveItemTarget,
                    levelId: nextLvId,
                    curriculumUnitId: firstCu,
                  })
                }}
                className={inputCls}
              >
                <option value="">-- Pilih Level --</option>
                {levels.map((lv) => (
                  <option key={lv.id} value={lv.id}>
                    {shortLevelLabel(lv)} — {lv.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Unit Tujuan *</label>
              <select
                required
                value={moveItemTarget.curriculumUnitId}
                onChange={(e) =>
                  setMoveItemTarget({ ...moveItemTarget, curriculumUnitId: e.target.value })
                }
                className={inputCls}
              >
                <option value="">-- Pilih Unit --</option>
                {(levels.find((l) => l.id === moveItemTarget.levelId)?.units ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMoveItemTarget(null)} className={btnSoft}>
                Batal
              </button>
              <button type="submit" className={btnPrimary}>
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Pindahkan Materi
              </button>
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  )
}
