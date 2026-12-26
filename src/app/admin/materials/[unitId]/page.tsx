'use client'

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Layers,
  MessageSquarePlus,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { CommentQuickModal } from '@/components/admin/AdminCommentsPanel'
import { RequestAccessModal } from '@/components/admin/AdminCollaboratorsTab'
import AdminSectionTopicsPanel, { type SectionOption } from '@/components/admin/AdminSectionTopicsPanel'
import AdminShell from '@/components/admin/AdminShell'
import type { TopicOption } from '@/components/admin/AdminTopicMaterialsPanel'
import JapanLoading from '@/components/admin/JapanLoading'
import {
  renderSectionNodeIcon,
  stripUnitPrefix,
} from '@/components/admin/learningPathHelpers'
import type {
  CurriculumUnitRow,
  LanguageLevelRow,
  LanguageRow,
  UnitSectionRow,
} from '@/components/admin/types'

interface UnitDetailData extends CurriculumUnitRow {
  language?: { id: string; code: string; name: string }
  level?: { id: string; code: string; name: string; sortOrder?: number }
  sections?: UnitSectionRow[]
}

function UnitMaterialsDetailInner() {
  const params = useParams<{ unitId: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const unitId = params?.unitId || ''
  const initialSectionId = searchParams.get('sectionId')?.trim() || ''
  const initialTopicId = searchParams.get('topicId')?.trim() || ''

  const [loading, setLoading] = useState(true)
  const [unit, setUnit] = useState<UnitDetailData | null>(null)
  const [canEditThisUnit, setCanEditThisUnit] = useState(false)
  const [commentOpen, setCommentOpen] = useState(false)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [languages, setLanguages] = useState<LanguageRow[]>([])
  const [allLevels, setAllLevels] = useState<LanguageLevelRow[]>([])
  const [allSections, setAllSections] = useState<UnitSectionRow[]>([])
  const [selectedSectionId, setSelectedSectionId] = useState<string>(initialSectionId)
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null)

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError })
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev))
    }, isError ? 4800 : 3200)
  }, [])

  const loadUnit = useCallback(
    async (silent = false) => {
      if (!unitId) return
      if (!silent) setLoading(true)
      try {
        const [unitRes, langsRes] = await Promise.all([
          fetch(`/api/admin/curriculum-units?id=${encodeURIComponent(unitId)}`).then((r) =>
            r.json(),
          ),
          fetch('/api/admin/languages').then((r) => r.json()),
        ])

        if (langsRes?.ok) {
          setLanguages(langsRes.data ?? [])
        }

        if (!unitRes?.ok || !unitRes.data) {
          if (!silent) notify(unitRes?.message || 'Unit tidak ditemukan.', true)
          setUnit(null)
          return
        }

        const loaded: UnitDetailData = unitRes.data
        setUnit(loaded)
        if (typeof unitRes.canEditUnit === 'boolean') {
          setCanEditThisUnit(unitRes.canEditUnit)
        }
        const secs = loaded.sections ?? []
        setSelectedSectionId((prev) => {
          if (prev && secs.some((s) => s.id === prev)) return prev
          if (initialSectionId && secs.some((s) => s.id === initialSectionId)) {
            return initialSectionId
          }
          return secs[0]?.id ?? ''
        })

        const langCode = (loaded.language?.code || 'ja').toLowerCase()
        const [lvRes, secRes] = await Promise.all([
          fetch(`/api/admin/language-levels?lang=${encodeURIComponent(langCode)}`).then((r) =>
            r.json(),
          ),
          fetch(`/api/admin/unit-sections?lang=${encodeURIComponent(langCode)}`).then((r) =>
            r.json(),
          ),
        ])
        if (lvRes?.ok) setAllLevels(lvRes.data ?? [])
        if (secRes?.ok) setAllSections(secRes.data ?? [])
      } catch {
        notify('Gagal memuat detail materi unit.', true)
      } finally {
        setLoading(false)
      }
    },
    [initialSectionId, notify, unitId],
  )

  useEffect(() => {
    void loadUnit(false)
  }, [loadUnit])

  const langCode = (unit?.language?.code || 'ja').toLowerCase()
  const sections = unit?.sections ?? []
  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null
  const unitThemeColor = unit?.themeColor || unit?.accentColor || '#7d061d'

  const totalTopics = sections.reduce(
    (sum, s) => sum + (s._count?.topics ?? s.topics?.length ?? 0),
    0,
  )
  const totalMaterials = sections.reduce(
    (sum, s) =>
      sum +
      (s.topics ?? []).reduce(
        (ts, t) => ts + (t._count?.materials ?? t.materials?.length ?? 0),
        0,
      ),
    0,
  )

  const unitTitleById = new Map<string, string>(
    allLevels.flatMap((l) =>
      (l.units ?? []).map((u) => [u.id, `${l.code} • ${u.title}`] as const),
    ),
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

  const backHref = unit
    ? `/admin?tab=units&lang=${encodeURIComponent(langCode)}&levelId=${encodeURIComponent(unit.levelId)}`
    : `/admin?tab=units&lang=${encodeURIComponent(langCode)}`

  return (
    <AdminShell
      activeTab="units"
      backHref={backHref}
      backLabel="Kembali ke Daftar Unit Materi"
      title={unit ? `Detail Materi • ${stripUnitPrefix(unit.title)}` : 'Detail Materi Unit'}
      subtitle={
        unit
          ? `${unit.level?.code ?? ''} • Unit ${unit.unitNumber} • ${sections.length} Bagian • ${totalTopics} Pembahasan • ${totalMaterials} Materi`
          : 'Kelola bagian, pembahasan, jenis latihan, dan materi unit ini.'
      }
      languages={languages}
      selectedLang={langCode}
      onSelectLang={(code) => router.push(`/admin?tab=units&lang=${encodeURIComponent(code)}`)}
      onSelectTab={(nextTab) =>
        router.push(`/admin?tab=${nextTab}&lang=${encodeURIComponent(langCode)}`)
      }
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe4e2]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Tabel Unit
          </Link>
          <Link
            href={`/admin?tab=curriculum&lang=${encodeURIComponent(langCode)}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dfbfbe]/60 px-4 py-2 text-xs font-semibold text-[#584141] hover:bg-[#fff0ef]"
          >
            <Layers className="w-3.5 h-3.5 text-[#7d061d]" />
            Atur Kurikulum
          </Link>
        </div>
      }
    >
      {toast && (
        <div
          role={toast.isError ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 max-w-sm rounded-2xl px-4 py-3 text-xs font-bold shadow-lg ${
            toast.isError ? 'bg-red-700 text-white' : 'bg-[#005e5a] text-white'
          }`}
        >
          {toast.isError ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{toast.msg}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white p-12 shadow-sm">
          <JapanLoading message="Memuat detail bagian, pembahasan, dan materi..." />
        </div>
      ) : !unit ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <p className="text-sm font-bold text-[#251818]">Unit materi tidak ditemukan.</p>
          <Link
            href="/admin?tab=units"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Daftar Unit
          </Link>
        </div>
      ) : sections.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <p className="text-sm font-bold text-[#251818]">
            Unit ini belum memiliki Bagian (Node Peta).
          </p>
          <p className="text-xs text-[#584141]">
            Tambahkan minimal 1 Bagian di menu Kurikulum agar Anda bisa mengisi Pembahasan &amp; Materi di unit ini.
          </p>
          <Link
            href={`/admin?tab=curriculum&lang=${encodeURIComponent(langCode)}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white"
          >
            <Layers className="w-3.5 h-3.5" />
            Buka Kurikulum →
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {!canEditThisUnit && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                <strong>Mode Lihat Saja</strong> — Anda tidak memiliki izin edit pada unit ini.
                Anda tetap dapat memberikan saran atau laporan kesalahan.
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
                  onClick={() => setCommentOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#7d061d] border border-amber-200 hover:bg-[#fff0ef] cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Beri Komentar / Saran
                </button>
              </div>
            </div>
          )}

          {/* Pilihan Bagian (Node Peta) */}
          <div className="rounded-3xl bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#251818]">
                Pilih Bagian (Node Peta) di Unit Ini ({sections.length})
              </h2>
              <span className="text-xs text-[#584141] tabular-nums">
                {totalTopics} Pembahasan • {totalMaterials} Materi Total
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {sections.map((sec, idx) => {
                const secSelected = selectedSection?.id === sec.id
                const topicCnt = sec._count?.topics ?? sec.topics?.length ?? 0
                const matCnt = (sec.topics ?? []).reduce(
                  (sum, t) => sum + (t._count?.materials ?? t.materials?.length ?? 0),
                  0,
                )
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setSelectedSectionId(sec.id)
                      const nextUrl = new URL(window.location.href)
                      nextUrl.searchParams.set('sectionId', sec.id)
                      nextUrl.searchParams.delete('topicId')
                      window.history.replaceState({}, '', nextUrl.toString())
                    }}
                    className={`rounded-2xl p-3.5 text-left flex items-center gap-3 transition cursor-pointer ${
                      secSelected
                        ? 'text-white shadow-sm'
                        : 'bg-[#faf3f4]/80 text-[#251818] hover:bg-[#fff0ef]'
                    }`}
                    style={secSelected ? { backgroundColor: unitThemeColor } : undefined}
                  >
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        secSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-[#7d061d] shadow-xs'
                      }`}
                    >
                      {renderSectionNodeIcon(sec.nodeType, 'w-4 h-4')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">
                        {idx + 1}. {sec.title}
                      </p>
                      <p
                        className={`text-[11px] tabular-nums ${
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
          </div>

          {/* Detail Pembahasan & Daftar Materi untuk Bagian terpilih */}
          {selectedSection && (
            <div className="rounded-3xl bg-white p-6 shadow-sm space-y-5">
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
                      {unit.level?.code ?? ''} • UNIT {unit.unitNumber} • {stripUnitPrefix(unit.title)}
                    </p>
                    <h3 className="text-base font-bold truncate">{selectedSection.title}</h3>
                  </div>
                </div>
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold tabular-nums">
                  +{selectedSection.xpReward} XP Node
                </span>
              </div>

              <AdminSectionTopicsPanel
                key={selectedSection.id}
                sectionId={selectedSection.id}
                sectionTitle={selectedSection.title}
                themeColor={unitThemeColor}
                languageCode={langCode}
                initialTopicId={
                  selectedSection.id === initialSectionId ? initialTopicId : undefined
                }
                availableSections={availableSectionsForMove}
                availableTopics={availableTopicsForMove}
                canEdit={canEditThisUnit}
                onNotify={notify}
                onChanged={() => void loadUnit(true)}
              />
            </div>
          )}
        </div>
      )}

      {unit && (
        <>
          <CommentQuickModal
            open={commentOpen}
            onClose={() => setCommentOpen(false)}
            languageId={unit.language?.id ?? unit.languageId}
            langCode={langCode}
            targetType="unit"
            targetId={unit.id}
            targetLabel={stripUnitPrefix(unit.title)}
            onNotify={notify}
          />
          <RequestAccessModal
            open={requestAccessOpen}
            onClose={() => setRequestAccessOpen(false)}
            languageId={unit.language?.id ?? unit.languageId}
            langCode={langCode}
            languageName={unit.language?.name ?? langCode.toUpperCase()}
            defaultScope="unit"
            defaultTargetId={unit.id}
            defaultTargetLabel={stripUnitPrefix(unit.title)}
            onNotify={notify}
          />
        </>
      )}
    </AdminShell>
  )
}

export default function AdminUnitMaterialsDetailPage() {
  return (
    <Suspense
      fallback={
        <JapanLoading
          variant="fullscreen"
          message="Memuat detail materi unit..."
          submessage="読み込み中 • ひらがな道場"
        />
      }
    >
      <UnitMaterialsDetailInner />
    </Suspense>
  )
}
