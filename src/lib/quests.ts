import prisma from '@/lib/prisma'

export const QUEST_PERIODS = ['daily', 'monthly'] as const
export type QuestPeriod = (typeof QUEST_PERIODS)[number]

export const QUEST_METRICS = [
  'streak_start',
  'sessions',
  'minutes',
  'xp',
  'speaking',
  'perfect_round',
] as const
export type QuestMetric = (typeof QUEST_METRICS)[number]

export const CHEST_TIERS = ['common', 'rare', 'jumbo'] as const
export type ChestTier = (typeof CHEST_TIERS)[number]

export interface StreakDayEntry {
  date: string // YYYY-MM-DD (UTC)
  status: 'active' | 'frozen' | 'empty'
}

export function getPeriodKey(period: string, date: Date = new Date()): string {
  const iso = date.toISOString()
  return period === 'monthly' ? iso.slice(0, 7) : iso.slice(0, 10)
}

export function utcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

export function shiftUtcDateKey(dateKey: string, deltaDays: number): string {
  const ms = new Date(`${dateKey}T00:00:00.000Z`).getTime() + deltaDays * 86400000
  return new Date(ms).toISOString().slice(0, 10)
}

/**
 * Computes global daily streak across all languages, supporting persisted Streak Freeze dates
 * and auto-consuming up to 1 available freeze when yesterday was missed.
 */
export function computeStreakWithFreeze(
  activeDates: Date[],
  existingFrozenDates: string[],
  freezeCount: number,
  now: Date = new Date(),
): {
  streakDays: number
  weekDays: StreakDayEntry[]
  updatedFrozenDates: string[]
  updatedFreezeCount: number
  usedFreezeAuto: boolean
} {
  const activeSet = new Set(activeDates.map((d) => utcDateKey(new Date(d))))
  const frozenSet = new Set(existingFrozenDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))

  const today = utcDateKey(now)
  const yesterday = shiftUtcDateKey(today, -1)
  const twoDaysAgo = shiftUtcDateKey(today, -2)

  let updatedFreezeCount = Math.max(0, freezeCount)
  let usedFreezeAuto = false

  // Auto-consume 1 freeze if user studied 2 days ago, missed yesterday, and has stock left
  if (
    !activeSet.has(yesterday) &&
    !frozenSet.has(yesterday) &&
    activeSet.has(twoDaysAgo) &&
    updatedFreezeCount > 0
  ) {
    frozenSet.add(yesterday)
    updatedFreezeCount -= 1
    usedFreezeAuto = true
  }

  // Build 7-day strip (oldest -> today)
  const weekDays: StreakDayEntry[] = []
  for (let i = 6; i >= 0; i -= 1) {
    const key = shiftUtcDateKey(today, -i)
    const status: StreakDayEntry['status'] = activeSet.has(key)
      ? 'active'
      : frozenSet.has(key)
        ? 'frozen'
        : 'empty'
    weekDays.push({ date: key, status })
  }

  // Count consecutive streak backwards from today (or yesterday if today not yet played)
  let cursor = activeSet.has(today) || frozenSet.has(today) ? today : yesterday
  let streakDays = 0
  while (activeSet.has(cursor) || frozenSet.has(cursor)) {
    if (activeSet.has(cursor)) streakDays += 1
    cursor = shiftUtcDateKey(cursor, -1)
    if (streakDays > 3650) break
  }

  const updatedFrozenDates = Array.from(frozenSet).sort().slice(-90)
  return {
    streakDays,
    weekDays,
    updatedFrozenDates,
    updatedFreezeCount,
    usedFreezeAuto,
  }
}

export interface StudyLogQuestDelta {
  playerKey: string
  userId: string | null
  languageId: string
  mode: string
  xpEarned: number
  accuracy: number
  durationSeconds: number
  createdAt: Date
}

function metricIncrementForLog(metricType: string, log: StudyLogQuestDelta): number {
  const modeLower = log.mode.toLowerCase()
  switch (metricType) {
    case 'streak_start':
      return 1
    case 'sessions':
      return 1
    case 'minutes':
      return Math.max(0, Math.round(log.durationSeconds / 60))
    case 'xp':
      return Math.max(0, log.xpEarned)
    case 'speaking':
      return modeLower.includes('bicara') ||
        modeLower.includes('ucapkan') ||
        modeLower.includes('voice') ||
        modeLower.includes('speak')
        ? 1
        : 0
    case 'perfect_round':
      return log.accuracy >= 100 ? 1 : 0
    default:
      return 0
  }
}

/**
 * Advances matching global & language-specific active quests for a newly recorded study log.
 */
export async function advanceQuestsForStudyLog(log: StudyLogQuestDelta): Promise<void> {
  const quests = await prisma.questTemplate.findMany({
    where: {
      isActive: true,
      OR: [{ languageId: null }, { languageId: log.languageId }],
    },
  })

  if (quests.length === 0) return

  for (const quest of quests) {
    const delta = metricIncrementForLog(quest.metricType, log)
    if (delta <= 0) continue

    const languageScope = quest.languageId ?? 'global'
    const periodKey = getPeriodKey(quest.period, log.createdAt)

    const existing = await prisma.userQuestProgress.findUnique({
      where: {
        playerKey_questId_languageScope_periodKey: {
          playerKey: log.playerKey,
          questId: quest.id,
          languageScope,
          periodKey,
        },
      },
    })

    const nextVal = Math.min(
      quest.targetValue,
      (existing?.currentValue ?? 0) + delta,
    )
    const isNowComplete = nextVal >= quest.targetValue

    if (existing) {
      if (existing.currentValue >= quest.targetValue && existing.completedAt) continue
      await prisma.userQuestProgress.update({
        where: { id: existing.id },
        data: {
          currentValue: nextVal,
          userId: existing.userId ?? log.userId,
          completedAt: existing.completedAt ?? (isNowComplete ? log.createdAt : null),
        },
      })
    } else {
      await prisma.userQuestProgress.create({
        data: {
          playerKey: log.playerKey,
          userId: log.userId,
          languageScope,
          questId: quest.id,
          periodKey,
          currentValue: nextVal,
          completedAt: isNowComplete ? log.createdAt : null,
        },
      })
    }
  }
}
