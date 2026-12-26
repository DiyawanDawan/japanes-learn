import { NextResponse } from 'next/server'
import { requirePortalAccess } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const sevenDaysAgo = new Date(Date.now() - 6 * 86400000)
    sevenDaysAgo.setUTCHours(0, 0, 0, 0)

    // Batch queries in small groups (max 4–5 concurrent) so we never exhaust the Prisma connection pool
    const [totalUsers, verifiedUsers, superAdmins, totalProgress, totalStudySessions] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { isVerified: true } }),
        prisma.user.count({ where: { role: 'super_admin' } }),
        prisma.playerProgress.count(),
        prisma.studyLog.count(),
      ])

    const [studyAgg, progressAgg, totalChars, basicChars, totalWords] = await Promise.all([
      prisma.studyLog.aggregate({
        _sum: { durationSeconds: true, xpEarned: true, score: true },
        _avg: { accuracy: true },
      }),
      prisma.playerProgress.aggregate({
        _sum: { xp: true, totalScore: true },
      }),
      prisma.hiraganaChar.count(),
      prisma.hiraganaChar.count({ where: { isDakuten: false } }),
      prisma.hiraganaWord.count(),
    ])

    const [totalStages, totalLevels, totalSentences, activeOtps, donationConfig] =
      await Promise.all([
        prisma.gameStage.count(),
        prisma.gameLevel.count(),
        prisma.readingSentence.count(),
        prisma.emailOtp.count({
          where: { usedAt: null, expiresAt: { gt: new Date() } },
        }),
        prisma.donationConfig.findUnique({ where: { id: 'default' } }),
      ])

    const [recentUsers, recentLogs, weeklyLogs, topModes, languageRows] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isVerified: true,
          createdAt: true,
          progress: {
            select: { xp: true, totalScore: true, unlockedLevel: true },
          },
        },
      }),
      prisma.studyLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          playerKey: true,
          mode: true,
          score: true,
          xpEarned: true,
          accuracy: true,
          durationSeconds: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
      }),
      prisma.studyLog.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true, durationSeconds: true, accuracy: true },
      }),
      prisma.studyLog.groupBy({
        by: ['mode'],
        _count: { _all: true },
        _avg: { accuracy: true },
        _sum: { durationSeconds: true },
        orderBy: { _count: { mode: 'desc' } },
        take: 6,
      }),
      prisma.language.findMany({
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          _count: {
            select: {
              units: true,
              chars: true,
              words: true,
              sentences: true,
              stages: true,
              userProgress: true,
            },
          },
        },
      }),
    ])

    const dailyMap = new Map<
      string,
      { sessions: number; durationSeconds: number; accuracySum: number }
    >()
    for (let i = 6; i >= 0; i -= 1) {
      const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
      dailyMap.set(key, { sessions: 0, durationSeconds: 0, accuracySum: 0 })
    }
    for (const log of weeklyLogs) {
      const key = new Date(log.createdAt).toISOString().slice(0, 10)
      const bucket = dailyMap.get(key)
      if (bucket) {
        bucket.sessions += 1
        bucket.durationSeconds += log.durationSeconds ?? 0
        bucket.accuracySum += log.accuracy
      }
    }

    const dailyTrend = Array.from(dailyMap.entries()).map(([date, b]) => ({
      date,
      sessions: b.sessions,
      minutes: Math.round(b.durationSeconds / 60),
      avgAccuracy: b.sessions > 0 ? Math.round(b.accuracySum / b.sessions) : 0,
    }))

    return NextResponse.json({
      ok: true,
      admin: auth.user,
      metrics: {
        totalUsers,
        verifiedUsers,
        unverifiedUsers: Math.max(0, totalUsers - verifiedUsers),
        superAdmins,
        totalProgress,
        guestProgress: Math.max(0, totalProgress - totalUsers),
        totalStudySessions,
        totalStudyMinutes: Math.round((studyAgg._sum.durationSeconds ?? 0) / 60),
        avgAccuracy: Math.round(studyAgg._avg.accuracy ?? 0),
        totalXp: progressAgg._sum.xp ?? 0,
        totalScore: progressAgg._sum.totalScore ?? 0,
        studyLogXp: studyAgg._sum.xpEarned ?? 0,
        totalChars,
        basicChars,
        dakutenChars: Math.max(0, totalChars - basicChars),
        totalWords,
        totalStages,
        totalLevels,
        totalSentences,
        activeOtps,
        donationActive: donationConfig?.isActive ?? false,
        totalLanguages: languageRows.filter((l) => l.isActive).length,
      },
      languageSummaries: languageRows.map((l) => ({
        id: l.id,
        code: l.code,
        name: l.name,
        flagEmoji: l.flagEmoji,
        isActive: l.isActive,
        units: l._count.units,
        chars: l._count.chars,
        words: l._count.words,
        sentences: l._count.sentences,
        stages: l._count.stages,
        learners: l._count.userProgress,
      })),
      dailyTrend,
      topModes: topModes.map((m) => ({
        mode: m.mode,
        sessions: m._count._all,
        avgAccuracy: Math.round(m._avg.accuracy ?? 0),
        minutes: Math.round((m._sum.durationSeconds ?? 0) / 60),
      })),
      recentUsers,
      recentLogs: recentLogs.map((l) => ({
        id: l.id,
        playerLabel: l.user?.name ?? l.playerKey,
        playerEmail: l.user?.email ?? null,
        mode: l.mode,
        score: l.score,
        xpEarned: l.xpEarned,
        accuracy: l.accuracy,
        durationSeconds: l.durationSeconds,
        createdAt: l.createdAt,
      })),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat ringkasan admin.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
