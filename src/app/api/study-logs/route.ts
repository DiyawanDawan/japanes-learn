import { NextResponse } from 'next/server'
import { getSessionUser, isReservedUserPlayerKey, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'
import { advanceQuestsForStudyLog, computeStreakWithFreeze } from '@/lib/quests'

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
        { ok: false, message: 'Silakan masuk untuk melihat riwayat akun ini.' },
        { status: 403 },
      )
    }

    const scope = searchParams.get('scope')?.trim().toLowerCase()
    const langParam = extractLanguageParam(request)
    const language = scope === 'all' ? null : await resolveLanguage(langParam)

    const whereClause = {
      ...(session ? { OR: [{ userId: session.userId }, { playerKey }] } : { playerKey }),
      ...(language ? { languageId: language.id } : {}),
    }

    const globalLogWhere = session ? { OR: [{ userId: session.userId }, { playerKey }] } : { playerKey }
    const [logs, agg, globalDatesRows, progressRow] = await Promise.all([
      prisma.studyLog.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.studyLog.aggregate({
        where: whereClause,
        _sum: { durationSeconds: true },
      }),
      prisma.studyLog.findMany({
        where: globalLogWhere,
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 365,
      }),
      session
        ? prisma.playerProgress.findFirst({
            where: { OR: [{ userId: session.userId }, { playerKey }] },
            select: { id: true, streakFreezeCount: true, streakFrozenDates: true },
          })
        : prisma.playerProgress.findUnique({
            where: { playerKey },
            select: { id: true, streakFreezeCount: true, streakFrozenDates: true },
          }),
    ])

    const streakResult = computeStreakWithFreeze(
      globalDatesRows.map((r) => r.createdAt),
      progressRow?.streakFrozenDates ?? [],
      progressRow?.streakFreezeCount ?? 1,
    )
    if (streakResult.usedFreezeAuto && progressRow) {
      await prisma.playerProgress
        .update({
          where: { id: progressRow.id },
          data: {
            streakFreezeCount: streakResult.updatedFreezeCount,
            streakFrozenDates: streakResult.updatedFrozenDates,
          },
        })
        .catch(() => {})
    }
    const streakDays = streakResult.streakDays
    const totalDurationSeconds = agg._sum.durationSeconds ?? 0

    // Build 7-day chart summary (oldest -> today)
    const dailyMap = new Map<
      string,
      { totalSeconds: number; sessions: number; accuracySum: number }
    >()
    for (let i = 6; i >= 0; i -= 1) {
      const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
      dailyMap.set(key, { totalSeconds: 0, sessions: 0, accuracySum: 0 })
    }
    for (const log of logs) {
      const key = new Date(log.createdAt).toISOString().slice(0, 10)
      const entry = dailyMap.get(key)
      if (entry) {
        entry.totalSeconds += log.durationSeconds ?? 0
        entry.sessions += 1
        entry.accuracySum += log.accuracy
      }
    }

    const dailyStats = Array.from(dailyMap.entries()).map(([date, stat]) => ({
      date,
      totalSeconds: stat.totalSeconds,
      sessions: stat.sessions,
      avgAccuracy:
        stat.sessions > 0 ? Math.round(stat.accuracySum / stat.sessions) : 0,
    }))

    // Build 28-day activity heatmap (oldest -> today) & 4-week accuracy trend
    const map28 = new Map<string, number>()
    for (let i = 27; i >= 0; i -= 1) {
      const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
      map28.set(key, 0)
    }
    const weekBuckets = [
      { sum: 0, count: 0 },
      { sum: 0, count: 0 },
      { sum: 0, count: 0 },
      { sum: 0, count: 0 },
    ]
    const nowMs = Date.now()
    for (const log of logs) {
      const key = new Date(log.createdAt).toISOString().slice(0, 10)
      if (map28.has(key)) {
        map28.set(key, (map28.get(key) ?? 0) + 1)
      }
      const daysAgo = Math.floor((nowMs - new Date(log.createdAt).getTime()) / 86400000)
      if (daysAgo >= 0 && daysAgo < 28) {
        const weekIdx = 3 - Math.floor(daysAgo / 7)
        weekBuckets[weekIdx].sum += log.accuracy
        weekBuckets[weekIdx].count += 1
      }
    }
    const heatmap28 = Array.from(map28.values())
    const weeklyTrend = weekBuckets.map((b) =>
      b.count > 0 ? Math.round(b.sum / b.count) : 0,
    )

    const modeMap = new Map<string, { sessions: number; accuracySum: number; bestScore: number }>()
    for (const log of logs) {
      const cur = modeMap.get(log.mode) ?? { sessions: 0, accuracySum: 0, bestScore: 0 }
      cur.sessions += 1
      cur.accuracySum += log.accuracy
      if (log.score > cur.bestScore) cur.bestScore = log.score
      modeMap.set(log.mode, cur)
    }
    const modeStats = Array.from(modeMap.entries())
      .map(([mode, stat]) => ({
        mode,
        sessions: stat.sessions,
        avgAccuracy: Math.round(stat.accuracySum / stat.sessions),
        bestScore: stat.bestScore,
      }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6)

    return NextResponse.json({
      ok: true,
      streakDays,
      weekDays: streakResult.weekDays,
      streakFreezeCount: streakResult.updatedFreezeCount,
      usedFreezeAuto: streakResult.usedFreezeAuto,
      totalDurationSeconds,
      dailyStats,
      heatmap28,
      weeklyTrend,
      modeStats,
      logs: logs.slice(0, 10),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat riwayat belajar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  try {
    const session = await getSessionUser()
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body))
    const playerKey = session
      ? `user-${session.email}`
      : String(body.playerKey || '').trim().slice(0, 80)

    if (!playerKey) {
      return NextResponse.json({ ok: false, message: 'playerKey wajib diisi.' }, { status: 400 })
    }

    if (!session && isReservedUserPlayerKey(playerKey)) {
      return NextResponse.json(
        { ok: false, message: 'Silakan masuk untuk menyimpan riwayat akun ini.' },
        { status: 403 },
      )
    }

    const mode = String(body.mode || 'Latihan').trim().slice(0, 60)
    const score = Math.max(0, Math.min(100000, Math.round(Number(body.score) || 0)))
    const xpEarned = Math.max(0, Math.min(5000, Math.round(Number(body.xpEarned) || 0)))
    const accuracy = Math.max(0, Math.min(100, Math.round(Number(body.accuracy ?? 100))))
    const durationSeconds = Math.max(
      0,
      Math.min(86400, Math.round(Number(body.durationSeconds) || 0)),
    )

    const clientEventId =
      typeof body.clientEventId === 'string' && body.clientEventId.trim()
        ? body.clientEventId.trim().slice(0, 100)
        : null

    if (clientEventId) {
      const existing = await prisma.studyLog.findUnique({
        where: { clientEventId },
      })
      if (existing) {
        return NextResponse.json({ ok: true, deduplicated: true, data: existing })
      }
    }

    let createdAt: Date | undefined
    if (typeof body.createdAt === 'string' && body.createdAt.trim()) {
      const parsed = new Date(body.createdAt)
      if (!Number.isNaN(parsed.getTime()) && parsed.getTime() <= Date.now() + 5 * 60 * 1000) {
        createdAt = parsed
      }
    }

    const created = await prisma.studyLog.create({
      data: {
        playerKey,
        userId: session ? session.userId : null,
        languageId: language.id,
        mode,
        score,
        xpEarned,
        accuracy,
        durationSeconds,
        ...(clientEventId ? { clientEventId } : {}),
        ...(createdAt ? { createdAt } : {}),
      },
    })

    // Advance active global & language-specific quests without breaking log persistence
    await advanceQuestsForStudyLog({
      playerKey,
      userId: session ? session.userId : null,
      languageId: language.id,
      mode,
      xpEarned,
      accuracy,
      durationSeconds,
      createdAt: created.createdAt,
    }).catch(() => {})

    return NextResponse.json({ ok: true, data: created })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan riwayat belajar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
