import { NextResponse } from 'next/server'
import { getSessionUser, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

function computeDailyStreak(dates: Date[]): number {
  if (dates.length === 0) return 0
  const dayKeys = Array.from(
    new Set(dates.map((d) => new Date(d).toISOString().slice(0, 10))),
  ).sort((a, b) => (a > b ? -1 : 1))

  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)

  if (dayKeys[0] !== today && dayKeys[0] !== yesterday) {
    return 0
  }

  let streak = 1
  for (let i = 0; i < dayKeys.length - 1; i += 1) {
    const curr = new Date(dayKeys[i]).getTime()
    const next = new Date(dayKeys[i + 1]).getTime()
    if (Math.round((curr - next) / 86400000) === 1) {
      streak += 1
    } else {
      break
    }
  }
  return streak
}

export async function GET(request: Request) {
  try {
    const session = await getSessionUser()
    const { searchParams } = new URL(request.url)
    const playerKey = session ? `user-${session.email}` : searchParams.get('playerKey')?.trim()

    if (!playerKey) {
      return NextResponse.json({ ok: false, message: 'playerKey wajib diisi.' }, { status: 400 })
    }

    const whereClause = session
      ? { OR: [{ userId: session.userId }, { playerKey }] }
      : { playerKey }

    const [logs, agg] = await Promise.all([
      prisma.studyLog.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.studyLog.aggregate({
        where: whereClause,
        _sum: { durationSeconds: true },
      }),
    ])

    const streakDays = computeDailyStreak(logs.map((l) => l.createdAt))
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

    return NextResponse.json({
      ok: true,
      streakDays,
      totalDurationSeconds,
      dailyStats,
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
    const body = await request.json()
    const playerKey = session
      ? `user-${session.email}`
      : String(body.playerKey || '').trim()

    if (!playerKey) {
      return NextResponse.json({ ok: false, message: 'playerKey wajib diisi.' }, { status: 400 })
    }

    const mode = String(body.mode || 'Latihan').trim().slice(0, 60)
    const score = Math.max(0, Math.round(Number(body.score) || 0))
    const accuracy = Math.max(0, Math.min(100, Math.round(Number(body.accuracy ?? 100))))
    const durationSeconds = Math.max(
      0,
      Math.min(86400, Math.round(Number(body.durationSeconds) || 0)),
    )

    const created = await prisma.studyLog.create({
      data: {
        playerKey,
        userId: session ? session.userId : null,
        mode,
        score,
        accuracy,
        durationSeconds,
      },
    })

    return NextResponse.json({ ok: true, data: created })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan riwayat belajar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
