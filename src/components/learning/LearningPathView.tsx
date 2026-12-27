'use client'

import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Headphones,
  LayoutGrid,
  Lock,
  Play,
  Route,
  Sparkles,
  Star,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type {
  SectionTopicConfig,
  UnitSectionConfig,
} from '@/types/curriculum'
import {
  computeSectionRingProgress,
  parseUnitAccentColor,
  type LevelProgressSummary,
  type UnitProgressSummary,
} from './curriculumProgress'
import LevelSelectorBar from './LevelSelectorBar'
import UnitBanner from './UnitBanner'

const LAYOUT_KEY = 'awannippon_learning_path_layout_v1'

interface SelectedSectionModal {
  unitSummary: UnitProgressSummary
  section: UnitSectionConfig
  sectionIndex: number
  isLocked: boolean
  topics: SectionTopicConfig[]
}

interface SegmentedRingProps {
  total: number
  done: number
  color: string
  trackColor?: string
  size?: number
  strokeWidth?: number
}

function SegmentedRing({
  total,
  done,
  color,
  trackColor = '#ead8dc',
  size = 112,
  strokeWidth = 7,
}: SegmentedRingProps) {
  const radius = (size - strokeWidth) / 2
  const center = size / 2
  const safeTotal = Math.max(1, total)
  const gapAngle = safeTotal > 1 ? 10 : 0
  const segmentSweep = 360 / safeTotal - gapAngle

  const polarToCartesian = (angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180
    return {
      x: center + radius * Math.cos(rad),
      y: center + radius * Math.sin(rad),
    }
  }

  const describeArc = (startAngle: number, endAngle: number) => {
    const clampedEnd = Math.min(endAngle, startAngle + 359.9)
    const start = polarToCartesian(startAngle)
    const end = polarToCartesian(clampedEnd)
    const largeArc = clampedEnd - startAngle > 180 ? 1 : 0
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`
  }

  if (safeTotal === 1) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className="pointer-events-none"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={done >= 1 ? color : trackColor}
          strokeWidth={strokeWidth}
        />
      </svg>
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="pointer-events-none"
    >
      {Array.from({ length: safeTotal }).map((_, idx) => {
        const start = idx * (360 / safeTotal) + gapAngle / 2
        const end = start + segmentSweep
        const filled = idx < done
        return (
          <path
            key={idx}
            d={describeArc(start, end)}
            fill="none"
            stroke={filled ? color : trackColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        )
      })}
    </svg>
  )
}

function getNodeIcon(nodeType: string) {
  switch (nodeType.trim().toLowerCase()) {
    case 'book':
      return BookOpen
    case 'headphone':
      return Headphones
    default:
      return Star
  }
}

interface LearningPathViewProps {
  levels: LevelProgressSummary[]
  activeLevelId: string
  completedTopicIds: Set<string>
  canShowTeacherActions?: boolean
  languageId?: string
  languageCode?: string
  onSelectLevel: (levelId: string) => void
  onStartTopic: (topic: SectionTopicConfig, section: UnitSectionConfig, unitSummary: UnitProgressSummary) => void
  onOpenExam?: (summary: LevelProgressSummary) => void
  onOpenLegacyItem?: (sectionKey: string) => void
  onOpenStage?: () => void
  legacyDoneKeys?: Set<string>
}

export default function LearningPathView({
  levels,
  activeLevelId,
  completedTopicIds,
  canShowTeacherActions = false,
  languageId = '',
  languageCode = 'ja',
  onSelectLevel,
  onStartTopic,
  onOpenExam,
  onOpenLegacyItem,
  onOpenStage,
  legacyDoneKeys = new Set(),
}: LearningPathViewProps) {
  const [layoutMode, setLayoutMode] = useState<'path' | 'cards'>('path')
  const [selectedModal, setSelectedModal] = useState<SelectedSectionModal | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAYOUT_KEY)
      if (saved === 'cards' || saved === 'path') {
        setLayoutMode(saved)
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  const changeLayout = (mode: 'path' | 'cards') => {
    setLayoutMode(mode)
    try {
      window.localStorage.setItem(LAYOUT_KEY, mode)
    } catch {
      // Ignore storage errors
    }
  }

  const activeSummary = levels.find((l) => l.level.id === activeLevelId) ?? levels[0]
  if (!activeSummary) return null

  return (
    <div className="space-y-6">
      {/* Level Selector & Active Level Summary */}
      <LevelSelectorBar
        levels={levels}
        activeLevelId={activeSummary.level.id}
        onSelectLevel={onSelectLevel}
        onOpenExam={onOpenExam}
      />

      {/* Toggle Jalur vs Kartu */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fffafb] px-4 py-3 ring-1 ring-[#f0dce0] shadow-xs">
        <div className="space-y-0.5">
          <p className="text-xs font-extrabold text-[#2b171b]">
            Peta Belajar • {activeSummary.level.code}
          </p>
          <p className="text-[11px] text-[#6f4e56]">
            Setiap segmen cincin mewakili 1 pembahasan di dalam bagian.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-2xl bg-[#f9eaed] p-1">
          <button
            type="button"
            onClick={() => changeLayout('path')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              layoutMode === 'path'
                ? 'bg-[#7d061d] text-white shadow-xs'
                : 'text-[#6f4e56] hover:bg-[#f0dce0]'
            }`}
          >
            <Route className="h-3.5 w-3.5" />
            <span>Jalur</span>
          </button>
          <button
            type="button"
            onClick={() => changeLayout('cards')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              layoutMode === 'cards'
                ? 'bg-[#7d061d] text-white shadow-xs'
                : 'text-[#6f4e56] hover:bg-[#f0dce0]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Kartu</span>
          </button>
        </div>
      </div>

      {/* Units */}
      {activeSummary.unitSummaries.length === 0 ? (
        <div className="rounded-3xl bg-[#fffafb] p-8 text-center ring-1 ring-[#f0dce0] space-y-2">
          <p className="text-sm font-extrabold text-[#2b171b]">
            Unit untuk {activeSummary.level.code} Belum Ditambahkan
          </p>
          <p className="text-xs text-[#6f4e56]">
            Pengajar dapat menambahkan unit, bagian, dan pembahasan melalui Portal Guru &amp; Admin.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {activeSummary.unitSummaries.map((unitSummary) => {
            const { unit, status } = unitSummary
            const unitColor = parseUnitAccentColor(unit.themeColor || unit.accentColor, '#7d061d')
            const activeSections = (unit.sections || [])
              .filter((s) => s.isActive !== false)
              .sort((a, b) => a.sortOrder - b.sortOrder)

            // Determine sequential lock per section inside unit
            let prevSectionDone = true
            const sectionEntries = activeSections.map((sec, sIdx) => {
              const ring = computeSectionRingProgress(sec, completedTopicIds)
              const locked =
                status === 'locked' ||
                (unit.sequentialLock && sIdx > 0 && !prevSectionDone)
              const isCurrent = !locked && !ring.completed
              if (unit.sequentialLock) {
                prevSectionDone = ring.completed
              }
              return { sec, sIdx, ring, locked, isCurrent }
            })

            const firstCurrentIdx = sectionEntries.findIndex((e) => e.isCurrent)

            return (
              <section key={unit.id} className="space-y-5">
                <UnitBanner
                  levelCode={activeSummary.level.code}
                  summary={unitSummary}
                  completedTopicIds={completedTopicIds}
                  canShowTeacherActions={canShowTeacherActions}
                  languageId={languageId}
                  languageCode={languageCode}
                  onStartTopic={(topic, sectionId) => {
                    const sec = activeSections.find((s) => s.id === sectionId)
                    if (sec) onStartTopic(topic, sec, unitSummary)
                  }}
                />

                {sectionEntries.length > 0 ? (
                  layoutMode === 'path' ? (
                    <div className="relative mx-auto max-w-md py-3 space-y-6 overflow-x-clip">
                      {sectionEntries.map(({ sec, sIdx, ring, locked }, idx) => {
                        const Icon = getNodeIcon(sec.nodeType)
                        const isHighlight = idx === firstCurrentIdx
                        const offsetClass =
                          idx % 4 === 0
                            ? 'translate-x-0'
                            : idx % 4 === 1
                              ? 'translate-x-10 sm:translate-x-14'
                              : idx % 4 === 2
                                ? 'translate-x-0'
                                : '-translate-x-10 sm:-translate-x-14'

                        return (
                          <div
                            key={sec.id}
                            className={`flex flex-col items-center transition-transform ${offsetClass}`}
                          >
                            {/* Floating Badge MULAI / LANJUT */}
                            {isHighlight && !locked && (
                              <span
                                className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#fffafb] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider shadow-sm ring-1 ring-[#e8cdd3]"
                                style={{ color: unitColor }}
                              >
                                <Sparkles className="h-3 w-3" />
                                {ring.done > 0 ? 'LANJUT' : 'MULAI'}
                              </span>
                            )}

                            {/* Ring + Circular Node Button */}
                            <div className="relative flex h-[112px] w-[112px] items-center justify-center">
                              <SegmentedRing
                                total={Math.max(1, ring.total)}
                                done={locked ? 0 : ring.done}
                                color={ring.completed ? '#005e5a' : unitColor}
                                size={112}
                                strokeWidth={7}
                              />

                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedModal({
                                    unitSummary,
                                    section: sec,
                                    sectionIndex: sIdx,
                                    isLocked: locked,
                                    topics: ring.topics,
                                  })
                                }
                                aria-label={`${sec.title} (${ring.done}/${ring.total} pembahasan)`}
                                className={`absolute flex h-[78px] w-[78px] items-center justify-center rounded-full shadow-[0_6px_0_rgba(43,23,27,0.18)] transition active:translate-y-0.5 cursor-pointer ${
                                  locked
                                    ? 'bg-[#e6d1d6] text-[#6f4e56]'
                                    : ring.completed
                                      ? 'bg-[#005e5a] text-white'
                                      : 'text-white hover:brightness-105'
                                }`}
                                style={
                                  !locked && !ring.completed
                                    ? { backgroundColor: unitColor }
                                    : undefined
                                }
                              >
                                {locked ? (
                                  <Lock className="h-7 w-7" />
                                ) : ring.completed ? (
                                  <Check className="h-8 w-8 stroke-[2.75]" />
                                ) : (
                                  <Icon className="h-7 w-7" />
                                )}
                              </button>
                            </div>

                            <p className="mt-2 max-w-[200px] text-center text-xs sm:text-sm font-extrabold text-[#2b171b] leading-snug">
                              {sec.title}
                            </p>
                            <p className="text-[11px] font-semibold text-[#6f4e56]">
                              {ring.total > 0
                                ? `${ring.done}/${ring.total} pembahasan`
                                : 'Segera hadir'}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {sectionEntries.map(({ sec, sIdx, ring }) => {
                        const Icon = getNodeIcon(sec.nodeType)
                        const locked =
                          status === 'locked' ||
                          (unit.sequentialLock &&
                            sIdx > 0 &&
                            !sectionEntries[sIdx - 1]?.ring.completed)
                        const pct =
                          ring.total > 0 ? Math.round((ring.done / ring.total) * 100) : 0

                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() =>
                              setSelectedModal({
                                unitSummary,
                                section: sec,
                                sectionIndex: sIdx,
                                isLocked: locked,
                                topics: ring.topics,
                              })
                            }
                            className={`flex flex-col justify-between gap-3 rounded-3xl p-4 text-left transition cursor-pointer ${
                              locked
                                ? 'bg-[#f2e2e5]/85 opacity-80'
                                : ring.completed
                                  ? 'bg-[#fffafb] ring-1 ring-[#005e5a]/30 hover:-translate-y-0.5 shadow-xs'
                                  : 'bg-[#fffafb] ring-1 ring-[#f0dce0] hover:-translate-y-0.5 shadow-xs'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div
                                className={`flex h-10 w-10 items-center justify-center rounded-2xl text-white ${
                                  locked
                                    ? 'bg-[#d9bfc5] text-[#6f4e56]'
                                    : ring.completed
                                      ? 'bg-[#005e5a]'
                                      : ''
                                }`}
                                style={
                                  !locked && !ring.completed
                                    ? { backgroundColor: unitColor }
                                    : undefined
                                }
                              >
                                {locked ? (
                                  <Lock className="h-4 w-4 text-[#6f4e56]" />
                                ) : ring.completed ? (
                                  <Check className="h-4 w-4" />
                                ) : (
                                  <Icon className="h-4 w-4" />
                                )}
                              </div>
                              <span className="rounded-full bg-[#f9eaed] px-2.5 py-0.5 text-[10px] font-bold text-[#7d061d]">
                                {ring.done}/{ring.total} ({pct}%)
                              </span>
                            </div>

                            <div className="space-y-1">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                                Bagian {sIdx + 1} • +{sec.xpReward} XP
                              </p>
                              <h4 className="text-sm font-extrabold text-[#2b171b]">
                                {sec.title}
                              </h4>
                              {sec.description && (
                                <p className="text-xs text-[#6f4e56] line-clamp-2">
                                  {sec.description}
                                </p>
                              )}
                            </div>

                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0dce0]">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: ring.completed ? '#005e5a' : unitColor,
                                }}
                              />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )
                ) : unitSummary.legacyItems.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {unitSummary.legacyItems.map((item) => {
                      const done = legacyDoneKeys.has(item.sectionKey)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={status === 'locked'}
                          onClick={() => onOpenLegacyItem?.(item.sectionKey)}
                          className={`flex items-center gap-3 rounded-2xl p-3.5 text-left transition ${
                            status === 'locked'
                              ? 'bg-[#f2e2e5] opacity-70 cursor-not-allowed'
                              : 'bg-[#fffafb] ring-1 ring-[#f0dce0] hover:bg-[#f9eaed] cursor-pointer'
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                              status === 'locked'
                                ? 'bg-[#d9bfc5] text-[#6f4e56]'
                                : done
                                  ? 'bg-[#005e5a]'
                                  : 'bg-[#7d061d]'
                            }`}
                          >
                            {status === 'locked' ? (
                              <Lock className="h-4 w-4 text-[#6f4e56]" />
                            ) : done ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#2b171b] truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#6f4e56] truncate">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : unitSummary.stages.length > 0 && onOpenStage ? (
                  <div className="rounded-2xl bg-[#fffafb] p-4 ring-1 ring-[#f0dce0] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-[#2b171b]">
                        Tantangan Level ({unitSummary.stages.length} Tahap)
                      </p>
                      <p className="text-[11px] text-[#6f4e56]">
                        {unitSummary.doneCount}/{unitSummary.totalCount} tahap selesai
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={status === 'locked'}
                      onClick={onOpenStage}
                      className="rounded-xl bg-[#7d061d] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                    >
                      Buka Game
                    </button>
                  </div>
                ) : (
                  <p className="rounded-2xl bg-[#fffafb] p-4 text-xs text-[#6f4e56] ring-1 ring-[#f0dce0]">
                    Materi untuk unit ini sedang disiapkan oleh pengajar.
                  </p>
                )}
              </section>
            )
          })}
        </div>
      )}

      {/* Level Exam Card at Bottom */}
      {activeSummary.examRequired && onOpenExam && (
        <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-[0_14px_35px_-16px_rgba(125,6,29,0.2)] ring-1 ring-[#f0dce0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${
                activeSummary.examPassed
                  ? 'bg-[#005e5a]'
                  : activeSummary.allUnitsDone && !activeSummary.isLocked
                    ? 'bg-[#c83e37]'
                    : 'bg-[#d9bfc5] text-[#6f4e56]'
              }`}
            >
              {activeSummary.examPassed ? (
                <Award className="h-6 w-6" />
              ) : activeSummary.allUnitsDone && !activeSummary.isLocked ? (
                <Award className="h-6 w-6" />
              ) : (
                <Lock className="h-5 w-5 text-[#6f4e56]" />
              )}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#9e2431]">
                Ujian Kelulusan • {activeSummary.level.code}
              </p>
              <h3 className="text-base font-extrabold text-[#2b171b]">
                {activeSummary.exam?.title || `Ujian Kelulusan ${activeSummary.level.code}`}
              </h3>
              <p className="text-xs text-[#6f4e56]">
                {activeSummary.examPassed
                  ? `Lulus! Skor terbaik: ${activeSummary.bestExamScore}%`
                  : activeSummary.isLocked
                    ? activeSummary.lockReason
                    : !activeSummary.allUnitsDone
                      ? `Selesaikan semua unit (${activeSummary.completedUnits}/${activeSummary.totalUnits}) untuk membuka ujian.`
                      : `Nilai minimal lulus: ${activeSummary.minPassScore}%`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={activeSummary.isLocked || !activeSummary.allUnitsDone}
            onClick={() => onOpenExam(activeSummary)}
            className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition ${
              activeSummary.isLocked || !activeSummary.allUnitsDone
                ? 'bg-[#e8d5d9] text-[#6f4e56] cursor-not-allowed'
                : activeSummary.examPassed
                  ? 'bg-[#005e5a] text-white hover:bg-[#004a47] cursor-pointer'
                  : 'bg-[#c83e37] text-white hover:bg-[#b0342e] cursor-pointer shadow-sm'
            }`}
          >
            <Award className="h-4 w-4" />
            <span>{activeSummary.examPassed ? 'Ulang Ujian' : 'Mulai Ujian'}</span>
          </button>
        </section>
      )}

      {/* Section Topics Popover / Modal */}
      {selectedModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={selectedModal.section.title}
          onClick={() => setSelectedModal(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#9e2431]">
                  {activeSummary.level.code} • Unit {selectedModal.unitSummary.unit.unitNumber} •
                  Bagian {selectedModal.sectionIndex + 1}
                </p>
                <h4 className="text-base sm:text-lg font-extrabold text-[#2b171b]">
                  {selectedModal.section.title}
                </h4>
                {selectedModal.section.description && (
                  <p className="text-xs text-[#6f4e56]">
                    {selectedModal.section.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedModal(null)}
                aria-label="Tutup daftar pembahasan"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedModal.isLocked && (
              <div className="rounded-2xl bg-[#f9eaed] px-3.5 py-2.5 text-xs font-semibold text-[#7d061d] flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Selesaikan bagian sebelumnya terlebih dahulu untuk membuka pembahasan ini.</span>
              </div>
            )}

            {selectedModal.topics.length === 0 ? (
              <p className="text-xs text-[#6f4e56] text-center py-4">
                Belum ada pembahasan aktif pada bagian ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedModal.topics.map((topic, tIdx) => {
                  const done = completedTopicIds.has(topic.id)
                  const topicLocked =
                    selectedModal.isLocked ||
                    (selectedModal.unitSummary.unit.sequentialLock &&
                      tIdx > 0 &&
                      !completedTopicIds.has(selectedModal.topics[tIdx - 1].id))

                  return (
                    <div
                      key={topic.id}
                      className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                        topicLocked
                          ? 'bg-[#f2e2e5]/80 opacity-75'
                          : done
                            ? 'bg-[#005e5a]/8 ring-1 ring-[#005e5a]/25'
                            : 'bg-[#f9eaed]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {topicLocked ? (
                          <Lock className="h-4 w-4 mt-0.5 shrink-0 text-[#6f4e56]" />
                        ) : done ? (
                          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-[#005e5a]" />
                        ) : (
                          <Circle className="h-4 w-4 mt-0.5 shrink-0 text-[#7d061d]" />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-extrabold text-[#2b171b]">
                            {topic.title}
                          </p>
                          <p className="text-[11px] text-[#6f4e56]">
                            {topic.materials?.length || 0} materi • +{topic.xpReward} XP
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={topicLocked}
                        onClick={() => {
                          const target = selectedModal
                          setSelectedModal(null)
                          onStartTopic(topic, target.section, target.unitSummary)
                        }}
                        className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          topicLocked
                            ? 'bg-[#e5cfd4] text-[#6f4e56] cursor-not-allowed'
                            : done
                              ? 'bg-[#005e5a] text-white hover:bg-[#004a47] cursor-pointer'
                              : 'bg-[#7d061d] text-white hover:bg-[#610516] cursor-pointer'
                        }`}
                      >
                        <Play className="h-3 w-3" />
                        <span>{done ? 'Ulang' : 'Mulai'}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
