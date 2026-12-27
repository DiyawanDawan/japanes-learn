'use client'

import { Award, Check, Lock } from 'lucide-react'
import type { LevelProgressSummary } from './curriculumProgress'

interface LevelSelectorBarProps {
  levels: LevelProgressSummary[]
  activeLevelId: string
  onSelectLevel: (levelId: string) => void
  onOpenExam?: (summary: LevelProgressSummary) => void
}

export default function LevelSelectorBar({
  levels,
  activeLevelId,
  onSelectLevel,
  onOpenExam,
}: LevelSelectorBarProps) {
  if (levels.length === 0) return null

  const activeSummary = levels.find((l) => l.level.id === activeLevelId) ?? levels[0]

  return (
    <div className="space-y-3">
      {/* Horizontal Scrollable Level Chips */}
      <div
        role="tablist"
        aria-label="Pilih Level Bahasa"
        className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
      >
        {levels.map((summary) => {
          const isSelected = summary.level.id === activeSummary.level.id
          return (
            <button
              key={summary.level.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectLevel(summary.level.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold tracking-wide transition cursor-pointer ${
                isSelected
                  ? 'bg-[#7d061d] text-white shadow-sm'
                  : summary.isLocked
                    ? 'bg-[#f2e2e5] text-[#6f4e56] hover:bg-[#ebd3d8]'
                    : summary.isGraduated
                      ? 'bg-[#005e5a]/12 text-[#005e5a] ring-1 ring-[#005e5a]/30 hover:bg-[#005e5a]/20'
                      : 'bg-[#f9eaed] text-[#2b171b] ring-1 ring-[#e5c9cf] hover:bg-[#f2d6dc]'
              }`}
            >
              {summary.isLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : summary.isGraduated || isSelected ? (
                <Check className="h-3.5 w-3.5" />
              ) : null}
              <span>{summary.level.code}</span>
            </button>
          )
        })}
      </div>

      {/* Active Level Summary Card */}
      <div className="rounded-3xl bg-[#fffafb] p-4 sm:p-5 shadow-[0_14px_35px_-18px_rgba(125,6,29,0.18)] ring-1 ring-[#f0dce0] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm sm:text-base font-extrabold text-[#2b171b]">
                {activeSummary.level.standardLabel || activeSummary.level.code} —{' '}
                {activeSummary.level.name}
              </p>
              {activeSummary.isLocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#6f4e56]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#6f4e56]">
                  <Lock className="h-3 w-3" />
                  Terkunci
                </span>
              )}
              {activeSummary.isGraduated && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#005e5a]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#005e5a]">
                  <Check className="h-3 w-3" />
                  Lulus
                </span>
              )}
            </div>
            <p className="text-xs text-[#6f4e56]">
              {activeSummary.completedUnits}/{activeSummary.totalUnits} unit selesai
              {activeSummary.examRequired
                ? ` • Ujian: Min. ${activeSummary.minPassScore}%`
                : ' • Tanpa ujian wajib'}
              {activeSummary.bestExamScore > 0
                ? ` • Skor terbaik: ${activeSummary.bestExamScore}%`
                : ''}
            </p>
            {activeSummary.lockReason && (
              <p className="text-[11px] font-semibold text-[#9e2431] pt-0.5">
                {activeSummary.lockReason}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-full bg-[#7d061d] px-3 py-1 text-xs font-extrabold text-white">
              {activeSummary.percent}%
            </span>
            {activeSummary.examRequired && onOpenExam && (
              <button
                type="button"
                disabled={activeSummary.isLocked || !activeSummary.allUnitsDone}
                onClick={() => onOpenExam(activeSummary)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeSummary.isLocked || !activeSummary.allUnitsDone
                    ? 'bg-[#e8d5d9] text-[#6f4e56] cursor-not-allowed'
                    : activeSummary.examPassed
                      ? 'bg-[#005e5a] text-white hover:bg-[#004a47] cursor-pointer'
                      : 'bg-[#c83e37] text-white hover:bg-[#b0342e] cursor-pointer shadow-sm'
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>
                  {activeSummary.examPassed ? 'Ulang Ujian' : 'Ujian Level'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f0dce0]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              activeSummary.isGraduated ? 'bg-[#005e5a]' : 'bg-[#7d061d]'
            }`}
            style={{ width: `${Math.max(activeSummary.percent, activeSummary.percent > 0 ? 4 : 0)}%` }}
          />
        </div>
      </div>
    </div>
  )
}
