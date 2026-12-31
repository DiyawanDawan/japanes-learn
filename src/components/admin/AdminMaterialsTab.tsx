'use client'

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Lock,
  MessageSquarePlus,
  Palette,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CommentQuickModal } from './AdminCommentsPanel'
import { RequestAccessModal } from './AdminCollaboratorsTab'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminModal from './AdminModal'
import AdminPagination from './AdminPagination'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import {
  UNIT_THEME_PRESETS,
  formatShortLevelLabel,
  stripUnitPrefix,
} from './learningPathHelpers'
import type {
  CurriculumUnitRow,
  LanguageLevelRow,
  LanguagePermissions,
  LanguageRow,
  UnitSectionRow,
} from './types'

interface CurriculumUnitDetail extends CurriculumUnitRow {
  sections?: UnitSectionRow[]
}

const inputCls =
  'w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap'
const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export interface MaterialFocusTarget {
  levelId?: string
  unitId?: string
  sectionId?: string
  topicId?: string
}

interface MaterialsTabCache {
  levels: LanguageLevelRow[]
  unitsByLevel: Record<string, CurriculumUnitDetail[]>
}

const materialsTabCache = new Map<string, MaterialsTabCache>()

export default function AdminMaterialsTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  initialFocus,
  onOpenCurriculum,
  onOpenUnitNodes,
  mode = 'curriculum',
}: {
  onNotify: (msg: string, isError?: boolean) => void
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  initialFocus?: MaterialFocusTarget | null
  onOpenCurriculum?: () => void
  onOpenUnitNodes?: (target: { levelId: string; unitId: string }) => void
  mode?: 'curriculum' | 'materials'
}) {
  const confirm = useAdminConfirm()
  const cached = materialsTabCache.get(selectedLang)
  const initialLvl = initialFocus?.levelId ?? cached?.levels[0]?.id ?? ''
  const initialUnits = initialLvl ? (cached?.unitsByLevel[initialLvl] ?? []) : []

  const [loading, setLoading] = useState(!cached || cached.levels.length === 0)
  const [levels, setLevels] = useState<LanguageLevelRow[]>(() => cached?.levels ?? [])
  const [selectedLevelId, setSelectedLevelId] = useState<string>(initialLvl)
  const [units, setUnits] = useState<CurriculumUnitDetail[]>(initialUnits)
  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [commentTarget, setCommentTarget] = useState<{
    targetType: 'language' | 'unit'
    targetId: string
    targetLabel: string
  } | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [unitSearch, setUnitSearch] = useState('')
  const [debouncedUnitSearch, setDebouncedUnitSearch] = useState('')
  const [unitPage, setUnitPage] = useState(1)
  const [unitPageSize, setUnitPageSize] = useState(10)
  const [unitTotal, setUnitTotal] = useState(0)
  const [unitTotalPages, setUnitTotalPages] = useState(1)
  const [totalUnitsInLevel, setTotalUnitsInLevel] = useState(0)
  const [loadingUnits, setLoadingUnits] = useState(false)
  const [jumpUnitState, setJumpUnitState] = useState<{
    id: string
    title: string
    currentPos: number
    targetPos: string
  } | null>(null)
  const [draggingUnitId, setDraggingUnitId] = useState<string | null>(null)
  const [dragOverUnitId, setDragOverUnitId] = useState<string | null>(null)

  const [unitModalOpen, setUnitModalOpen] = useState(false)
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null)
  const [savingUnit, setSavingUnit] = useState(false)
  const [togglingUnitId, setTogglingUnitId] = useState<string | null>(null)
  const [deletingUnitId, setDeletingUnitId] = useState<string | null>(null)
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

  useEffect(() => {
    if (initialFocus?.levelId) setSelectedLevelId(initialFocus.levelId)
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

  const loadLevels = useCallback(async () => {
    const hasCache = (materialsTabCache.get(selectedLang)?.levels.length ?? 0) > 0
    if (!hasCache) setLoading(true)
    try {
      const lvRes = await fetch(
        `/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`,
      ).then((r) => r.json())
      const prevCache = materialsTabCache.get(selectedLang) ?? {
        levels: [],
        unitsByLevel: {},
      }
      if (lvRes.ok) {
        const list: LanguageLevelRow[] = lvRes.data ?? []
        setLevels(list)
        prevCache.levels = list
        setSelectedLevelId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : (list[0]?.id ?? ''),
        )
      } else {
        onNotify(lvRes.message || 'Gagal memuat level kurikulum.', true)
      }
      materialsTabCache.set(selectedLang, prevCache)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [onNotify, selectedLang])

  const loadUnitsReqSeqRef = useRef(0)

  const loadUnits = useCallback(async () => {
    if (!selectedLevelId) {
      setUnits([])
      setUnitTotal(0)
      setUnitTotalPages(1)
      setTotalUnitsInLevel(0)
      return
    }
    const seq = ++loadUnitsReqSeqRef.current
    setLoadingUnits(true)
    try {
      const params = new URLSearchParams({
        lang: selectedLang,
        levelId: selectedLevelId,
        page: String(unitPage),
        limit: String(unitPageSize),
      })
      if (debouncedUnitSearch) params.set('q', debouncedUnitSearch)

      const cuRes = await fetch(`/api/admin/curriculum-units?${params.toString()}`).then((r) =>
        r.json(),
      )
      if (seq !== loadUnitsReqSeqRef.current) return
      if (cuRes.ok) {
        const list: CurriculumUnitDetail[] = cuRes.data ?? []
        setUnits(list)
        setUnitTotal(Number(cuRes.total ?? list.length))
        setUnitTotalPages(Math.max(1, Number(cuRes.totalPages ?? 1)))
        setTotalUnitsInLevel(Number(cuRes.stats?.totalUnits ?? cuRes.total ?? list.length))
        if (typeof cuRes.page === 'number' && cuRes.page !== unitPage) {
          setUnitPage(cuRes.page)
        }
        if (cuRes.permissions) setLangPermissions(cuRes.permissions)
        if (!debouncedUnitSearch && unitPage === 1) {
          const nextCache: MaterialsTabCache = materialsTabCache.get(selectedLang) ?? {
            levels: [],
            unitsByLevel: {},
          }
          nextCache.unitsByLevel[selectedLevelId] = list
          materialsTabCache.set(selectedLang, nextCache)
        }
      }
    } catch {
      if (seq === loadUnitsReqSeqRef.current) {
        onNotify('Gagal memuat daftar unit.', true)
      }
    } finally {
      if (seq === loadUnitsReqSeqRef.current) {
        setLoadingUnits(false)
      }
    }
  }, [onNotify, selectedLang, selectedLevelId, unitPage, unitPageSize, debouncedUnitSearch])

  useEffect(() => {
    loadLevels()
  }, [loadLevels])

  useEffect(() => {
    loadUnits()
  }, [loadUnits])

  const selectedLevel = levels.find((l) => l.id === selectedLevelId) ?? null
  const canEditWholeLang = langPermissions
    ? langPermissions.canEditLanguage ||
      Boolean(selectedLevelId && langPermissions.editableLevelIds?.includes(selectedLevelId))
    : false
  const canEditUnitRow = (unitId: string) =>
    Boolean(
      langPermissions &&
        (canEditWholeLang || langPermissions.editableUnitIds.includes(unitId)),
    )
  const activeLanguageObj = languages.find((l) => l.code === selectedLang) ?? null

  const reorderInFlightRef = useRef(false)

  const sendMoveUnitRequest = async (
    unitId: string,
    payload: { delta?: number; targetPosition?: number },
  ) => {
    if (reorderInFlightRef.current) return
    reorderInFlightRef.current = true
    setLoadingUnits(true)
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
      if (newPos > 0) {
        const nextPage = Math.floor((newPos - 1) / unitPageSize) + 1
        if (nextPage !== unitPage) {
          setUnitPage(nextPage)
        } else {
          await loadUnits()
        }
      } else {
        await loadUnits()
      }
      onNotify('Urutan unit diperbarui.')
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      reorderInFlightRef.current = false
      setLoadingUnits(false)
    }
  }

  const moveUnitOrder = async (unitId: string, dir: -1 | 1) => {
    await sendMoveUnitRequest(unitId, { delta: dir })
  }

  const moveUnitToPosition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!jumpUnitState) return
    const maxPos = Math.max(totalUnitsInLevel, units.length)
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

  const openNewUnit = () => {
    const nextNum = Math.max(totalUnitsInLevel, units.length) + 1
    const defaultColor = UNIT_THEME_PRESETS[totalUnitsInLevel % UNIT_THEME_PRESETS.length].color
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
    setSavingUnit(true)
    try {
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
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        onNotify(json?.message || 'Gagal menyimpan unit.', true)
        return
      }
      const movedLevel = Boolean(editingUnitId && unitForm.levelId !== selectedLevelId)
      const cache = materialsTabCache.get(selectedLang)
      if (cache) {
        if (selectedLevelId) delete cache.unitsByLevel[selectedLevelId]
        delete cache.unitsByLevel[unitForm.levelId]
      }
      setUnitModalOpen(false)
      onNotify(
        movedLevel
          ? 'Unit berhasil dipindahkan ke level lain.'
          : editingUnitId
            ? 'Unit diperbarui.'
            : 'Unit baru ditambahkan.',
      )
      if (unitForm.levelId !== selectedLevelId) {
        setSelectedLevelId(unitForm.levelId)
      } else {
        await loadUnits()
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSavingUnit(false)
    }
  }

  const toggleUnitActive = async (u: CurriculumUnitDetail) => {
    const nextActive = !u.isActive
    setTogglingUnitId(u.id)
    try {
      const res = await fetch('/api/admin/curriculum-units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, isActive: nextActive }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        onNotify(json?.message || 'Gagal mengubah status unit.', true)
        return
      }
      setUnits((prev) => {
        const next = prev.map((item) =>
          item.id === u.id ? { ...item, isActive: nextActive } : item,
        )
        const cache = materialsTabCache.get(selectedLang)
        if (cache && selectedLevelId) cache.unitsByLevel[selectedLevelId] = next
        return next
      })
      onNotify(nextActive ? 'Unit diaktifkan.' : 'Unit dinonaktifkan.')
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setTogglingUnitId(null)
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
    setDeletingUnitId(u.id)
    try {
      const res = await fetch(`/api/admin/curriculum-units?id=${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        onNotify(json?.message || 'Gagal menghapus unit.', true)
        return
      }
      setUnits((prev) => {
        const next = prev.filter((item) => item.id !== u.id)
        const cache = materialsTabCache.get(selectedLang)
        if (cache && selectedLevelId) cache.unitsByLevel[selectedLevelId] = next
        return next
      })
      onNotify('Unit dihapus.')
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setDeletingUnitId(null)
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <JapanLoading
          message={
            mode === 'curriculum'
              ? 'Memuat daftar unit kurikulum...'
              : 'Memuat daftar unit materi belajar...'
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">
            {mode === 'curriculum' ? 'Kurikulum' : 'Materi Belajar'}
          </h2>
          <p className="text-xs text-[#584141]">
            {mode === 'curriculum' ? (
              <>
                Susun daftar unit per level (urutkan, tambah, edit, atau aktif/nonaktifkan). Klik{' '}
                <strong>Lihat Node</strong> untuk mengelola Bagian/Node &amp; Materi unit tersebut.
              </>
            ) : (
              <>
                Pilih bahasa dan level, lalu klik <strong>Detail Materi</strong> pada unit untuk mengelola bagian, pembahasan, dan daftar materinya.
              </>
            )}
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
              <BookOpen className="w-3.5 h-3.5 text-[#7d061d]" />
              {mode === 'curriculum' ? 'Kelola Bagian & Materi' : 'Atur Struktur Kurikulum'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Level Pills */}
      {levels.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <div className="mx-auto w-11 h-11 rounded-full bg-[#fff0ef] flex items-center justify-center text-[#7d061d]">
            <Layers className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#251818]">
            Bahasa ini belum punya Level &amp; Unit Kurikulum.
          </p>
          <p className="text-xs text-[#584141]">
            {mode === 'curriculum'
              ? 'Buat Level terlebih dahulu di tab Materi Belajar (Struktur Level & Bagian) untuk mulai menyusun unit.'
              : 'Buat Level, Unit, dan Bagian terlebih dahulu di menu Kurikulum sebelum mengisi materi.'}
          </p>
          {onOpenCurriculum && (
            <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
              {mode === 'curriculum' ? 'Buat Level di Materi Belajar →' : 'Buka Menu Kurikulum →'}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {levels.map((lv) => {
              const selected = lv.id === selectedLevelId
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setSelectedLevelId(lv.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? 'bg-[#7d061d] text-white shadow-sm'
                      : 'bg-white text-[#584141] hover:bg-[#fff0ef] shadow-sm'
                  }`}
                >
                  <span>{formatShortLevelLabel(lv)}</span>
                </button>
              )
            })}
          </div>

          {langPermissions && !langPermissions.canEditLanguage && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                <strong>
                  {langPermissions.isCollaborator ? 'Akses Kolaborator Terbatas' : 'Mode Lihat Saja'}
                </strong>{' '}
                —{' '}
                {langPermissions.isCollaborator
                  ? 'Anda hanya dapat mengedit Unit / Bagian / Pembahasan yang diizinkan pemilik bahasa.'
                  : 'Anda sedang melihat kurikulum milik guru lain. Anda dapat memberikan saran atau laporan kesalahan.'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRequestAccessOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
                >
                  Minta Akses Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCommentTarget({
                      targetType: 'language',
                      targetId: activeLanguageObj?.id ?? selectedLang,
                      targetLabel: activeLanguageObj?.name ?? selectedLang.toUpperCase(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#7d061d] border border-amber-200 hover:bg-[#fff0ef] cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Beri Komentar / Saran
                </button>
              </div>
            </div>
          )}

          {!loadingUnits && totalUnitsInLevel === 0 && !debouncedUnitSearch ? (
            <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
              <p className="text-sm font-bold text-[#251818]">
                Belum ada Unit di level {selectedLevel?.code ?? 'terpilih'}.
              </p>
              <p className="text-xs text-[#584141]">
                {canEditWholeLang
                  ? 'Tambahkan unit belajar baru langsung di sini atau atur Bagian & Materinya.'
                  : 'Belum ada unit yang tersedia pada level ini.'}
              </p>
              {canEditWholeLang && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button type="button" onClick={openNewUnit} className={btnPrimary}>
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Unit
                  </button>
                  {onOpenCurriculum && (
                    <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
                      {mode === 'curriculum'
                        ? 'Kelola Bagian & Materi →'
                        : 'Buat Unit di Kurikulum →'}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (() => {
            const q = debouncedUnitSearch
            const canReorderUnits = canEditWholeLang && totalUnitsInLevel > 1 && !q
            const safeUnitPage = Math.min(unitPage, unitTotalPages)

            return (
            <div className="space-y-3">
            <div className="rounded-3xl bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-[#f3e5e7] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#7d061d]" />
                  <h3 className="text-sm font-bold text-[#251818]">
                    Daftar Unit • {selectedLevel?.code ?? ''}
                  </h3>
                  <span className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d] tabular-nums">
                    {q ? `${unitTotal}/${totalUnitsInLevel} Unit` : `${totalUnitsInLevel} Unit`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[#8c7170] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={unitSearch}
                      onChange={(e) => setUnitSearch(e.target.value)}
                      placeholder="Cari unit, bagian, atau pembahasan..."
                      aria-label="Cari unit materi belajar"
                      className="w-full rounded-full bg-[#faf3f4] pl-8 pr-8 py-1.5 text-xs text-[#251818] placeholder:text-[#8c7170] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/20"
                    />
                    {unitSearch && (
                      <button
                        type="button"
                        onClick={() => setUnitSearch('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c7170] hover:text-[#7d061d] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {canReorderUnits && (
                    <p className="text-[11px] text-[#584141] hidden xl:block">
                      Seret, pakai panah, atau klik badge <strong>U#</strong> untuk pindah urutan langsung.
                    </p>
                  )}
                  {canEditWholeLang && (
                    <button type="button" onClick={openNewUnit} className={btnPrimary}>
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Unit
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf3f4] text-[#584141] text-[11px] font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 w-24">Urut</th>
                      <th className="px-4 py-3">Unit</th>
                      <th className="px-4 py-3">Bagian &amp; Pembahasan</th>
                      <th className="px-4 py-3">Total Materi</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3e5e7]">
                    {units.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-10 text-center space-y-2">
                          <p className="text-xs font-semibold text-[#251818]">
                            {loadingUnits
                              ? 'Memuat daftar unit...'
                              : `Tidak ada unit yang cocok dengan "${unitSearch.trim()}".`}
                          </p>
                          {!loadingUnits && unitSearch && (
                            <button
                              type="button"
                              onClick={() => setUnitSearch('')}
                              className={btnSoft}
                            >
                              Reset Pencarian
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                    units.map((u, pageIdx) => {
                      const globalPos = q
                        ? u.unitNumber
                        : (safeUnitPage - 1) * unitPageSize + pageIdx + 1
                      const uColor = u.themeColor || u.accentColor || '#7d061d'
                      const secs = u.sections ?? []
                      const topicCnt = secs.reduce(
                        (sum, s) => sum + (s._count?.topics ?? s.topics?.length ?? 0),
                        0,
                      )
                      const matCnt = secs.reduce(
                        (sum, s) =>
                          sum +
                          (s.topics ?? []).reduce(
                            (ts, t) => ts + (t._count?.materials ?? t.materials?.length ?? 0),
                            0,
                          ),
                        0,
                      )
                      const isDragging = draggingUnitId === u.id
                      const isDragOver = dragOverUnitId === u.id && draggingUnitId !== u.id

                      return (
                        <tr
                          key={u.id}
                          draggable={canReorderUnits}
                          onDragStart={(e) => {
                            if (!canReorderUnits) return
                            setDraggingUnitId(u.id)
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('text/plain', u.id)
                          }}
                          onDragOver={(e) => {
                            if (!canReorderUnits || !draggingUnitId || draggingUnitId === u.id) return
                            e.preventDefault()
                            e.dataTransfer.dropEffect = 'move'
                            if (dragOverUnitId !== u.id) setDragOverUnitId(u.id)
                          }}
                          onDragLeave={() => {
                            if (dragOverUnitId === u.id) setDragOverUnitId(null)
                          }}
                          onDrop={(e) => {
                            if (!canReorderUnits) return
                            e.preventDefault()
                            void handleDropUnit(u.id)
                          }}
                          onDragEnd={() => {
                            setDraggingUnitId(null)
                            setDragOverUnitId(null)
                          }}
                          className={`transition hover:bg-[#fff8f8] ${
                            isDragging ? 'opacity-45' : ''
                          } ${isDragOver ? 'bg-[#fff0ef]' : ''} ${
                            !u.isActive ? 'opacity-70' : ''
                          }`}
                        >
                          <td className="px-4 py-3.5 align-middle">
                            <div className="flex items-center gap-1">
                              {canReorderUnits && (
                                <span
                                  title="Seret untuk mengurutkan unit"
                                  className="text-[#a38b8e] hover:text-[#7d061d] cursor-grab active:cursor-grabbing"
                                >
                                  <GripVertical className="w-4 h-4" />
                                </span>
                              )}
                              {canEditWholeLang && totalUnitsInLevel > 1 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setJumpUnitState({
                                      id: u.id,
                                      title: stripUnitPrefix(u.title),
                                      currentPos: globalPos,
                                      targetPos: String(globalPos),
                                    })
                                  }
                                  title={`Klik untuk pindah langsung ke urutan 1–${totalUnitsInLevel}`}
                                  className="inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-full text-[11px] font-bold text-white tabular-nums hover:ring-2 hover:ring-offset-1 hover:ring-[#7d061d] transition cursor-pointer"
                                  style={{ backgroundColor: uColor }}
                                >
                                  U{globalPos}
                                </button>
                              ) : (
                                <span
                                  className="inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-full text-[11px] font-bold text-white tabular-nums"
                                  style={{ backgroundColor: uColor }}
                                >
                                  U{globalPos}
                                </span>
                              )}
                              {canReorderUnits && (
                                <div className="flex items-center ml-0.5">
                                  <button
                                    type="button"
                                    disabled={loadingUnits || globalPos <= 1}
                                    onClick={() => void moveUnitOrder(u.id, -1)}
                                    title="Naikkan urutan unit"
                                    className="p-0.5 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={loadingUnits || globalPos >= totalUnitsInLevel}
                                    onClick={() => void moveUnitOrder(u.id, 1)}
                                    title="Turunkan urutan unit"
                                    className="p-0.5 rounded-full text-[#584141] hover:bg-[#fff0ef] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-middle">
                            <p className="text-sm font-bold text-[#251818]">
                              {stripUnitPrefix(u.title)}
                            </p>
                            {u.description && (
                              <p className="text-[11px] text-[#584141] line-clamp-1 mt-0.5">
                                {u.description}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 align-middle tabular-nums">
                            <span className="font-semibold text-[#251818]">
                              {secs.length} Bagian
                            </span>
                            <span className="text-[#584141]"> • {topicCnt} Pembahasan</span>
                          </td>

                          <td className="px-4 py-3.5 align-middle tabular-nums">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                matCnt > 0
                                  ? 'bg-[#e6f3f2] text-[#004441]'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {matCnt > 0 ? `${matCnt} Materi` : 'Kosong'}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 align-middle">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                u.isActive
                                  ? 'bg-[#004441]/10 text-[#004441]'
                                  : 'bg-gray-200 text-gray-700'
                              }`}
                            >
                              {u.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 align-middle text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canEditUnitRow(u.id) && (
                                <>
                                  <button
                                    type="button"
                                    disabled={togglingUnitId === u.id}
                                    onClick={() => void toggleUnitActive(u)}
                                    title={u.isActive ? 'Nonaktifkan unit' : 'Aktifkan unit'}
                                    aria-label={u.isActive ? 'Nonaktifkan unit' : 'Aktifkan unit'}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] disabled:opacity-40 transition cursor-pointer"
                                  >
                                    {u.isActive ? (
                                      <Eye className="w-3.5 h-3.5" />
                                    ) : (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditUnit(u)}
                                    title="Edit unit"
                                    aria-label="Edit unit"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] transition cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              {!canEditUnitRow(u.id) && (
                                <span
                                  title="Akses hanya lihat (Read Only)"
                                  className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
                                >
                                  <Lock className="w-3 h-3" />
                                  Lihat Saja
                                </span>
                              )}
                              {canEditWholeLang && (
                                <button
                                  type="button"
                                  disabled={deletingUnitId === u.id}
                                  onClick={() => void deleteUnit(u)}
                                  title="Hapus unit"
                                  aria-label="Hapus unit"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40 transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setCommentTarget({
                                    targetType: 'unit',
                                    targetId: u.id,
                                    targetLabel: stripUnitPrefix(u.title),
                                  })
                                }
                                title="Beri komentar atau saran untuk unit ini"
                                aria-label="Beri komentar atau saran untuk unit ini"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef] hover:text-[#7d061d] transition cursor-pointer"
                              >
                                <MessageSquarePlus className="w-3.5 h-3.5" />
                              </button>
                              {mode === 'curriculum' && onOpenUnitNodes ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenUnitNodes({
                                      levelId: selectedLevelId,
                                      unitId: u.id,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#9e2431] transition whitespace-nowrap cursor-pointer"
                                >
                                  Lihat Node
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <Link
                                  href={`/admin/materials/${encodeURIComponent(u.id)}`}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#9e2431] transition whitespace-nowrap"
                                >
                                  {canEditUnitRow(u.id) ? 'Detail Materi' : 'Lihat Materi'}
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    }))}
                  </tbody>
                </table>
              </div>
            </div>
            {unitTotal > 0 && (
              <AdminPagination
                page={safeUnitPage}
                totalPages={unitTotalPages}
                total={unitTotal}
                limit={unitPageSize}
                loading={loadingUnits}
                onPageChange={(next) => setUnitPage(Math.max(1, Math.min(unitTotalPages, next)))}
                onLimitChange={(next) => {
                  setUnitPageSize(next)
                  setUnitPage(1)
                }}
              />
            )}
            </div>
            )
          })()}
        </>
      )}

      {/* Modal Pindah Posisi Urutan Unit (untuk 100+ unit tanpa klik panah berkali-kali) */}
      <AdminModal
        open={Boolean(jumpUnitState)}
        title={jumpUnitState ? `Pindah Urutan • ${jumpUnitState.title}` : 'Pindah Urutan Unit'}
        subtitle={
          jumpUnitState
            ? `Posisi saat ini: Unit ${jumpUnitState.currentPos}. Ketik nomor posisi baru (1–${Math.max(totalUnitsInLevel, units.length)}) untuk memindahkan langsung.`
            : undefined
        }
        onClose={() => setJumpUnitState(null)}
      >
        <form onSubmit={moveUnitToPosition} className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-[#584141]">
              Pindah ke Urutan Nomor (1 – {Math.max(totalUnitsInLevel, units.length)}) *
            </label>
            <input
              type="number"
              required
              autoFocus
              min={1}
              max={Math.max(totalUnitsInLevel, units.length)}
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

      {/* Modal Tambah / Edit Unit */}
      <AdminModal
        open={unitModalOpen}
        title={editingUnitId ? 'Edit Unit & Warna Banner' : 'Tambah Unit Baru'}
        onClose={() => {
          if (!savingUnit) setUnitModalOpen(false)
        }}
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
            {editingUnitId && canEditWholeLang ? (
              <button
                type="button"
                onClick={() => {
                  const u = units.find((x) => x.id === editingUnitId)
                  setUnitModalOpen(false)
                  if (u) void deleteUnit(u)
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
              <button
                type="button"
                disabled={savingUnit}
                onClick={() => setUnitModalOpen(false)}
                className={btnSoft}
              >
                Batal
              </button>
              <button type="submit" disabled={savingUnit} className={btnPrimary}>
                {savingUnit ? 'Menyimpan...' : editingUnitId ? 'Simpan Perubahan' : 'Buat Unit'}
              </button>
            </div>
          </div>
        </form>
      </AdminModal>

      <CommentQuickModal
        open={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        languageId={activeLanguageObj?.id}
        langCode={selectedLang}
        targetType={commentTarget?.targetType ?? 'language'}
        targetId={commentTarget?.targetId ?? selectedLang}
        targetLabel={commentTarget?.targetLabel ?? selectedLang.toUpperCase()}
        onNotify={onNotify}
      />
      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        languageId={activeLanguageObj?.id}
        langCode={selectedLang}
        languageName={activeLanguageObj?.name ?? selectedLang.toUpperCase()}
        defaultScope={selectedLevelId ? 'level' : 'full_language'}
        defaultTargetId={selectedLevelId}
        defaultTargetLabel={selectedLevel ? `${selectedLevel.code} — ${selectedLevel.name}` : undefined}
        onNotify={onNotify}
      />
    </div>
  )
}
