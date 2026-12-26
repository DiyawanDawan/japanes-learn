'use client'

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  GripVertical,
  Layers,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import AdminSectionTopicsPanel, { type SectionOption } from './AdminSectionTopicsPanel'
import type { TopicOption } from './AdminTopicMaterialsPanel'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import {
  formatShortLevelLabel,
  formatUnitTitleForList,
  renderSectionNodeIcon,
  renumberUnitTitle,
  stripUnitPrefix,
} from './learningPathHelpers'
import type {
  CurriculumUnitRow,
  LanguageLevelRow,
  LanguageRow,
  UnitSectionRow,
} from './types'

interface CurriculumUnitDetail extends CurriculumUnitRow {
  sections?: UnitSectionRow[]
}

const btnSoft =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#251818] transition hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap'

export interface MaterialFocusTarget {
  levelId?: string
  unitId?: string
  sectionId?: string
}

export default function AdminMaterialsTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  initialFocus,
  onOpenCurriculum,
}: {
  onNotify: (msg: string, isError?: boolean) => void
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  initialFocus?: MaterialFocusTarget | null
  onOpenCurriculum?: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [levels, setLevels] = useState<LanguageLevelRow[]>([])
  const [selectedLevelId, setSelectedLevelId] = useState<string>(initialFocus?.levelId ?? '')
  const [units, setUnits] = useState<CurriculumUnitDetail[]>([])
  const [selectedUnitId, setSelectedUnitId] = useState<string>(initialFocus?.unitId ?? '')
  const [selectedSectionId, setSelectedSectionId] = useState<string>(initialFocus?.sectionId ?? '')
  const [allSections, setAllSections] = useState<UnitSectionRow[]>([])
  const [draggingUnitId, setDraggingUnitId] = useState<string | null>(null)
  const [dragOverUnitId, setDragOverUnitId] = useState<string | null>(null)

  useEffect(() => {
    if (initialFocus?.levelId) setSelectedLevelId(initialFocus.levelId)
    if (initialFocus?.unitId) setSelectedUnitId(initialFocus.unitId)
    if (initialFocus?.sectionId) setSelectedSectionId(initialFocus.sectionId)
  }, [initialFocus])

  const loadLevels = useCallback(async () => {
    setLoading(true)
    try {
      const [lvRes, secRes] = await Promise.all([
        fetch(`/api/admin/language-levels?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/admin/unit-sections?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
          r.json(),
        ),
      ])
      if (lvRes.ok) {
        const list: LanguageLevelRow[] = lvRes.data ?? []
        setLevels(list)
        setSelectedLevelId((prev) =>
          prev && list.some((l) => l.id === prev) ? prev : (list[0]?.id ?? ''),
        )
      } else {
        onNotify(lvRes.message || 'Gagal memuat level kurikulum.', true)
      }
      if (secRes.ok) {
        setAllSections(secRes.data ?? [])
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setLoading(false)
    }
  }, [onNotify, selectedLang])

  const loadUnits = useCallback(async () => {
    if (!selectedLevelId) {
      setUnits([])
      setSelectedUnitId('')
      setSelectedSectionId('')
      return
    }
    try {
      const [cuRes, secRes] = await Promise.all([
        fetch(
          `/api/admin/curriculum-units?lang=${encodeURIComponent(selectedLang)}&levelId=${encodeURIComponent(selectedLevelId)}`,
        ).then((r) => r.json()),
        fetch(`/api/admin/unit-sections?lang=${encodeURIComponent(selectedLang)}`).then((r) =>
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
      if (secRes.ok) {
        setAllSections(secRes.data ?? [])
      }
    } catch {
      onNotify('Gagal memuat unit dan bagian.', true)
    }
  }, [onNotify, selectedLang, selectedLevelId])

  useEffect(() => {
    loadLevels()
  }, [loadLevels])

  useEffect(() => {
    loadUnits()
  }, [loadUnits])

  const selectedLevel = levels.find((l) => l.id === selectedLevelId) ?? null
  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? null

  const reorderUnitsByIds = async (orderedIds: string[]) => {
    if (orderedIds.length === 0) return
    const previous = units
    const byId = new Map(units.map((u) => [u.id, u] as const))
    const reordered = orderedIds
      .map((id, idx) => {
        const u = byId.get(id)
        const nextNum = idx + 1
        return u
          ? {
              ...u,
              sortOrder: nextNum,
              unitNumber: nextNum,
              title: renumberUnitTitle(u.title, nextNum),
            }
          : null
      })
      .filter((u): u is CurriculumUnitDetail => u !== null)
    if (reordered.length !== units.length) return

    setUnits(reordered)
    try {
      const res = await fetch('/api/admin/curriculum-units', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderedIds[0],
          action: 'reorderUnits',
          orderedIds,
        }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setUnits(previous)
        onNotify(json?.message || 'Gagal memperbarui urutan unit.', true)
        return
      }
      onNotify('Urutan unit diperbarui.')
    } catch {
      setUnits(previous)
      onNotify('Gagal terhubung ke server.', true)
    }
  }

  const moveUnitOrder = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= units.length) return
    const next = [...units]
    const [moved] = next.splice(idx, 1)
    next.splice(target, 0, moved)
    await reorderUnitsByIds(next.map((u) => u.id))
  }

  const handleDropUnit = async (targetUnitId: string) => {
    const sourceId = draggingUnitId
    setDraggingUnitId(null)
    setDragOverUnitId(null)
    if (!sourceId || sourceId === targetUnitId) return
    const fromIdx = units.findIndex((u) => u.id === sourceId)
    const toIdx = units.findIndex((u) => u.id === targetUnitId)
    if (fromIdx === -1 || toIdx === -1) return
    const next = [...units]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    await reorderUnitsByIds(next.map((u) => u.id))
  }

  useEffect(() => {
    const secs = selectedUnit?.sections ?? []
    setSelectedSectionId((prev) =>
      prev && secs.some((s) => s.id === prev) ? prev : (secs[0]?.id ?? ''),
    )
  }, [selectedUnit])

  const selectedSection =
    (selectedUnit?.sections ?? []).find((s) => s.id === selectedSectionId) ?? null

  const unitTitleById = new Map<string, string>(
    levels.flatMap((l) => (l.units ?? []).map((u) => [u.id, `${l.code} • ${u.title}`] as const)),
  )
  const availableSectionsForMove: SectionOption[] = allSections.map((s) => ({
    id: s.id,
    title: s.title,
    unitLabel: unitTitleById.get(s.unitId),
  }))
  const availableTopicsForMove: TopicOption[] = allSections.flatMap((s) =>
    (s.topics ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      sectionLabel: `${unitTitleById.get(s.unitId) ?? 'Unit'} › ${s.title}`,
    })),
  )

  if (loading) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <JapanLoading message="Memuat daftar materi belajar..." />
      </div>
    )
  }

  const unitThemeColor = selectedUnit?.themeColor || selectedUnit?.accentColor || '#7d061d'

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#251818]">Materi Belajar</h2>
          <p className="text-xs text-[#584141]">
            Isi Pembahasan (Segmen Ring), jenis latihan, dan banyak Materi pada tiap Bagian.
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
              Atur Struktur Kurikulum
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Level Pills */}
      {levels.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <div className="mx-auto w-11 h-11 rounded-full bg-[#fff0ef] flex items-center justify-center text-[#7d061d]">
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#251818]">
            Bahasa ini belum punya Level &amp; Unit Kurikulum.
          </p>
          <p className="text-xs text-[#584141]">
            Buat Level, Unit, dan Bagian terlebih dahulu di menu Kurikulum sebelum mengisi materi.
          </p>
          {onOpenCurriculum && (
            <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
              Buka Menu Kurikulum →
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

          {units.length === 0 ? (
            <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-2.5">
              <p className="text-sm font-bold text-[#251818]">
                Belum ada Unit di level {selectedLevel?.code ?? 'terpilih'}.
              </p>
              <p className="text-xs text-[#584141]">
                Tambahkan Unit dan Bagian di menu Kurikulum terlebih dahulu.
              </p>
              {onOpenCurriculum && (
                <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
                  Buat Unit di Kurikulum →
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Kiri (4 cols): Pilih Unit & Bagian */}
              <aside className="lg:col-span-4 rounded-3xl bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#251818]">
                    Pilih Unit &amp; Bagian
                  </h3>
                  <span className="text-[11px] font-semibold text-[#584141] tabular-nums">
                    {units.length} Unit
                  </span>
                </div>

                <div className="space-y-3">
                  {units.map((u, uIdx) => {
                    const uColor = u.themeColor || u.accentColor || '#7d061d'
                    const secs = u.sections ?? []
                    const isUnitActive = u.id === selectedUnitId
                    const isDragging = draggingUnitId === u.id
                    const isDragOver = dragOverUnitId === u.id && draggingUnitId !== u.id

                    return (
                      <div
                        key={u.id}
                        draggable={units.length > 1}
                        onDragStart={(e) => {
                          setDraggingUnitId(u.id)
                          e.dataTransfer.effectAllowed = 'move'
                          e.dataTransfer.setData('text/plain', u.id)
                        }}
                        onDragOver={(e) => {
                          if (!draggingUnitId || draggingUnitId === u.id) return
                          e.preventDefault()
                          e.dataTransfer.dropEffect = 'move'
                          if (dragOverUnitId !== u.id) setDragOverUnitId(u.id)
                        }}
                        onDragLeave={() => {
                          if (dragOverUnitId === u.id) setDragOverUnitId(null)
                        }}
                        onDrop={(e) => {
                          e.preventDefault()
                          void handleDropUnit(u.id)
                        }}
                        onDragEnd={() => {
                          setDraggingUnitId(null)
                          setDragOverUnitId(null)
                        }}
                        className={`rounded-2xl p-3 space-y-2 transition ${
                          isUnitActive ? 'bg-[#faf3f4]' : 'bg-[#faf3f4]/45'
                        } ${isDragging ? 'opacity-45' : ''} ${
                          isDragOver ? 'ring-2 ring-[#7d061d]/60 bg-[#fff0ef]/80' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {units.length > 1 && (
                            <span
                              title="Seret untuk mengurutkan unit"
                              className="text-[#a38b8e] hover:text-[#7d061d] cursor-grab active:cursor-grabbing shrink-0"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedUnitId(u.id)}
                            className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                          >
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: uColor }}
                            />
                            <span className="text-xs font-bold text-[#251818] truncate flex-1">
                              {formatUnitTitleForList(u.title, uIdx + 1)}
                            </span>
                            <span className="text-[10px] font-semibold text-[#584141] tabular-nums">
                              {secs.length} Bagian
                            </span>
                          </button>
                          {units.length > 1 && (
                            <div className="flex items-center shrink-0">
                              <button
                                type="button"
                                disabled={uIdx === 0}
                                onClick={() => void moveUnitOrder(uIdx, -1)}
                                title="Geser unit ke atas"
                                className="p-1 rounded-md text-[#584141] hover:bg-white hover:text-[#7d061d] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={uIdx === units.length - 1}
                                onClick={() => void moveUnitOrder(uIdx, 1)}
                                title="Geser unit ke bawah"
                                className="p-1 rounded-md text-[#584141] hover:bg-white hover:text-[#7d061d] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        {secs.length === 0 ? (
                          <p className="text-[11px] text-amber-800 pl-5">
                            Belum ada Bagian di unit ini.
                          </p>
                        ) : (
                          <div className="space-y-1 pl-2">
                            {secs.map((sec, sIdx) => {
                              const secSelected = sec.id === selectedSectionId && isUnitActive
                              const topicCnt = sec.topics?.length ?? sec._count?.topics ?? 0
                              const matCnt = (sec.topics ?? []).reduce(
                                (acc, tp) =>
                                  acc + (tp._count?.materials ?? tp.materials?.length ?? 0),
                                0,
                              )

                              return (
                                <button
                                  key={sec.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedUnitId(u.id)
                                    setSelectedSectionId(sec.id)
                                  }}
                                  className={`w-full text-left rounded-xl px-2.5 py-2 flex items-center gap-2 transition cursor-pointer ${
                                    secSelected
                                      ? 'bg-[#7d061d] text-white shadow-sm'
                                      : 'bg-white/80 hover:bg-[#fff0ef] text-[#251818]'
                                  }`}
                                >
                                  <span
                                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                      secSelected
                                        ? 'bg-white/20 text-white'
                                        : 'bg-[#fff0ef] text-[#7d061d]'
                                    }`}
                                  >
                                    {renderSectionNodeIcon(sec.nodeType, 'w-3.5 h-3.5')}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold truncate">
                                      {sIdx + 1}. {sec.title}
                                    </p>
                                    <p
                                      className={`text-[10px] tabular-nums ${
                                        secSelected ? 'text-white/85' : 'text-[#584141]'
                                      }`}
                                    >
                                      {topicCnt === 0
                                        ? 'Belum ada pembahasan'
                                        : `${topicCnt} Pembahasan • ${matCnt} Materi`}
                                    </p>
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </aside>

              {/* Kanan (8 cols): Editor Pembahasan & Banyak Materi */}
              <section className="lg:col-span-8 rounded-3xl bg-white p-6 shadow-sm space-y-5">
                {!selectedSection ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-sm font-bold text-[#251818]">
                      Unit ini belum memiliki Bagian (Node Peta).
                    </p>
                    <p className="text-xs text-[#584141]">
                      Tambahkan minimal 1 Bagian di menu Kurikulum agar Anda bisa mengisi Pembahasan &amp; Materi di sini.
                    </p>
                    {onOpenCurriculum && (
                      <button type="button" onClick={onOpenCurriculum} className={btnSoft}>
                        Tambah Bagian di Kurikulum →
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div
                      className="rounded-2xl p-4 text-white flex flex-wrap items-center justify-between gap-3"
                      style={{ backgroundColor: unitThemeColor }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                          {renderSectionNodeIcon(selectedSection.nodeType, 'w-5 h-5')}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-white/80 truncate">
                            {selectedLevel?.code ?? ''}, UNIT {selectedUnit?.unitNumber ?? 1} •{' '}
                            {selectedUnit ? stripUnitPrefix(selectedUnit.title) : ''}
                          </p>
                          <h3 className="text-base font-bold truncate">
                            {selectedSection.title}
                          </h3>
                        </div>
                      </div>
                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold tabular-nums">
                        +{selectedSection.xpReward} XP Node
                      </span>
                    </div>

                    <AdminSectionTopicsPanel
                      sectionId={selectedSection.id}
                      sectionTitle={selectedSection.title}
                      themeColor={unitThemeColor}
                      languageCode={selectedLang}
                      availableSections={availableSectionsForMove}
                      availableTopics={availableTopicsForMove}
                      onNotify={onNotify}
                      onChanged={loadUnits}
                    />
                  </>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  )
}
