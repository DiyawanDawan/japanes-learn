import { NextResponse } from 'next/server'
import { getSessionUser, isReservedUserPlayerKey } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'
import { computeStreakWithFreeze, getPeriodKey } from '@/lib/quests'

export async function GET(request: Request) {
  try {
    const session = await getSessionUser()
    const { searchParams } = new URL(request.url)
    const playerKey = session ? `user-${session.email}` : searchParams.get('playerKey')?.trim()

    if (!playerKey) {
      return NextResponse.json({ ok: false, message: 'playerKey wajib diisi.' }, { status: 400 })
    }
    if (!session && isReservedUserPlayerKey(playerKey)) {
      return NextResponse.json(
        { ok: false, message: 'Silakan masuk untuk melihat misi akun ini.' },
        { status: 403 },
      )
    }

    const language = await resolveLanguage(extractLanguageParam(request))
    const now = new Date()
    const dailyKey = getPeriodKey('daily', now)
    const monthlyKey = getPeriodKey('monthly', now)

    const [templates, progressRows, globalLogDates, playerRow] = await Promise.all([
      prisma.questTemplate.findMany({
        where: {
          isActive: true,
          OR: [{ languageId: null }, { languageId: language.id }],
        },
        orderBy: [{ period: 'asc' }, { sortOrder: 'asc' }],
      }),
      prisma.userQuestProgress.findMany({
        where: {
          playerKey,
          languageScope: { in: ['global', language.id] },
          periodKey: { in: [dailyKey, monthlyKey] },
        },
      }),
      prisma.studyLog.findMany({
        where: session ? { OR: [{ userId: session.userId }, { playerKey }] } : { playerKey },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 365,
      }),
      session
        ? prisma.playerProgress.findFirst({
            where: { OR: [{ userId: session.userId }, { playerKey }] },
            select: {
              streakFreezeCount: true,
              streakFrozenDates: true,
              energy: true,
              energyUpdatedAt: true,
            },
          })
        : prisma.playerProgress.findUnique({
            where: { playerKey },
            select: {
              streakFreezeCount: true,
              streakFrozenDates: true,
              energy: true,
              energyUpdatedAt: true,
            },
          }),
    ])

    const progressMap = new Map<string, (typeof progressRows)[number]>()
    for (const row of progressRows) {
      progressMap.set(`${row.questId}:${row.languageScope}:${row.periodKey}`, row)
    }

    const quests = templates.map((t) => {
      const scope = t.languageId ?? 'global'
      const pKey = t.period === 'monthly' ? monthlyKey : dailyKey
      const p = progressMap.get(`${t.id}:${scope}:${pKey}`)
      const currentValue = Math.min(t.targetValue, p?.currentValue ?? 0)
      return {
        id: t.id,
        code: t.code,
        languageId: t.languageId,
        languageScope: scope,
        period: t.period,
        periodKey: pKey,
        metricType: t.metricType,
        title: t.title,
        subtitle: t.subtitle,
        targetValue: t.targetValue,
        currentValue,
        rewardXp: t.rewardXp,
        rewardFreeze: t.rewardFreeze,
        chestTier: t.chestTier,
        iconKey: t.iconKey,
        completed: Boolean(p?.completedAt) || currentValue >= t.targetValue,
        claimed: Boolean(p?.claimedAt),
        completedAt: p?.completedAt ?? null,
        claimedAt: p?.claimedAt ?? null,
      }
    })

    const streak = computeStreakWithFreeze(
      globalLogDates.map((d) => d.createdAt),
      playerRow?.streakFrozenDates ?? [],
      playerRow?.streakFreezeCount ?? 1,
      now,
    )

    return NextResponse.json({
      ok: true,
      language,
      dailyPeriodKey: dailyKey,
      monthlyPeriodKey: monthlyKey,
      streak: {
        days: streak.streakDays,
        weekDays: streak.weekDays,
        freezeCount: streak.updatedFreezeCount,
      },
      energy: playerRow?.energy ?? 25,
      quests,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar misi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
