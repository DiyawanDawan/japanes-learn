'use client'

import { BookOpen, KeyRound, MessageSquarePlus, Snail, Volume2, X } from 'lucide-react'
import { useState } from 'react'
import type { SectionTopicConfig } from '@/types/curriculum'
import { speakJapanese } from '@/utils/sound'
import TeacherActionModal from './TeacherActionModal'

interface MaterialDetailViewProps {
  topic: SectionTopicConfig
  unitTitle?: string
  enableSlowAudio?: boolean
  canShowTeacherActions?: boolean
  languageId?: string
  languageCode?: string
  onClose: () => void
  onStartPractice?: () => void
}

export default function MaterialDetailView({
  topic,
  unitTitle,
  enableSlowAudio = true,
  canShowTeacherActions = false,
  languageId = '',
  languageCode = 'ja',
  onClose,
  onStartPractice,
}: MaterialDetailViewProps) {
  const [teacherAction, setTeacherAction] = useState<'comment' | 'request-access' | null>(null)
  const materials = [...(topic.materials || [])]
    .filter((m) => m.isActive !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Daftar materi ${topic.title}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-[#fffafb] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 bg-[#7d061d] px-5 py-4 text-white">
          <div className="space-y-0.5 min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#f9d7de]">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{unitTitle || 'Daftar Materi Pembahasan'}</span>
            </p>
            <h3 className="text-base sm:text-lg font-extrabold truncate">{topic.title}</h3>
            <p className="text-[11px] text-[#f9d7de]">
              {materials.length} materi aktif • +{topic.xpReward} XP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar materi"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {materials.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6f4e56]">
              Belum ada item materi pada pembahasan ini.
            </p>
          ) : (
            materials.map((mat, idx) => (
              <div
                key={mat.id}
                className="rounded-2xl bg-[#f9eaed] p-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7d061d]/12 text-[11px] font-extrabold text-[#7d061d]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-base sm:text-lg font-extrabold font-jp-sans text-[#2b171b]">
                        {mat.expression}
                      </span>
                      {mat.reading && (
                        <span className="rounded-md bg-[#fffafb] px-1.5 py-0.5 text-[11px] font-semibold text-[#7d061d]">
                          {mat.reading}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#2b171b]">{mat.meaning}</p>
                    {mat.exampleNote && (
                      <p className="text-[11px] text-[#6f4e56] leading-relaxed">
                        {mat.exampleNote}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakJapanese(mat.expression, 0.9)}
                    title="Dengar normal"
                    aria-label={`Dengar ${mat.expression}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7d061d] text-white hover:bg-[#610516] transition cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  {enableSlowAudio && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(mat.expression, 0.6)}
                      title="Dengar pelan (0.6×)"
                      aria-label={`Dengar pelan ${mat.expression}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fffafb] text-[#7d061d] ring-1 ring-[#e2c8ce] hover:bg-[#f0dce0] transition cursor-pointer"
                    >
                      <Snail className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#f0dce0] bg-[#fffafb] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {canShowTeacherActions && languageId && (
              <>
                <button
                  type="button"
                  onClick={() => setTeacherAction('comment')}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] px-2.5 py-2 text-[11px] font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>Saran</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherAction('request-access')}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] px-2.5 py-2 text-[11px] font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Akses</span>
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#f9eaed] px-4 py-2 text-xs font-bold text-[#2b171b] hover:bg-[#f0dce0] transition cursor-pointer"
            >
              Tutup
            </button>
            {onStartPractice && materials.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onStartPractice()
                }}
                className="rounded-xl bg-[#7d061d] px-4 py-2 text-xs font-bold text-white hover:bg-[#610516] transition cursor-pointer"
              >
                Mulai Latihan
              </button>
            )}
          </div>
        </div>
      </div>

      {teacherAction && languageId && (
        <TeacherActionModal
          mode={teacherAction}
          languageId={languageId}
          languageCode={languageCode}
          targetType="topic"
          targetId={topic.id}
          targetTitle={topic.title}
          onClose={() => setTeacherAction(null)}
        />
      )}
    </div>
  )
}
