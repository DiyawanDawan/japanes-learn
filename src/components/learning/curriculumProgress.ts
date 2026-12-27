import type {
  CurriculumUnitConfig,
  LanguageLevelConfig,
  LevelExamConfig,
  LevelExamSummaryMap,
  SectionTopicConfig,
  UnitSectionConfig,
} from '@/types/curriculum'
import type {
  GameStageItem,
  HiraganaCharItem,
  LearningUnitConfig,
  LearningUnitItemConfig,
} from '@/data/hiraganaData'
import type { ProgressState } from '@/utils/storage'

export type UnitStatus = 'completed' | 'in_progress' | 'locked' | 'empty'

export interface UnitProgressSummary {
  unit: CurriculumUnitConfig
  doneCount: number
  totalCount: number
  percent: number
  status: UnitStatus
  materialCount: number
  stageCount: number
  legacyItems: LearningUnitItemConfig[]
  stages: GameStageItem[]
}

export interface LevelProgressSummary {
  level: LanguageLevelConfig
  completedUnits: number
  totalUnits: number
  percent: number
  examRequired: boolean
  examPassed: boolean
  bestExamScore: number
  minPassScore: number
  isLocked: boolean
  lockReason: string | null
  unitSummaries: UnitProgressSummary[]
  allUnitsDone: boolean
  isGraduated: boolean
  exam: LevelExamConfig | null
}

export interface SectionRingProgress {
  done: number
  total: number
  completed: boolean
  topics: SectionTopicConfig[]
}

export function cleanCurriculumUnitTitle(rawTitle: string): string {
  return rawTitle.replace(/^Unit\s+\d+\s*:\s*/i, '').trim() || rawTitle.trim()
}

export function parseUnitAccentColor(hex?: string | null, fallback = '#7d061d'): string {
  const cleaned = (hex || '').trim()
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return `#${cleaned}`
  return fallback
}

export function getContrastInk(hex: string): string {
  const cleaned = hex.replace('#', '')
  if (cleaned.length !== 6) return '#ffffff'
  const r = parseInt(cleaned.slice(0, 2), 16)
  const g = parseInt(cleaned.slice(2, 4), 16)
  const b = parseInt(cleaned.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62 ? '#2b171b' : '#ffffff'
}

export function computeSectionRingProgress(
  section: UnitSectionConfig,
  completedTopicIds: Set<string>,
): SectionRingProgress {
  const activeTopics = [...(section.topics || [])]
    .filter((t) => t.isActive !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)
  if (activeTopics.length === 0) {
    return { done: 0, total: 0, completed: false, topics: [] }
  }
  const done = activeTopics.filter((t) => completedTopicIds.has(t.id)).length
  return {
    done,
    total: activeTopics.length,
    completed: done >= activeTopics.length,
    topics: activeTopics,
  }
}

export function isLegacyItemCompleted(
  item: LearningUnitItemConfig,
  progress: ProgressState,
  hiraganaChars: HiraganaCharItem[],
  dakutenChars: HiraganaCharItem[],
  level1Stages: GameStageItem[],
): boolean {
  const key = item.sectionKey || ''
  if (!key) return false
  if (progress.completedSections.includes(key)) return true

  const baseKey = key.replace(/-\d+$/, '')
  if (baseKey === 'gojuon') {
    const hiraDone =
      hiraganaChars.length > 0 &&
      hiraganaChars.every((c) => (progress.charMastery[c.char] ?? 0) >= 100)
    const dakuDone =
      dakutenChars.length === 0 ||
      dakutenChars.every((c) => (progress.charMastery[c.char] ?? 0) >= 100)
    return hiraDone && dakuDone
  }
  if (baseKey === 'level1' || baseKey === 'kotoblade') {
    return (
      level1Stages.length > 0 &&
      level1Stages.every((s) => progress.completedStages.includes(s.id))
    )
  }
  if (baseKey === 'level2') return progress.completedLevels.includes(2)
  if (baseKey === 'level3') return progress.completedLevels.includes(3)
  return false
}

export function computeCurriculumProgress(params: {
  languageLevels: LanguageLevelConfig[]
  curriculumUnits: CurriculumUnitConfig[]
  levelExams: LevelExamConfig[]
  learningUnits: LearningUnitConfig[]
  hiraganaChars: HiraganaCharItem[]
  dakutenChars: HiraganaCharItem[]
  level1Stages: Array<GameStageItem & { curriculumUnitId?: string | null }>
  progress: ProgressState
  examSummary: LevelExamSummaryMap
}): LevelProgressSummary[] {
  const {
    languageLevels,
    curriculumUnits,
    levelExams,
    learningUnits,
    hiraganaChars,
    dakutenChars,
    level1Stages,
    progress,
    examSummary,
  } = params

  const sortedLevels = [...languageLevels]
    .filter((lv) => lv.isActive !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)

  if (sortedLevels.length === 0) return []

  const allItems = learningUnits.flatMap((u) =>
    u.items.map((it) => ({
      ...it,
      parentUnitId: u.id,
      curriculumUnitId: (it as LearningUnitItemConfig & { curriculumUnitId?: string | null })
        .curriculumUnitId ?? null,
    })),
  )

  const examByLevel = new Map(levelExams.map((e) => [e.levelId, e]))
  const completedTopicSet = new Set(progress.completedTopicIds || [])

  const results: LevelProgressSummary[] = []
  let prevLevelGraduated = true
  let prevLevelCode: string | null = null
  let prevLevelMinPass = 80

  for (let i = 0; i < sortedLevels.length; i += 1) {
    const lv = sortedLevels[i]
    const exam = examByLevel.get(lv.id) ?? null
    const examRequired = lv.requireExam && (!exam || exam.isActive)
    const minPassScore = exam?.minPassScore ?? 80
    const examEntry = examSummary[lv.id]
    const examPassed = examEntry?.passed ?? false
    const bestExamScore = examEntry?.bestScore ?? 0

    const isLocked = i > 0 && lv.sequentialLock && !prevLevelGraduated
    const lockReason = isLocked
      ? `Lulus Ujian ${prevLevelCode ?? 'sebelumnya'} (nilai min. ${prevLevelMinPass}%) untuk membuka ${lv.code}.`
      : null

    const units = curriculumUnits
      .filter((u) => u.isActive !== false && u.levelId === lv.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)

    const unitSummaries: UnitProgressSummary[] = []
    let prevUnitCompleted = true

    for (let uIdx = 0; uIdx < units.length; uIdx += 1) {
      const cu = units[uIdx]
      const legacyItems = allItems.filter(
        (it) =>
          it.curriculumUnitId === cu.id ||
          (it.curriculumUnitId == null &&
            cu.legacyUnitId != null &&
            it.parentUnitId === cu.legacyUnitId),
      )
      const stages = level1Stages.filter((s) => s.curriculumUnitId === cu.id)
      const activeSections = (cu.sections || []).filter((s) => s.isActive !== false)

      if (activeSections.length > 0) {
        const unitTopics = activeSections.flatMap((s) =>
          (s.topics || []).filter((t) => t.isActive !== false),
        )
        const totalCount = unitTopics.length + stages.length
        if (totalCount === 0) {
          unitSummaries.push({
            unit: cu,
            doneCount: 0,
            totalCount: 0,
            percent: 0,
            status: 'empty',
            materialCount: 0,
            stageCount: 0,
            legacyItems,
            stages,
          })
          continue
        }

        const topicsDone = unitTopics.filter((t) => completedTopicSet.has(t.id)).length
        const stagesDone = stages.filter((s) => progress.completedStages.includes(s.id)).length
        const doneCount = Math.max(0, Math.min(totalCount, topicsDone + stagesDone))
        const percent = Math.round((doneCount / totalCount) * 100)

        const unitLocked = isLocked || (uIdx > 0 && cu.sequentialLock && !prevUnitCompleted)
        const status: UnitStatus = unitLocked
          ? 'locked'
          : doneCount >= totalCount
            ? 'completed'
            : 'in_progress'

        unitSummaries.push({
          unit: cu,
          doneCount,
          totalCount,
          percent,
          status,
          materialCount: unitTopics.length,
          stageCount: stages.length,
          legacyItems,
          stages,
        })
        if (cu.sequentialLock) {
          prevUnitCompleted = status === 'completed'
        }
        continue
      }

      const totalCount = legacyItems.length + stages.length
      if (totalCount === 0) {
        unitSummaries.push({
          unit: cu,
          doneCount: 0,
          totalCount: 0,
          percent: 0,
          status: 'empty',
          materialCount: 0,
          stageCount: 0,
          legacyItems,
          stages,
        })
        continue
      }

      const itemsDone = legacyItems.filter((it) =>
        isLegacyItemCompleted(it, progress, hiraganaChars, dakutenChars, level1Stages),
      ).length
      const stagesDone = stages.filter((s) => progress.completedStages.includes(s.id)).length
      const doneCount = Math.max(0, Math.min(totalCount, itemsDone + stagesDone))
      const percent = Math.round((doneCount / totalCount) * 100)

      const unitLocked = isLocked || (uIdx > 0 && cu.sequentialLock && !prevUnitCompleted)
      const status: UnitStatus = unitLocked
        ? 'locked'
        : doneCount >= totalCount
          ? 'completed'
          : 'in_progress'

      unitSummaries.push({
        unit: cu,
        doneCount,
        totalCount,
        percent,
        status,
        materialCount: legacyItems.length,
        stageCount: stages.length,
        legacyItems,
        stages,
      })
      if (cu.sequentialLock) {
        prevUnitCompleted = status === 'completed'
      }
    }

    const countedUnits = unitSummaries.filter((u) => u.status !== 'empty')
    const completedUnits = countedUnits.filter((u) => u.status === 'completed').length
    const totalUnits = countedUnits.length
    const percent =
      totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : examPassed ? 100 : 0
    const allUnitsDone = totalUnits === 0 ? true : completedUnits >= totalUnits
    const isGraduated = !isLocked && allUnitsDone && (!examRequired || examPassed)

    results.push({
      level: lv,
      completedUnits,
      totalUnits,
      percent,
      examRequired,
      examPassed,
      bestExamScore,
      minPassScore,
      isLocked,
      lockReason,
      unitSummaries,
      allUnitsDone,
      isGraduated,
      exam,
    })

    prevLevelGraduated = isGraduated
    prevLevelCode = lv.code
    prevLevelMinPass = minPassScore
  }

  return results
}
