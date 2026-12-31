'use client'

import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Gamepad2,
  GripVertical,
  Layers,
  Lock,
  MessageSquarePlus,
  Palette,
  Pencil,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  Unlink,
  UserPlus,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RequestAccessModal } from './AdminCollaboratorsTab'
import { CommentQuickModal } from './AdminCommentsPanel'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import {
  UNIT_THEME_PRESETS,
  formatShortLevelLabel,
  formatUnitTitleForList,
  renderSectionNodeIcon,
} from './learningPathHelpers'
import type {
  CurriculumUnitRow,
  GameStageRow,
  LanguageLevelRow,
  LanguagePermissions,
  LanguageRow,
  LevelExamRow,
  UnitSectionRow,
} from './types'

interface CurriculumUnitDetail extends CurriculumUnitRow {
  sections?: UnitSectionRow[]
  stages: GameStageRow[]
}

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

const NODE_TYPE_OPTIONS: Array<{
  value: 'star' | 'book' | 'headphone'
  label: string
  hint: string
}> = [
  { value: 'star', label: 'Bintang', hint: 'Pelajaran inti / ulasan' },
  { value: 'book', label: 'Buku', hint: 'Perkenalan & kalimat' },
  { value: 'headphone', label: 'Headphone', hint: 'Dengar & percakapan' },
]

export default function AdminCurriculumTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  onOpenMaterials,
  onOpenCurriculum,
  initialFocus,
  heading = 'Materi Belajar',
}: {
  onNotify: (msg: string, isError?: boolean) => void
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  onOpenMaterials?: (target: { levelId: string; unitId: string; sectionId?: string }) => void
  onOpenCurriculum?: () => void
  initialFocus?: { levelId?: string; unitId?: string; sectionId?: string; topicId?: string } | null
  heading?: string
}) {
  const confirm = useAdminConfirm()

  const [loading, setLoading] = useState(true)
  const [levels, setLevels] = useState<LanguageLevelRow[]>([])
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [commentOpen, setCommentOpen] = useState(false)
  const [selectedLevelId, setSelectedLevelId] = useState<string>(initialFocus?.levelId ?? '')
  const [units, setUnits] = useState<CurriculumUnitDetail[]>([])
  const [selectedUnitId, setSelectedUnitId] = useState<string>(initialFocus?.unitId ?? '')
  const [sectionView, setSectionView] = useState<'units' | 'exam'>('units')
  const [unitSearch, setUnitSearch] = useState('')
  const [debouncedUnitSearch, setDebouncedUnitSearch] = useState('')
  const [unitPage, setUnitPage] = useState(1)
  const [unitPageSize, setUnitPageSize] = useState(10)
  const [unitTotal, setUnitTotal] = useState(0)
  const [unitTotalPages, setUnitTotalPages] = useState(1)
  const [loadingUnitsPage, setLoadingUnitsPage] = useState(false)
  const [levelStats, setLevelStats] = useState({
    totalUnits: 0,
    totalSections: 0,
    totalTopics: 0,
    totalMaterials: 0,
  })
  const pendingFocusUnitIdRef = useRef<string>(initialFocus?.unitId ?? '')
  const [jumpUnitState, setJumpUnitState] = useState<{
    id: string
    title: string
    currentPos: number
    targetPos: string
  } | null>(null)
  const [nodeSearch, setNodeSearch] = useState('')

  useEffect(() => {
    if (initialFocus?.levelId) setSelectedLevelId(initialFocus.levelId)
    if (initialFocus?.unitId) {
      setSelectedUnitId(initialFocus.unitId)
      pendingFocusUnitIdRef.current = initialFocus.unitId
    }
  }, [initialFocus])

  useEffect(() => {
    setUnitSearch('')
    setDebouncedUnitSearch('')
    setUnitPage(1)
  }, [selectedLang, selectedLevelId])

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedUnitSearch(unitSearch.trim())
      setUnitPage(1)
    }, 220)
    return () => clearTimeout(id)
  }, [unitSearch])

  useEffect(() => {
    setNodeSearch('')
  }, [selectedUnitId])

  const [allStages, setAllStages] = useState<GameStageRow[]>([])
  const [attachStageId, setAttachStageId] = useState('')

  const [moveUnitModalOpen, setMoveUnitModalOpen] = useState(false)
  const [moveUnitTargetLevelId, setMoveUnitTargetLevelId] = useState('')
  const [draggingUnitId, setDraggingUnitId] = useState<string | null>(null)
  const [dragOverUnitId, setDragOverUnitId] = useState<string | null>(null)

  const [examLoading, setExamLoading] = useState(false)
  const [examSaving, setExamSaving] = useState(false)
  const [examStats, setExamStats] = useState({
    totalAttempts: 0,
    passedCount: 0,
    averageScore: 0,
  })
  const [examWords, setExamWords] = useState<
    Array<{ id: string; word: string; romaji: string; meaningId: string }>
  >([])
  const [examSentences, setExamSentences] = useState<
    Array<{ id: string; sentence: string; romaji: string; meaningId: string; level: number }>
  >([])
  const [examWordSearch, setExamWordSearch] = useState('')
  const [examSentenceSearch, setExamSentenceSearch] = useState('')
  const [examForm, setExamForm] = useState({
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
    selectedWordIds: [] as string[],
    selectedSentenceIds: [] as string[],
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
    themeColor: '#7d061d',
    sequentialLock: true,
    sortOrder: 1,
    isActive: true,
  })

  const [sectionModalOpen, setSectionModalOpen] = useState(false)
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [savingSection, setSavingSection] = useState(false)
  const [sectionForm, setSectionForm] = useState({
    unitId: '',
    title: '',
    description: '',
    nodeType: 'star' as 'star' | 'book' | 'headphone',
    xpReward: 25,
    sequentialLock: true,
    sortOrder: 1,
    isActive: true,
  })

  const loadLevelsAndPool = useCallback(async () => {
    setLoading(true)
    try {
      const [lvRes, stageRes] = await Promise.all([
        fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/admin/stages?lang=${encodeURIComponent(selectedLang)}`).then((r) => r.json()),
      ])

      if (lvRes.ok) {
        const list: LanguageLevelRow[] = lvRes.data ?? []
        setLevels(list)
        if (lvRes.permissions) setLangPermissions(lvRes.permissions)
        setSelectedLevelId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : (list[0]?.id ?? ''),
        )
      } else {
        onNotify(lvRes.message || 'Gagal memuat jenjang kurikulum.', true)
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

  const loadUnitsSeqRef = useRef(0)

  const loadUnitsPage = useCallback(async () => {
    if (!selectedLevelId) {
      setUnits([])
      setSelectedUnitId('')
      setUnitTotal(0)
      setUnitTotalPages(1)
      setLevelStats({ totalUnits: 0, totalSections: 0, totalTopics: 0, totalMaterials: 0 })
      return
    }
    const seq = ++loadUnitsSeqRef.current
    setLoadingUnitsPage(true)
    try {
      const params = new URLSearchParams({
        lang: selectedLang,
        levelId: selectedLevelId,
        page: String(unitPage),
        limit: String(unitPageSize),
      })
      if (debouncedUnitSearch) params.set('q', debouncedUnitSearch)
      else if (pendingFocusUnitIdRef.current) {
        params.set('focusUnitId', pendingFocusUnitIdRef.current)
      }

      const cuRes = await fetch(`/api/admin/curriculum-units?${params.toString()}`).then((r) =>
        r.json(),
      )
      if (seq !== loadUnitsSeqRef.current) return
      if (cuRes.ok) {
        const list: CurriculumUnitDetail[] = cuRes.data ?? []
        setUnits(list)
        setUnitTotal(Number(cuRes.total ?? list.length))
        setUnitTotalPages(Math.max(1, Number(cuRes.totalPages ?? 1)))
        if (cuRes.stats) {
          setLevelStats({
            totalUnits: Number(cuRes.stats.totalUnits ?? list.length),
            totalSections: Number(cuRes.stats.totalSections ?? 0),
            totalTopics: Number(cuRes.stats.totalTopics ?? 0),
            totalMaterials: Number(cuRes.stats.totalMaterials ?? 0),
          })
        }
        if (cuRes.permissions) setLangPermissions(cuRes.permissions)
        if (pendingFocusUnitIdRef.current) {
          const focusedId = pendingFocusUnitIdRef.current
          pendingFocusUnitIdRef.current = ''
          if (typeof cuRes.page === 'number' && cuRes.page !== unitPage) {
            setUnitPage(cuRes.page)
          }
          if (list.some((u) => u.id === focusedId)) {
            setSelectedUnitId(focusedId)
          } else {
            setSelectedUnitId((prev) =>
              prev && list.some((u) => u.id === prev) ? prev : (list[0]?.id ?? ''),
            )
          }
        } else {
          if (typeof cuRes.page === 'number' && cuRes.page !== unitPage) {
            setUnitPage(cuRes.page)
          }
          setSelectedUnitId((prev) =>
            prev && list.some((u) => u.id === prev) ? prev : (list[0]?.id ?? ''),
          )
        }
      }
    } catch {
      if (seq === loadUnitsSeqRef.current) {
        onNotify('Gagal memuat daftar unit.', true)
      }
    } finally {
      if (seq === loadUnitsSeqRef.current) {
        setLoadingUnitsPage(false)
      }
    }
  }, [onNotify, selectedLang, selectedLevelId, unitPage, unitPageSize, debouncedUnitSearch])

  const loadExamOnly = useCallback(async () => {
    if (!selectedLevelId) return
    setExamLoading(true)
    try {
      const exRes = await fetch(
        `/api/admin/level-exams?levelId=${encodeURIComponent(selectedLevelId)}`,
      ).then((r) => r.json())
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
  }, [selectedLevelId])

  const loadUnitsAndExam = useCallback(async () => {
    await Promise.all([loadUnitsPage(), loadExamOnly()])
  }, [loadUnitsPage, loadExamOnly])

  useEffect(() => {
    loadLevelsAndPool()
  }, [loadLevelsAndPool])

  useEffect(() => {
    loadUnitsPage()
  }, [loadUnitsPage])

  useEffect(() => {
    loadExamOnly()
  }, [loadExamOnly])

  const selectedLevel = levels.find((l) => l.id === selectedLevelId) ?? null
  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? null
  const unitSections = selectedUnit?.sections ?? []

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
      onNotify(editingLevelId ? 'Level diperbarui.' : 'Level baru ditambahkan.')
      setLevelModalOpen(false)
      if (!editingLevelId && json.data?.id) setSelectedLevelId(json.data.id)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal menyimpan level.', true)
    }
  }

  const deleteLevel = async (lv: LanguageLevelRow) => {
    const ok = await confirm({
      title: `Hapus Level ${lv.code}`,
      message: `Hapus level "${lv.name}" beserta seluruh unit, bagian, pembahasan, dan ujian di dalamnya?`,
      confirmLabel: 'Ya, Hapus Level',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/language-levels?id=${encodeURIComponent(lv.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify(`Level ${lv.code} dihapus.`)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal menghapus level.', true)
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
        onNotify('Aturan ujian kelulusan level berhasil disimpan.')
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
    const nextNum = Math.max(levelStats.totalUnits, units.length) + 1
    const defaultColor = UNIT_THEME_PRESETS[levelStats.totalUnits % UNIT_THEME_PRESETS.length].color
    setEditingUnitId(null)
    setUnitForm({
      levelId: selectedLevelId || levels[0]?.id || '',
      unitNumber: nextNum,
      title: `Unit ${nextNum}: `,
      description: '',
      guidebookText: '',
      themeColor: defaultColor,
      sequentialLock: true,
      sortOrder: nextNum,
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
      themeColor: u.themeColor || u.accentColor || '#7d061d',
      sequentialLock: u.sequentialLock,
      sortOrder: u.sortOrder,
      isActive: u.isActive,
    })
    setUnitModalOpen(true)
  }

  const saveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!unitForm.levelId) {
      onNotify('Wajib pilih Level terlebih dahulu.', true)
      return
    }
    const payload = {
      levelId: unitForm.levelId,
      unitNumber: unitForm.unitNumber,
      title: unitForm.title,
      description: unitForm.description,
      guidebookText: unitForm.guidebookText,
      themeColor: unitForm.themeColor,
      accentColor: unitForm.themeColor,
      sequentialLock: unitForm.sequentialLock,
      sortOrder: unitForm.sortOrder,
      isActive: unitForm.isActive,
    }
    const res = await fetch('/api/admin/curriculum-units', {
      method: editingUnitId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        editingUnitId ? { id: editingUnitId, ...payload, action: 'moveUnit' } : payload,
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

  const reorderInFlightRef = useRef(false)

  const sendMoveUnitRequest = async (
    unitId: string,
    payload: { delta?: number; targetPosition?: number },
  ) => {
    if (reorderInFlightRef.current) return
    reorderInFlightRef.current = true
    setLoadingUnitsPage(true)
    try {
      const res = await fetch('/api/admin/curriculum-units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: unitId,
          action: 'moveUnitToPosition',
          ...payload,
        }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        onNotify(json?.message || 'Gagal memperbarui urutan unit.', true)
        return
      }
      const newPos = Number(json.newPosition ?? 0)
      pendingFocusUnitIdRef.current = unitId
      if (newPos > 0) {
        const nextPage = Math.floor((newPos - 1) / unitPageSize) + 1
        if (nextPage !== unitPage) {
          setUnitPage(nextPage)
        } else {
          await loadUnitsPage()
        }
      } else {
        await loadUnitsPage()
      }
      onNotify('Urutan unit diperbarui.')
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      reorderInFlightRef.current = false
      setLoadingUnitsPage(false)
    }
  }

  const moveUnitOrder = async (unitId: string, dir: -1 | 1) => {
    await sendMoveUnitRequest(unitId, { delta: dir })
  }

  const moveUnitToPosition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!jumpUnitState) return
    const maxPos = Math.max(levelStats.totalUnits, units.length)
    const raw = Math.round(Number(jumpUnitState.targetPos))
    if (!Number.isFinite(raw) || raw < 1 || raw > maxPos) {
      onNotify(`Masukkan nomor urutan antara 1 sampai ${maxPos}.`, true)
      return
    }
    const targetId = jumpUnitState.id
    const currentPos = jumpUnitState.currentPos
    setJumpUnitState(null)
    if (raw === currentPos) return
    await sendMoveUnitRequest(targetId, { targetPosition: raw })
  }

  const handleDropUnit = async (targetUnitId: string) => {
    const sourceId = draggingUnitId
    setDraggingUnitId(null)
    setDragOverUnitId(null)
    if (!sourceId || sourceId === targetUnitId) return
    const targetIdx = units.findIndex((u) => u.id === targetUnitId)
    if (targetIdx === -1) return
    const targetPosition = (unitPage - 1) * unitPageSize + targetIdx + 1
    await sendMoveUnitRequest(sourceId, { targetPosition })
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
      onNotify(`Unit dipindahkan ke ${dest ? formatShortLevelLabel(dest) : 'level tujuan'}.`)
      setMoveUnitModalOpen(false)
      setSelectedLevelId(moveUnitTargetLevelId)
      setSelectedUnitId(selectedUnit.id)
      loadLevelsAndPool()
    } else {
      onNotify(json.message || 'Gagal memindahkan unit.', true)
    }
  }

  const deleteUnit = async (u: CurriculumUnitDetail) => {
    const ok = await confirm({
      title: 'Hapus Unit',
      message: `Hapus "${u.title}" beserta seluruh Bagian, Pembahasan, dan Materinya?`,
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

  const openNewSection = () => {
    if (!selectedUnit) return
    const nextOrder = unitSections.reduce((m, s) => Math.max(m, s.sortOrder), 0) + 1
    setEditingSectionId(null)
    setSectionForm({
      unitId: selectedUnit.id,
      title: '',
      description: '',
      nodeType: 'star',
      xpReward: 25,
      sequentialLock: true,
      sortOrder: nextOrder,
      isActive: true,
    })
    setSectionModalOpen(true)
  }

  const openEditSection = (sec: UnitSectionRow) => {
    const nt =
      sec.nodeType === 'book' || sec.nodeType === 'headphone' ? sec.nodeType : 'star'
    setEditingSectionId(sec.id)
    setSectionForm({
      unitId: sec.unitId,
      title: sec.title,
      description: sec.description ?? '',
      nodeType: nt,
      xpReward: sec.xpReward,
      sequentialLock: sec.sequentialLock,
      sortOrder: sec.sortOrder,
      isActive: sec.isActive,
    })
    setSectionModalOpen(true)
  }

  const saveSection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sectionForm.unitId || !sectionForm.title.trim()) {
      onNotify('Unit tujuan dan judul bagian wajib diisi.', true)
      return
    }
    setSavingSection(true)
    try {
      const payload = editingSectionId
        ? { id: editingSectionId, ...sectionForm, title: sectionForm.title.trim() }
        : { ...sectionForm, title: sectionForm.title.trim() }

      const res = await fetch('/api/admin/unit-sections', {
        method: editingSectionId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        const moved = editingSectionId && sectionForm.unitId !== selectedUnit?.id
        onNotify(
          moved
            ? 'Bagian berhasil dipindahkan ke unit lain.'
            : editingSectionId
              ? 'Bagian (Node) diperbarui.'
              : 'Bagian (Node) baru ditambahkan.',
        )
        setSectionModalOpen(false)
        await loadUnitsAndExam()
      } else {
        onNotify(json.message || 'Gagal menyimpan bagian.', true)
      }
    } finally {
      setSavingSection(false)
    }
  }

  const moveSectionOrder = async (sec: UnitSectionRow, direction: 'up' | 'down') => {
    const res = await fetch('/api/admin/unit-sections', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: sec.id, action: 'moveOrder', direction }),
    })
    if (res.ok) {
      await loadUnitsAndExam()
    } else {
      onNotify('Gagal mengubah urutan bagian.', true)
    }
  }

  const toggleSectionActive = async (sec: UnitSectionRow) => {
    const res = await fetch('/api/admin/unit-sections', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: sec.id, isActive: !sec.isActive }),
    })
    if (res.ok) {
      onNotify(`Bagian ${!sec.isActive ? 'diaktifkan' : 'disembunyikan'}.`)
      await loadUnitsAndExam()
    }
  }

  const deleteSection = async (sec: UnitSectionRow) => {
    const ok = await confirm({
      title: 'Hapus Bagian (Node)',
      message: `Hapus "${sec.title}" beserta seluruh Pembahasan dan Materi di dalamnya?`,
      confirmLabel: 'Ya, Hapus Bagian',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/unit-sections?id=${encodeURIComponent(sec.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      onNotify('Bagian dihapus.')
      await loadUnitsAndExam()
    } else {
      onNotify(json.message || 'Gagal menghapus bagian.', true)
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
        <JapanLoading message="Memuat pohon kurikulum belajar..." />
      </div>
    )
  }

  const attachedStageIds = new Set(selectedUnit?.stages.map((s) => s.id) ?? [])
  const unitTitleById = new Map<string, string>(
    levels.flatMap((l) => (l.units ?? []).map((u) => [u.id, `${l.code} • ${u.title}`] as const)),
  )

  const allLanguageUnits: Array<{ id: string; label: string }> = levels.flatMap((l) =>
    (l.units ?? []).map((u) => ({ id: u.id, label: `${l.code} • ${u.title}` })),
  )

  const levelUnitsCount = levelStats.totalUnits
  const levelSectionsCount = levelStats.totalSections
  const levelTopicsCount = levelStats.totalTopics
  const levelMaterialsCount = levelStats.totalMaterials

  const unitThemeColor = selectedUnit?.themeColor || selectedUnit?.accentColor || '#7d061d'
  const selectedUnitPos = selectedUnit
    ? debouncedUnitSearch
      ? selectedUnit.unitNumber
      : (unitPage - 1) * unitPageSize + units.findIndex((u) => u.id === selectedUnitId) + 1
    : 0
  const canEditWholeLang = Boolean(langPermissions?.canEditLanguage)
  const canEditSelectedLevel =
    canEditWholeLang ||
    Boolean(selectedLevelId && langPermissions?.editableLevelIds?.includes(selectedLevelId))
  const canEditSelectedUnit =
    canEditSelectedLevel ||
    Boolean(selectedUnitId && langPermissions?.editableUnitIds?.includes(selectedUnitId))
  const availableBankCount = examWords.length + examSentences.length
  const showLowBankWarning =
    examForm.requireExam &&
    availableBankCount > 0 &&
    availableBankCount < examForm.questionCount &&
    !examForm.includeChars

  return (
    <div className="space-y-5">
      {/* Header Bar: Judul + Pilih Bahasa + Tambah Level */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">{heading}</h2>
          <p className="text-xs text-[#584141]">
            Kelola Level ({selectedLevel?.code || 'A1/N5'}) → Unit → Bagian (Node Peta), Isi Materi, Stage Game &amp; Ujian Kelulusan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
          {onOpenCurriculum && (
            <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
              <Layers className="w-3.5 h-3.5 text-[#7d061d]" />
              Daftar Unit (Kurikulum)
            </button>
          )}
          {canEditWholeLang ? (
            <button type="button" onClick={openNewLevel} className={btnPrimary}>
              <Plus className="w-3.5 h-3.5" />
              Tambah Level
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRequestAccessOpen(true)}
              className={btnPrimary}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Minta Akses Edit
            </button>
          )}
        </div>
      </div>

      {langPermissions && !langPermissions.canEditLanguage && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            <strong>
              {langPermissions.isCollaborator ? 'Akses Kolaborator Terbatas' : 'Mode Lihat Saja'}
            </strong>{' '}
            —{' '}
            {langPermissions.isCollaborator
              ? 'Anda belum memiliki izin penuh untuk menambah level pada bahasa ini. Anda dapat meminta akses penuh atau memberi masukan.'
              : 'Anda belum memiliki izin edit pada kurikulum bahasa ini. Kirim permintaan akses ke pemilik bahasa atau berikan saran.'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRequestAccessOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Minta Akses Edit
            </button>
            <button
              type="button"
              onClick={() => setCommentOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#7d061d] border border-amber-200 hover:bg-[#fff0ef] cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              Beri Komentar / Saran
            </button>
          </div>
        </div>
      )}

      {/* Level Pills + Switcher Peta Belajar / Ujian Kelulusan */}
      {levels.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <p className="text-sm font-bold text-[#251818]">
            Bahasa ini belum memiliki jenjang level.
          </p>
          <p className="text-xs text-[#584141]">
            {canEditWholeLang
              ? 'Mulai cepat dengan paket standar atau tambah level manual.'
              : 'Pemilik bahasa belum menambahkan jenjang level untuk bahasa ini.'}
          </p>
          {canEditWholeLang && (
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button type="button" onClick={() => createPreset('jlpt')} className={btnSoft}>
                <Layers className="w-3.5 h-3.5 text-[#7d061d]" />
                Buat Paket JLPT (N5–N1)
              </button>
              <button type="button" onClick={() => createPreset('cefr')} className={btnSoft}>
                <Award className="w-3.5 h-3.5 text-[#004441]" />
                Buat Paket CEFR (A1–C2)
              </button>
            </div>
          )}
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
                    <span>{formatShortLevelLabel(lv)}</span>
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
                Struktur Unit &amp; Bagian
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

          {/* Ringkasan Level Terpilih */}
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
                  {levelUnitsCount} Unit • {levelSectionsCount} Bagian • {levelTopicsCount} Pembahasan • {levelMaterialsCount} Materi •{' '}
                  {selectedLevel.requireExam
                    ? `Wajib Ujian (KKM ${selectedLevel.exam?.minPassScore ?? 80}%)`
                    : 'Tanpa Ujian'}
                </span>
              </div>

              {canEditSelectedLevel && (
                <button
                  type="button"
                  onClick={() => openEditLevel(selectedLevel)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#584141] hover:bg-[#faf3f4] transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah Info Level
                </button>
              )}
            </div>
          )}

          {selectedLevel && sectionView === 'units' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Kiri (4 cols): Langkah 3 — Daftar Unit */}
              <section className="lg:col-span-4 rounded-3xl bg-white p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#251818]">
                    Daftar Unit{' '}
                    <span className="text-[#584141] font-medium tabular-nums">
                      ({debouncedUnitSearch ? `${unitTotal}/${levelUnitsCount}` : levelUnitsCount})
                    </span>
                  </h3>
                  {canEditSelectedLevel && (
                    <button type="button" onClick={openNewUnit} className={btnSoft}>
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Unit
                    </button>
                  )}
                </div>

                {!loadingUnitsPage && levelUnitsCount === 0 && !debouncedUnitSearch ? (
                  <div className="rounded-2xl bg-[#fff8f8] p-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#251818]">
                      Belum ada unit di {selectedLevel.code}.
                    </p>
                    <p className="text-xs text-[#584141]">
                      {canEditSelectedLevel
                        ? 'Tambahkan unit untuk mulai menyusun Bagian dan Pembahasan.'
                        : 'Belum ada unit pada level ini.'}
                    </p>
                    {canEditSelectedLevel && (
                      <button type="button" onClick={openNewUnit} className={btnSoft}>
                        <Plus className="w-3.5 h-3.5" />
                        Buat Unit Pertama
                      </button>
                    )}
                  </div>
                ) : (() => {
                  const uq = debouncedUnitSearch
                  const canDragUnits = canEditSelectedLevel && levelUnitsCount > 1 && !uq
                  const safeUnitPage = Math.min(unitPage, unitTotalPages)
                  const rangeStart =
                    unitTotal === 0 ? 0 : (safeUnitPage - 1) * unitPageSize + 1
                  const rangeEnd = Math.min(unitTotal, safeUnitPage * unitPageSize)

                  return (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#8c7170] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={unitSearch}
                        onChange={(e) => setUnitSearch(e.target.value)}
                        placeholder="Cari unit / materi kurikulum..."
                        aria-label="Cari unit atau materi kurikulum"
                        className="w-full rounded-full bg-[#faf3f4] border border-[#dfbfbe]/80 pl-8 pr-8 py-2 text-xs text-[#251818] placeholder:text-[#8c7170] outline-none transition focus:bg-white focus:border-[#7d061d]/40 focus:ring-2 focus:ring-[#7d061d]/15"
                      />
                      {unitSearch && (
                        <button
                          type="button"
                          onClick={() => setUnitSearch('')}
                          aria-label="Hapus pencarian unit"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c7170] hover:text-[#7d061d] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {canDragUnits && (
                      <p className="text-[11px] text-[#584141]">
                        Seret, pakai panah, atau klik badge <strong>U#</strong> untuk pindah urutan.
                      </p>
                    )}
                    {units.length === 0 ? (
                      <div className="rounded-2xl bg-[#faf3f4] p-5 text-center space-y-2">
                        <p className="text-xs font-semibold text-[#251818]">
                          {loadingUnitsPage
                            ? 'Memuat daftar unit...'
                            : `Tidak ada unit/materi yang cocok dengan "${unitSearch.trim()}".`}
                        </p>
                        {!loadingUnitsPage && unitSearch && (
                          <button
                            type="button"
                            onClick={() => setUnitSearch('')}
                            className={btnSoft}
                          >
                            Reset Pencarian
                          </button>
                        )}
                      </div>
                    ) : (
                    <>
                    <div className="divide-y divide-[#f3e5e7]">
                      {units.map((u, pageIdx) => {
                        const globalPos = uq
                          ? u.unitNumber
                          : (safeUnitPage - 1) * unitPageSize + pageIdx + 1
                        const isSelected = u.id === selectedUnitId
                        const uColor = u.themeColor || u.accentColor || '#7d061d'
                        const secs = u.sections ?? []
                        const secCnt = secs.length
                        const topCnt = secs.reduce((a, s) => a + (s.topics?.length ?? 0), 0)
                        const matCnt = secs.reduce(
                          (a, s) =>
                            a +
                            (s.topics ?? []).reduce(
                              (b, t) => b + (t._count?.materials ?? t.materials?.length ?? 0),
                              0,
                            ),
                          0,
                        )
                        const legacyCnt = u._count?.items ?? 0
                        const isEmpty = secCnt === 0 && legacyCnt === 0
                        const isDragging = draggingUnitId === u.id
                        const isDragOver = dragOverUnitId === u.id && draggingUnitId !== u.id

                        return (
                          <div
                            key={u.id}
                            draggable={canDragUnits}
                            onDragStart={(e) => {
                              if (!canDragUnits) return
                              setDraggingUnitId(u.id)
                              e.dataTransfer.effectAllowed = 'move'
                              e.dataTransfer.setData('text/plain', u.id)
                            }}
                            onDragOver={(e) => {
                              if (!canDragUnits || !draggingUnitId || draggingUnitId === u.id) return
                              e.preventDefault()
                              e.dataTransfer.dropEffect = 'move'
                              if (dragOverUnitId !== u.id) setDragOverUnitId(u.id)
                            }}
                            onDragLeave={() => {
                              if (dragOverUnitId === u.id) setDragOverUnitId(null)
                            }}
                            onDrop={(e) => {
                              if (!canDragUnits) return
                              e.preventDefault()
                              void handleDropUnit(u.id)
                            }}
                            onDragEnd={() => {
                              setDraggingUnitId(null)
                              setDragOverUnitId(null)
                            }}
                            className={`group px-2.5 py-2.5 rounded-xl transition flex items-center justify-between gap-2 ${
                              isSelected ? 'bg-[#fff0ef]' : 'hover:bg-[#faf5f6]'
                            } ${!u.isActive ? 'opacity-60' : ''} ${
                              isDragging ? 'opacity-45' : ''
                            } ${isDragOver ? 'ring-2 ring-[#7d061d]/60 bg-[#fff0ef]/80' : ''}`}
                          >
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              {canDragUnits && (
                                <span
                                  title="Seret untuk mengurutkan unit"
                                  className="mt-1 text-[#a38b8e] group-hover:text-[#7d061d] cursor-grab active:cursor-grabbing shrink-0"
                                >
                                  <GripVertical className="w-3.5 h-3.5" />
                                </span>
                              )}
                              {canEditSelectedLevel && levelUnitsCount > 1 ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setJumpUnitState({
                                      id: u.id,
                                      title: u.title.replace(/^Unit\s*\d+\s*:\s*/i, ''),
                                      currentPos: globalPos,
                                      targetPos: String(globalPos),
                                    })
                                  }}
                                  title={`Klik untuk pindah langsung ke urutan 1–${levelUnitsCount}`}
                                  className="mt-0.5 inline-flex h-5 min-w-6 px-1.5 items-center justify-center rounded-full text-[10px] font-bold text-white tabular-nums shrink-0 hover:ring-2 hover:ring-offset-1 hover:ring-[#7d061d] transition cursor-pointer"
                                  style={{ backgroundColor: uColor }}
                                >
                                  U{globalPos}
                                </button>
                              ) : (
                                <span
                                  className="mt-0.5 inline-flex h-5 min-w-6 px-1.5 items-center justify-center rounded-full text-[10px] font-bold text-white tabular-nums shrink-0"
                                  style={{ backgroundColor: uColor }}
                                >
                                  U{globalPos}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedUnitId(u.id)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <p
                                  className={`text-sm font-semibold truncate ${
                                    isSelected ? 'text-[#7d061d]' : 'text-[#251818]'
                                  }`}
                                >
                                  {formatUnitTitleForList(u.title, globalPos).replace(
                                    /^Unit\s*\d+\s*:\s*/i,
                                    '',
                                  )}
                                </p>
                                <p
                                  className={`text-[11px] tabular-nums mt-0.5 ${
                                    isEmpty ? 'text-amber-700 font-medium' : 'text-[#584141]'
                                  }`}
                                >
                                  {isEmpty
                                    ? 'Kosong — perlu diisi'
                                    : secCnt > 0
                                      ? `${secCnt} Bagian • ${topCnt} Pembahasan • ${matCnt} Materi`
                                      : `${legacyCnt} Materi (Lama)`}
                                </p>
                              </button>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              {!(
                                canEditSelectedLevel ||
                                Boolean(langPermissions?.editableUnitIds?.includes(u.id))
                              ) && (
                                <span
                                  title="Lihat Saja (Read Only)"
                                  className="inline-flex items-center justify-center rounded-full bg-[#f4e4e7] p-1 text-[#6f4e56] mr-0.5"
                                >
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                              {canDragUnits && (
                                <>
                                  <button
                                    type="button"
                                    disabled={loadingUnitsPage || globalPos <= 1}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void moveUnitOrder(u.id, -1)
                                    }}
                                    title="Geser unit ke atas"
                                    className="p-1 rounded-lg text-[#584141] hover:bg-white hover:text-[#7d061d] disabled:opacity-25 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={loadingUnitsPage || globalPos >= levelUnitsCount}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void moveUnitOrder(u.id, 1)
                                    }}
                                    title="Geser unit ke bawah"
                                    className="p-1 rounded-lg text-[#584141] hover:bg-white hover:text-[#7d061d] disabled:opacity-25 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              {canEditWholeLang && levels.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedUnitId(u.id)
                                    const other = levels.find((l) => l.id !== u.levelId)
                                    setMoveUnitTargetLevelId(other?.id ?? u.levelId)
                                    setMoveUnitModalOpen(true)
                                  }}
                                  title="Pindah ke level lain"
                                  className="p-1 rounded-lg text-[#584141] hover:bg-white hover:text-[#7d061d] cursor-pointer"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <ChevronRight
                                className={`w-4 h-4 shrink-0 ${
                                  isSelected ? 'text-[#7d061d]' : 'text-[#a38b8e]'
                                }`}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#f3e5e7] text-[11px] text-[#584141]">
                      <div className="flex items-center gap-2 tabular-nums">
                        <span>
                          {loadingUnitsPage ? 'Memuat...' : `${rangeStart}–${rangeEnd} / ${unitTotal}`}
                        </span>
                        <select
                          value={unitPageSize}
                          disabled={loadingUnitsPage}
                          onChange={(e) => {
                            setUnitPageSize(Number(e.target.value) || 10)
                            setUnitPage(1)
                          }}
                          aria-label="Jumlah unit per halaman"
                          className="rounded-lg border border-[#e7cdd2] bg-[#fffafb] px-1.5 py-0.5 text-[11px] font-semibold text-[#251818] cursor-pointer"
                        >
                          <option value={10}>10 / hal</option>
                          <option value={20}>20 / hal</option>
                          <option value={50}>50 / hal</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={loadingUnitsPage || safeUnitPage <= 1}
                          onClick={() => setUnitPage(Math.max(1, safeUnitPage - 1))}
                          aria-label="Halaman sebelumnya"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-1.5 font-bold text-[#251818] tabular-nums">
                          {safeUnitPage} / {unitTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={loadingUnitsPage || safeUnitPage >= unitTotalPages}
                          onClick={() => setUnitPage(Math.min(unitTotalPages, safeUnitPage + 1))}
                          aria-label="Halaman berikutnya"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    </>
                    )}
                  </div>
                  )
                })()}
              </section>

              {/* Kanan (8 cols): Langkah 4, 5, 6 — Unit Banner → Bagian (Node) → Pembahasan & Materi */}
              <section className="lg:col-span-8 lg:sticky lg:top-20 rounded-3xl bg-white p-6 shadow-sm space-y-6">
                {!selectedUnit ? (
                  <div className="py-12 text-center text-xs text-[#584141]">
                    Pilih atau buat Unit di sebelah kiri untuk mengelola Bagian (Node Peta), Pembahasan, dan Materi.
                  </div>
                ) : (
                  <>
                    {/* Preview Banner Warna Unit */}
                    <div
                      className="rounded-2xl p-4 text-white flex flex-wrap items-center justify-between gap-3"
                      style={{ backgroundColor: unitThemeColor }}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/85">
                          <span>
                            {selectedLevel.code}, UNIT {selectedUnit.unitNumber}
                          </span>
                          {!selectedUnit.isActive && (
                            <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">
                              Disembunyikan
                            </span>
                          )}
                        </div>
                        <h3 className="text-base sm:text-lg font-bold truncate">
                          {selectedUnit.title.replace(/^Unit\s*\d+\s*:\s*/i, '')}
                        </h3>
                        {selectedUnit.description && (
                          <p className="text-xs text-white/85">{selectedUnit.description}</p>
                        )}
                      </div>

                      {canEditSelectedUnit ? (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {canEditSelectedLevel && (
                          <>
                            <button
                              type="button"
                              disabled={loadingUnitsPage || selectedUnitPos <= 1}
                              onClick={() => void moveUnitOrder(selectedUnit.id, -1)}
                              title="Geser unit ke atas"
                              className="p-2 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={loadingUnitsPage || selectedUnitPos <= 0 || selectedUnitPos >= levelUnitsCount}
                              onClick={() => void moveUnitOrder(selectedUnit.id, 1)}
                              title="Geser unit ke bawah"
                              className="p-2 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {canEditWholeLang && levels.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const other = levels.find((l) => l.id !== selectedUnit.levelId)
                              setMoveUnitTargetLevelId(other?.id ?? selectedUnit.levelId)
                              setMoveUnitModalOpen(true)
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            Pindah
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditUnit(selectedUnit)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#251818] hover:bg-white/90 px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit &amp; Warna Unit
                        </button>
                      </div>
                      ) : (
                        <span
                          title="Akses hanya lihat (Read Only)"
                          className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Lihat Saja
                        </span>
                      )}
                    </div>

                    {/* Langkah 4: Bagian / Node Peta Belajar */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Star className="w-4 h-4" style={{ color: unitThemeColor }} />
                            <h4 className="text-sm font-bold text-[#251818]">
                              Bagian / Node Peta Belajar
                            </h4>
                            <span className="rounded-full bg-[#faf3f4] px-2.5 py-0.5 text-[11px] font-bold text-[#584141] tabular-nums">
                              {unitSections.length} Node
                            </span>
                          </div>
                          <p className="text-[11px] text-[#584141] mt-0.5">
                            Setiap Bagian tampil sebagai 1 lingkaran Node di peta zigzag aplikasi.
                          </p>
                        </div>

                        {canEditSelectedUnit && (
                          <button type="button" onClick={openNewSection} className={btnPrimary}>
                            <Plus className="w-3.5 h-3.5" />
                            Tambah Bagian (Node)
                          </button>
                        )}
                      </div>

                      {unitSections.length === 0 ? (
                        <div className="rounded-2xl bg-[#fff8f8] px-5 py-6 text-center space-y-2.5">
                          <p className="text-sm font-bold text-[#251818]">
                            Unit ini belum memiliki Bagian (Node Peta).
                          </p>
                          <p className="text-xs text-[#584141]">
                            {canEditSelectedUnit
                              ? 'Tambahkan Bagian pertama untuk memilih ikon node (Bintang, Buku, atau Headphone) agar siap diisi Pembahasan & Materi.'
                              : 'Belum ada bagian pada unit ini.'}
                          </p>
                          {canEditSelectedUnit && (
                            <button type="button" onClick={openNewSection} className={btnSoft}>
                              <Plus className="w-3.5 h-3.5" />
                              Tambah Bagian Pertama
                            </button>
                          )}
                        </div>
                      ) : (() => {
                        const nq = nodeSearch.trim().toLowerCase()
                        const filteredSections = !nq
                          ? unitSections
                          : unitSections.filter((sec, i) => {
                              const idxLabel = `bagian ${i + 1}`
                              const topicMatch = (sec.topics ?? []).some((t) =>
                                t.title.toLowerCase().includes(nq),
                              )
                              return (
                                idxLabel.includes(nq) ||
                                sec.title.toLowerCase().includes(nq) ||
                                (sec.description ?? '').toLowerCase().includes(nq) ||
                                topicMatch
                              )
                            })

                        return (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="relative flex-1 min-w-[200px]">
                              <Search className="w-3.5 h-3.5 text-[#8c7170] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={nodeSearch}
                                onChange={(e) => setNodeSearch(e.target.value)}
                                placeholder="Cari node / bagian / pembahasan..."
                                aria-label="Cari node atau bagian"
                                className="w-full rounded-full bg-[#faf3f4] border border-[#dfbfbe]/80 pl-8 pr-8 py-2 text-xs text-[#251818] placeholder:text-[#8c7170] outline-none transition focus:bg-white focus:border-[#7d061d]/40 focus:ring-2 focus:ring-[#7d061d]/15"
                              />
                              {nodeSearch && (
                                <button
                                  type="button"
                                  onClick={() => setNodeSearch('')}
                                  aria-label="Hapus pencarian node"
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c7170] hover:text-[#7d061d] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {nq && (
                              <span className="text-[11px] font-semibold text-[#584141] tabular-nums">
                                {filteredSections.length}/{unitSections.length} Node
                              </span>
                            )}
                          </div>

                          {filteredSections.length === 0 ? (
                            <div className="rounded-2xl bg-[#faf3f4] px-5 py-6 text-center space-y-2">
                              <p className="text-xs font-semibold text-[#251818]">
                                Tidak ada node/bagian yang cocok dengan &ldquo;{nodeSearch.trim()}&rdquo;.
                              </p>
                              <button
                                type="button"
                                onClick={() => setNodeSearch('')}
                                className={btnSoft}
                              >
                                Reset Pencarian Node
                              </button>
                            </div>
                          ) : (
                        <div className="space-y-2">
                          {filteredSections.map((sec) => {
                            const idx = unitSections.findIndex((item) => item.id === sec.id)
                            const topicCnt = sec.topics?.length ?? sec._count?.topics ?? 0
                            const matCnt = (sec.topics ?? []).reduce(
                              (acc, t) => acc + (t._count?.materials ?? t.materials?.length ?? 0),
                              0,
                            )
                            const isEmptySec = topicCnt === 0 || matCnt === 0

                            return (
                              <div
                                key={sec.id}
                                className={`rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition bg-[#faf3f4]/70 hover:bg-[#faf3f4] ${
                                  !sec.isActive ? 'opacity-65' : ''
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <span
                                    className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 shadow-sm"
                                    style={{ backgroundColor: unitThemeColor }}
                                    title={`Ikon node: ${sec.nodeType}`}
                                  >
                                    {renderSectionNodeIcon(sec.nodeType, 'w-4 h-4')}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-xs font-bold text-[#251818] truncate">
                                        Bagian {idx + 1}: {sec.title}
                                      </p>
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                          !isEmptySec
                                            ? 'bg-[#004441]/10 text-[#004441]'
                                            : 'bg-amber-50 text-amber-800'
                                        }`}
                                      >
                                        {topicCnt === 0
                                          ? 'Kosong — perlu Materi'
                                          : `${topicCnt} Pembahasan • ${matCnt} Materi`}
                                      </span>
                                      {sec.sequentialLock && (
                                        <span
                                          className="inline-flex items-center gap-0.5 text-[10px] text-[#584141]"
                                          title="Kunci berurutan aktif"
                                        >
                                          <Lock className="w-3 h-3" />
                                        </span>
                                      )}
                                      {!sec.isActive && (
                                        <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-700">
                                          Disembunyikan
                                        </span>
                                      )}
                                    </div>
                                    {sec.description && (
                                      <p className="text-[11px] text-[#584141] truncate mt-0.5">
                                        {sec.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <Link
                                    href={`/admin/materials/${encodeURIComponent(selectedUnit.id)}?sectionId=${encodeURIComponent(sec.id)}`}
                                    onClick={() =>
                                      onOpenMaterials?.({
                                        levelId: selectedLevelId,
                                        unitId: selectedUnit.id,
                                        sectionId: sec.id,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#7d061d] hover:bg-[#fff0ef] transition cursor-pointer mr-1"
                                  >
                                    <BookOpen className="w-3 h-3" />
                                    {canEditSelectedUnit ? 'Isi Materi' : 'Lihat Materi'}
                                    <ArrowRight className="w-3 h-3" />
                                  </Link>
                                  {!canEditSelectedUnit && (
                                    <span
                                      title="Akses hanya lihat (Read Only)"
                                      className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0 mr-1"
                                    >
                                      <Lock className="w-3 h-3" />
                                      Lihat Saja
                                    </span>
                                  )}
                                  {canEditSelectedUnit && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => moveSectionOrder(sec, 'up')}
                                        title="Naikkan urutan bagian"
                                        className="p-1.5 rounded-full text-[#584141] hover:bg-white disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === unitSections.length - 1}
                                        onClick={() => moveSectionOrder(sec, 'down')}
                                        title="Turunkan urutan bagian"
                                        className="p-1.5 rounded-full text-[#584141] hover:bg-white disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => toggleSectionActive(sec)}
                                        title={sec.isActive ? 'Sembunyikan bagian' : 'Tampilkan bagian'}
                                        className="p-1.5 rounded-full text-[#584141] hover:bg-white cursor-pointer"
                                      >
                                        {sec.isActive ? (
                                          <Eye className="w-3.5 h-3.5 text-[#004441]" />
                                        ) : (
                                          <EyeOff className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEditSection(sec)}
                                        title="Edit bagian, ikon node, atau pindahkan unit"
                                        className="p-1.5 rounded-full text-[#584141] hover:bg-white cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deleteSection(sec)}
                                        title="Hapus bagian"
                                        className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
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
                        )
                      })()}
                    </div>

                    {/* Stage Arena Game di Unit Ini */}
                    <div className="space-y-3 pt-2 border-t border-[#f3e5e7]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-bold text-[#251818]">
                          <Gamepad2 className="w-4 h-4 text-[#004441]" />
                          Stage Arena Game
                          <span className="rounded-full bg-[#faf3f4] px-2 py-0.5 text-xs font-semibold text-[#584141] tabular-nums">
                            {selectedUnit.stages.length}
                          </span>
                        </span>
                        {canEditSelectedUnit && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={attachStageId}
                            onChange={(e) => setAttachStageId(e.target.value)}
                            className="rounded-full bg-[#faf3f4] px-3.5 py-1.5 text-xs text-[#251818] max-w-[230px] outline-none"
                          >
                            <option value="">+ Pasang stage arena...</option>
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
                        )}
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
                              className="py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#251818] truncate">
                                  Stage #{st.id}: {st.title}
                                </p>
                                <p className="text-[11px] text-[#584141] truncate mt-0.5">
                                  {st.type} • {st.questionCount} soal • Grup:{' '}
                                  {st.groups.join(', ') || 'Semua'}
                                </p>
                              </div>
                              {canEditSelectedUnit && (
                                <button
                                  type="button"
                                  onClick={() => detachStage(st.id)}
                                  title="Lepas stage dari unit ini"
                                  className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer shrink-0"
                                >
                                  <Unlink className="w-3.5 h-3.5" />
                                </button>
                              )}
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

          {/* Tab Ujian Kelulusan Jenjang */}
          {selectedLevel && sectionView === 'exam' && (
            <section className="rounded-3xl bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#251818] flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#7d061d]" />
                    Ujian Kelulusan Level {selectedLevel.code}
                  </h3>
                  <p className="text-xs text-[#584141]">
                    Pelajar wajib mencapai nilai minimum (KKM) pada ujian ini sebelum level berikutnya terbuka.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  {!canEditSelectedLevel && (
                    <span
                      title="Akses hanya lihat (Read Only)"
                      className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                    >
                      <Lock className="w-3 h-3" />
                      Lihat Saja
                    </span>
                  )}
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
                  <fieldset disabled={!canEditSelectedLevel} className="space-y-4 disabled:opacity-80">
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
                      <span>Wajib lulus ujian ini untuk membuka level berikutnya</span>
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

                    {canEditSelectedLevel && (
                      <button type="submit" disabled={examSaving} className={btnPrimary}>
                        <Save className="w-4 h-4" />
                        {examSaving ? 'Menyimpan...' : 'Simpan Pengaturan Ujian'}
                      </button>
                    )}
                  </div>
                  </fieldset>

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
                          disabled={!canEditSelectedLevel}
                          value={examForm.maxAttemptsPerDay}
                          onChange={(e) =>
                            setExamForm({
                              ...examForm,
                              maxAttemptsPerDay: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded-xl bg-white px-3.5 py-2 text-sm text-[#251818] outline-none tabular-nums disabled:opacity-70"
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
                            {canEditSelectedLevel && examForm.selectedWordIds.length > 0 && (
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
                            className="w-full rounded-xl bg-[#faf3f4] px-3 py-1.5 text-xs text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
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
                                    className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs ${
                                      canEditSelectedLevel ? 'cursor-pointer' : 'cursor-default opacity-80'
                                    } ${
                                      checked
                                        ? 'bg-[#fff0ef] text-[#251818] font-semibold'
                                        : 'hover:bg-[#faf5f6] text-[#584141]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      disabled={!canEditSelectedLevel}
                                      checked={checked}
                                      onChange={() => {
                                        if (!canEditSelectedLevel) return
                                        setExamForm((prev) => ({
                                          ...prev,
                                          selectedWordIds: checked
                                            ? prev.selectedWordIds.filter((id) => id !== w.id)
                                            : [...prev.selectedWordIds, w.id],
                                        }))
                                      }}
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
                            {canEditSelectedLevel && examForm.selectedSentenceIds.length > 0 && (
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
                            className="w-full rounded-xl bg-[#faf3f4] px-3 py-1.5 text-xs text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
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
                                    className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-xs ${
                                      canEditSelectedLevel ? 'cursor-pointer' : 'cursor-default opacity-80'
                                    } ${
                                      checked
                                        ? 'bg-[#f5f0ff] text-[#251818] font-semibold'
                                        : 'hover:bg-[#faf5f6] text-[#584141]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      className="mt-0.5"
                                      disabled={!canEditSelectedLevel}
                                      checked={checked}
                                      onChange={() => {
                                        if (!canEditSelectedLevel) return
                                        setExamForm((prev) => ({
                                          ...prev,
                                          selectedSentenceIds: checked
                                            ? prev.selectedSentenceIds.filter((id) => id !== s.id)
                                            : [...prev.selectedSentenceIds, s.id],
                                        }))
                                      }}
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
        title={editingLevelId ? `Edit Level ${levelForm.code}` : 'Tambah Level Baru'}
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
              placeholder="CEFR A1 - Pemula"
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
              <span>Kunci berurutan</span>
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

      {/* Modal Tambah / Edit Unit (+ Pemilih Warna Banner themeColor) */}
      <AdminModal
        open={unitModalOpen}
        title={editingUnitId ? 'Edit Unit & Warna Banner' : 'Tambah Unit Baru'}
        onClose={() => setUnitModalOpen(false)}
      >
        <form onSubmit={saveUnit} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Level Utama *</label>
            <select
              required
              value={unitForm.levelId}
              onChange={(e) => setUnitForm({ ...unitForm, levelId: e.target.value })}
              className={inputCls}
            >
              <option value="">-- Pilih Level --</option>
              {levels.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {formatShortLevelLabel(lv)} — {lv.name}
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
              <label className="text-[11px] font-semibold text-[#584141]">Urutan Tampil</label>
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
            <label className="text-[11px] font-semibold text-[#584141]">Judul Unit *</label>
            <input
              required
              value={unitForm.title}
              onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
              placeholder="Unit 1: Greetings & Introductions"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Deskripsi Singkat</label>
            <input
              value={unitForm.description}
              onChange={(e) => setUnitForm({ ...unitForm, description: e.target.value })}
              placeholder="Salam & Perkenalan"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Catatan Panduan Unit (Ikon Buku)
            </label>
            <textarea
              rows={2}
              value={unitForm.guidebookText}
              onChange={(e) => setUnitForm({ ...unitForm, guidebookText: e.target.value })}
              placeholder="Ringkasan yang muncul saat tombol Panduan Unit dibuka di aplikasi."
              className={inputCls}
            />
          </div>

          {/* Pemilih Warna Banner Sticky Header */}
          <div className="rounded-2xl bg-[#faf3f4] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#251818]">
                <Palette className="w-3.5 h-3.5 text-[#7d061d]" />
                Warna Banner Header Unit
              </span>
              <span
                className="rounded-full px-3 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: unitForm.themeColor }}
              >
                Pratinjau UNIT {unitForm.unitNumber}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {UNIT_THEME_PRESETS.map((preset) => {
                const active = unitForm.themeColor.toLowerCase() === preset.color.toLowerCase()
                return (
                  <button
                    key={preset.color}
                    type="button"
                    onClick={() => setUnitForm({ ...unitForm, themeColor: preset.color })}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      active ? 'bg-white text-[#251818] ring-2 ring-[#7d061d]' : 'bg-white/70 text-[#584141]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: preset.color }}
                    />
                    <span>{preset.label}</span>
                  </button>
                )
              })}
              <label className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#584141] cursor-pointer">
                <input
                  type="color"
                  value={unitForm.themeColor}
                  onChange={(e) => setUnitForm({ ...unitForm, themeColor: e.target.value })}
                  className="w-4 h-4 rounded-full cursor-pointer bg-transparent"
                />
                <span>Kustom</span>
              </label>
            </div>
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

      {/* Modal Tambah / Edit Bagian (Node Peta) */}
      <AdminModal
        open={sectionModalOpen}
        title={editingSectionId ? 'Edit Bagian (Node Peta)' : 'Tambah Bagian (Node Peta)'}
        onClose={() => setSectionModalOpen(false)}
      >
        <form onSubmit={saveSection} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Judul Bagian (Node) *
            </label>
            <input
              required
              value={sectionForm.title}
              onChange={(e) => setSectionForm({ ...sectionForm, title: e.target.value })}
              placeholder="Contoh: Sapaan & Salam Harian"
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Deskripsi Singkat (Opsional)
            </label>
            <input
              value={sectionForm.description}
              onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
              placeholder="Salam pagi, sapaan santai, dan sopan santun."
              className={inputCls}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-[#584141]">
              Ikon Lingkaran Node di Peta Belajar
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {NODE_TYPE_OPTIONS.map((opt) => {
                const active = sectionForm.nodeType === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSectionForm({ ...sectionForm, nodeType: opt.value })}
                    className={`rounded-2xl p-2.5 text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#fff0ef] ring-2 ring-[#7d061d]'
                        : 'bg-[#faf3f4] hover:bg-[#fff0ef]/60'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#251818] inline-flex items-center gap-1.5">
                      {renderSectionNodeIcon(opt.value, 'w-3.5 h-3.5 text-[#7d061d]')}
                      <span>{opt.label}</span>
                    </p>
                    <p className="text-[10px] text-[#584141] mt-0.5">{opt.hint}</p>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Hadiah XP Node</label>
              <input
                type="number"
                min={0}
                max={500}
                value={sectionForm.xpReward}
                onChange={(e) => setSectionForm({ ...sectionForm, xpReward: Number(e.target.value) || 0 })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#584141]">Urutan Node</label>
              <input
                type="number"
                min={1}
                value={sectionForm.sortOrder}
                onChange={(e) => setSectionForm({ ...sectionForm, sortOrder: Number(e.target.value) || 1 })}
                className={inputCls}
              />
            </div>
          </div>

          {editingSectionId && allLanguageUnits.length > 1 && (
            <div className="rounded-2xl bg-[#fff8f8] p-3 space-y-1.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7d061d]">
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Pindahkan ke Unit Lain (jika salah tempat)
              </label>
              <select
                value={sectionForm.unitId}
                onChange={(e) => setSectionForm({ ...sectionForm, unitId: e.target.value })}
                className={inputCls}
              >
                {allLanguageUnits.map((uOpt) => (
                  <option key={uOpt.id} value={uOpt.id}>
                    {uOpt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#251818]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sectionForm.sequentialLock}
                onChange={(e) =>
                  setSectionForm({ ...sectionForm, sequentialLock: e.target.checked })
                }
              />
              <span>Kunci berurutan per bagian</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sectionForm.isActive}
                onChange={(e) => setSectionForm({ ...sectionForm, isActive: e.target.checked })}
              />
              <span>Aktif di Aplikasi</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSectionModalOpen(false)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" disabled={savingSection} className={btnPrimary}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              {savingSection ? 'Menyimpan...' : 'Simpan Bagian'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Modal Pindah Posisi Urutan Unit */}
      <AdminModal
        open={Boolean(jumpUnitState)}
        title={jumpUnitState ? `Pindah Urutan • ${jumpUnitState.title}` : 'Pindah Urutan Unit'}
        subtitle={
          jumpUnitState
            ? `Posisi saat ini: Unit ${jumpUnitState.currentPos}. Ketik nomor posisi baru (1–${Math.max(levelStats.totalUnits, units.length)}) untuk memindahkan langsung.`
            : undefined
        }
        onClose={() => setJumpUnitState(null)}
      >
        <form onSubmit={moveUnitToPosition} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Pindah ke Urutan Nomor (1 – {Math.max(levelStats.totalUnits, units.length)}) *
            </label>
            <input
              type="number"
              required
              autoFocus
              min={1}
              max={Math.max(levelStats.totalUnits, units.length)}
              value={jumpUnitState?.targetPos ?? ''}
              onChange={(e) =>
                setJumpUnitState((prev) => (prev ? { ...prev, targetPos: e.target.value } : null))
              }
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setJumpUnitState(null)} className={btnSoft}>
              Batal
            </button>
            <button type="submit" className={btnPrimary}>
              Pindahkan Sekarang
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Modal Pindahkan Unit ke Level Lain */}
      <AdminModal
        open={moveUnitModalOpen}
        title={selectedUnit ? `Pindahkan Unit: ${selectedUnit.title}` : 'Pindahkan Unit'}
        subtitle="Seluruh Bagian, Pembahasan, Materi, dan Stage Game di dalam unit ini akan ikut berpindah ke Level tujuan."
        onClose={() => setMoveUnitModalOpen(false)}
      >
        <form onSubmit={confirmMoveUnit} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">Level Tujuan *</label>
            <select
              required
              value={moveUnitTargetLevelId}
              onChange={(e) => setMoveUnitTargetLevelId(e.target.value)}
              className={inputCls}
            >
              {levels.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {formatShortLevelLabel(lv)} — {lv.name}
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

      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        languageId={languages.find((l) => l.code === selectedLang)?.id}
        langCode={selectedLang}
        languageName={languages.find((l) => l.code === selectedLang)?.name ?? selectedLang.toUpperCase()}
        defaultScope={selectedLevelId ? 'level' : 'full_language'}
        defaultTargetId={selectedLevelId}
        defaultTargetLabel={selectedLevel ? `${selectedLevel.code} — ${selectedLevel.name}` : undefined}
        onNotify={onNotify}
      />

      <CommentQuickModal
        open={commentOpen}
        onClose={() => setCommentOpen(false)}
        languageId={languages.find((l) => l.code === selectedLang)?.id}
        langCode={selectedLang}
        targetType="language"
        targetId={languages.find((l) => l.code === selectedLang)?.id ?? selectedLang}
        targetLabel={languages.find((l) => l.code === selectedLang)?.name ?? selectedLang.toUpperCase()}
        onNotify={onNotify}
      />
    </div>
  )
}
