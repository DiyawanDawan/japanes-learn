'use client'

import { BookOpen, CheckCircle2, Circle, KeyRound, Lock, MessageSquarePlus, ShieldCheck, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import type { SectionTopicConfig } from '@/types/curriculum'
import {
  cleanCurriculumUnitTitle,
  getContrastInk,
  parseUnitAccentColor,
  type UnitProgressSummary,
} from './curriculumProgress'
import TeacherActionModal from './TeacherActionModal'

interface UnitBannerProps {
  levelCode: string
  summary: UnitProgressSummary
  completedTopicIds: Set<string>
  canShowTeacherActions?: boolean
  languageId?: string
  languageCode?: string
  onStartTopic?: (topic: SectionTopicConfig, sectionId: string) => void
}

export default function UnitBanner({
  levelCode,
  summary,
  completedTopicIds,
  canShowTeacherActions = false,
  languageId = '',
  languageCode = 'ja',
  onStartTopic,
}: UnitBannerProps) {
  const [showGuidebook, setShowGuidebook] = useState(false)
  const [teacherAction, setTeacherAction] = useState<'comment' | 'request-access' | null>(null)
  const { unit, doneCount, totalCount, percent, status } = summary
  const bgColor = parseUnitAccentColor(unit.themeColor || unit.accentColor, '#7d061d')
  const fgColor = getContrastInk(bgColor)
  const cleanTitle = cleanCurriculumUnitTitle(unit.title)
  const statusLabel =
    status === 'locked'
      ? 'Terkunci'
      : status === 'completed'
        ? 'Selesai'
        : 'Sedang Dipelajari'

  const activeSections = (unit.sections || [])
    .filter((s) => s.isActive !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <>
      <div
        className="overflow-hidden rounded-2xl shadow-[0_4px_0_0_rgba(0,0,0,0.22),0_12px_28px_-14px_rgba(125,6,29,0.28)]"
        style={{ backgroundColor: bgColor, color: fgColor }}
      >
        <div className="flex items-stretch">
          <div className="flex-1 min-w-0 p-4 sm:p-5 space-y-2.5">
            <div className="space-y-1">
              <p
                className="inline-flex flex-wrap items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider opacity-85"
                style={{ color: fgColor }}
              >
                {status === 'locked' && <Lock className="h-3 w-3 shrink-0" />}
                <span>
                  {levelCode}, UNIT {unit.unitNumber} • {statusLabel}
                </span>
              </p>
              <h3 className="text-base sm:text-lg font-extrabold leading-snug break-words">
                {cleanTitle}
              </h3>
              {unit.description && (
                <p className="text-xs opacity-85 leading-relaxed">{unit.description}</p>
              )}
            </div>

            {/* Unit Progress Bar + Compact Progress Counter */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/20">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="shrink-0 text-[11px] font-extrabold tabular-nums opacity-90">
                {doneCount}/{totalCount} • {percent}%
              </span>
            </div>

            {/* Teacher/Super Admin Contextual Controls (hidden for students/guests) */}
            {canShowTeacherActions && languageId && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setTeacherAction('comment')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/18 hover:bg-white/28 px-2.5 py-1 text-[10px] font-bold transition cursor-pointer"
                >
                  <MessageSquarePlus className="h-3 w-3" />
                  <span>Beri Saran</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherAction('request-access')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/18 hover:bg-white/28 px-2.5 py-1 text-[10px] font-bold transition cursor-pointer"
                >
                  <KeyRound className="h-3 w-3" />
                  <span>Minta Akses Edit</span>
                </button>
                <Link
                  href={`/admin/materials/${encodeURIComponent(unit.id)}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/18 hover:bg-white/28 px-2.5 py-1 text-[10px] font-bold transition"
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>Kelola di Portal Guru</span>
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowGuidebook(true)}
            aria-label={`Buka Panduan Unit ${unit.unitNumber}`}
            title="Panduan Unit (Guidebook)"
            className="flex w-14 sm:w-16 shrink-0 items-center justify-center border-l border-white/20 hover:bg-black/10 active:bg-black/15 transition cursor-pointer"
          >
            <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
        </div>
      </div>

      {teacherAction && languageId && (
        <TeacherActionModal
          mode={teacherAction}
          languageId={languageId}
          languageCode={languageCode}
          targetType="unit"
          targetId={unit.id}
          targetTitle={cleanTitle}
          onClose={() => setTeacherAction(null)}
        />
      )}

      {/* Guidebook Modal */}
      {showGuidebook && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Panduan Unit ${unit.unitNumber}`}
          onClick={() => setShowGuidebook(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#fffafb] p-5 sm:p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div
                className="flex-1 rounded-2xl p-4"
                style={{ backgroundColor: bgColor, color: fgColor }}
              >
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-85">
                  PANDUAN UNIT {unit.unitNumber}
                </p>
                <h4 className="text-base sm:text-lg font-extrabold mt-0.5">{cleanTitle}</h4>
                {unit.guidebookText && (
                  <p className="text-xs leading-relaxed opacity-90 mt-1.5 whitespace-pre-line">
                    {unit.guidebookText}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowGuidebook(false)}
                aria-label="Tutup panduan"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeSections.length === 0 ? (
              <p className="text-xs sm:text-sm text-[#6f4e56]">
                {unit.guidebookText?.trim()
                  ? 'Ikuti setiap aktivitas di peta unit ini untuk menyelesaikan materi.'
                  : 'Ringkasan materi unit ini sedang disiapkan oleh pengajar.'}
              </p>
            ) : (
              <div className="space-y-4">
                {activeSections.map((sec, sIdx) => {
                  const topics = [...(sec.topics || [])]
                    .filter((t) => t.isActive !== false)
                    .sort((a, b) => a.sortOrder - b.sortOrder)

                  return (
                    <div key={sec.id} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: bgColor }}
                        >
                          {sIdx + 1}
                        </span>
                        <h5 className="text-sm font-extrabold text-[#2b171b]">{sec.title}</h5>
                      </div>

                      {topics.length === 0 ? (
                        <p className="pl-8 text-xs text-[#6f4e56]">
                          Pembahasan untuk bagian ini sedang disiapkan.
                        </p>
                      ) : (
                        <div className="space-y-2 pl-2">
                          {topics.map((topic) => {
                            const done = completedTopicIds.has(topic.id)
                            const materials = (topic.materials || [])
                              .filter((m) => m.isActive !== false)
                              .sort((a, b) => a.sortOrder - b.sortOrder)

                            return (
                              <div
                                key={topic.id}
                                className="rounded-2xl bg-[#f9eaed] p-3.5 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {done ? (
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#005e5a]" />
                                    ) : (
                                      <Circle className="h-4 w-4 shrink-0 text-[#6f4e56]" />
                                    )}
                                    <p className="text-xs sm:text-sm font-bold text-[#2b171b] break-words">
                                      {topic.title}
                                    </p>
                                  </div>
                                  {onStartTopic && status !== 'locked' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowGuidebook(false)
                                        onStartTopic(topic, sec.id)
                                      }}
                                      className="shrink-0 rounded-lg bg-[#7d061d] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#610516] transition cursor-pointer"
                                    >
                                      {done ? 'Ulang' : 'Belajar'}
                                    </button>
                                  )}
                                </div>

                                {materials.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {materials.slice(0, 8).map((m) => (
                                      <span
                                        key={m.id}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#fffafb] px-2 py-1 text-[11px] text-[#2b171b] ring-1 ring-[#f0dce0]"
                                      >
                                        <span className="font-bold font-jp-sans">
                                          {m.expression}
                                        </span>
                                        {m.meaning && (
                                          <span className="text-[#6f4e56]">• {m.meaning}</span>
                                        )}
                                      </span>
                                    ))}
                                    {materials.length > 8 && (
                                      <span className="inline-flex items-center rounded-lg bg-[#fffafb] px-2 py-1 text-[11px] font-semibold text-[#6f4e56]">
                                        +{materials.length - 8} lainnya
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
