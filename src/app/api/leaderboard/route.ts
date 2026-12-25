import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { getSessionUser, toPublicPlayerKey } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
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

interface PeriodAggRow {
  playerKey: string
  totalScore: number
  totalXp: number
  rank: number
}

export async function GET(request: Request) {
  try {
    const session = await getSessionUser()
    const { searchParams } = new URL(request.url)
    const rawPeriod = searchParams.get('period')?.toLowerCase() ?? 'total'
    const period = rawPeriod === 'weekly' || rawPeriod === 'monthly' ? rawPeriod : 'total'
    const langParam = extractLanguageParam(request)
    const language = langParam ? await resolveLanguage(langParam) : null
    const reqPlayerKey = session
      ? `user-${session.email}`
      : (searchParams.get('playerKey')?.trim() || '')

    if (period === 'total') {
      const topPlayers = language
        ? await (async () => {
            const rows = await prisma.userLanguageProgress.findMany({
              where: { languageId: language.id },
              orderBy: [{ totalScore: 'desc' }, { xp: 'desc' }, { updatedAt: 'desc' }],
              take: 20,
              select: {
                playerKey: true,
                totalScore: true,
                xp: true,
                unlockedLevel: true,
                completedLevels: true,
                writtenChars: true,
                updatedAt: true,
              },
            })
            const pKeys = rows.map((r) => r.playerKey)
            const globals = pKeys.length
              ? await prisma.playerProgress.findMany({
                  where: { playerKey: { in: pKeys } },
                  select: { playerKey: true, playerName: true },
                })
              : []
            const nameMap = new Map(globals.map((g) => [g.playerKey, g.playerName]))
            return rows.map((r) => ({
              ...r,
              playerName: nameMap.get(r.playerKey) ?? 'Pemain Dojo',
            }))
          })()
        : await prisma.playerProgress.findMany({
            orderBy: [{ totalScore: 'desc' }, { xp: 'desc' }, { updatedAt: 'desc' }],
            take: 20,
            select: {
              playerKey: true,
              playerName: true,
              totalScore: true,
              xp: true,
              unlockedLevel: true,
              completedLevels: true,
              writtenChars: true,
              updatedAt: true,
            },
          })

      const keys = topPlayers.map((p) => p.playerKey)
      if (reqPlayerKey && !keys.includes(reqPlayerKey)) keys.push(reqPlayerKey)

      const recentLogs = keys.length
        ? await prisma.studyLog.findMany({
            where: {
              playerKey: { in: keys },
              ...(language ? { languageId: language.id } : {}),
              createdAt: { gte: new Date(Date.now() - 35 * 86400000) },
            },
            select: { playerKey: true, createdAt: true },
          })
        : []

      const datesByPlayer = new Map<string, Date[]>()
      for (const l of recentLogs) {
        const list = datesByPlayer.get(l.playerKey) ?? []
        list.push(l.createdAt)
        datesByPlayer.set(l.playerKey, list)
      }

      const leaders = topPlayers.map((p, idx) => ({
        rank: idx + 1,
        playerKey: toPublicPlayerKey(p.playerKey),
        isCurrentUser: Boolean(reqPlayerKey && p.playerKey === reqPlayerKey),
        playerName: p.playerName,
        totalScore: p.totalScore,
        xp: p.xp,
        unlockedLevel: p.unlockedLevel,
        completedCount: p.completedLevels.length,
        writtenCount: p.writtenChars.length,
        streakDays: computeDailyStreak(datesByPlayer.get(p.playerKey) ?? []),
      }))

      let myEntry = leaders.find((l) => l.isCurrentUser) ?? null
      if (!myEntry && reqPlayerKey) {
        const me = await prisma.playerProgress.findUnique({
          where: { playerKey: reqPlayerKey },
          select: {
            playerKey: true,
            playerName: true,
            totalScore: true,
            xp: true,
            unlockedLevel: true,
            completedLevels: true,
            writtenChars: true,
            updatedAt: true,
          },
        })
        if (me) {
          // Match exact tie-breaker order: totalScore DESC, xp DESC, updatedAt DESC
          const higherCount = await prisma.playerProgress.count({
            where: {
              OR: [
                { totalScore: { gt: me.totalScore } },
                { totalScore: me.totalScore, xp: { gt: me.xp } },
                { totalScore: me.totalScore, xp: me.xp, updatedAt: { gt: me.updatedAt } },
              ],
            },
          })
          myEntry = {
            rank: higherCount + 1,
            playerKey: toPublicPlayerKey(me.playerKey),
            isCurrentUser: true,
            playerName: me.playerName,
            totalScore: me.totalScore,
            xp: me.xp,
            unlockedLevel: me.unlockedLevel,
            completedCount: me.completedLevels.length,
            writtenCount: me.writtenChars.length,
            streakDays: computeDailyStreak(datesByPlayer.get(me.playerKey) ?? []),
          }
        }
      }

      return NextResponse.json({
        ok: true,
        period,
        myRank: myEntry?.rank ?? null,
        myEntry,
        leaders,
      })
    }

    // SQL-side aggregation for weekly (7 days) / monthly (30 days)
    const days = period === 'weekly' ? 7 : 30
    const since = new Date(Date.now() - days * 86400000)
    const langFilterSql = language
      ? Prisma.sql`AND "languageId" = ${language.id}`
      : Prisma.empty

    const topRows = await prisma.$queryRaw<PeriodAggRow[]>`
      WITH agg AS (
        SELECT
          "playerKey",
          SUM("score")::int AS "totalScore",
          SUM(
            CASE
              WHEN "xpEarned" > 0 THEN "xpEarned"
              ELSE GREATEST(5, ROUND("score"::numeric / 5))
            END
          )::int AS "totalXp"
        FROM "StudyLog"
        WHERE "createdAt" >= ${since} ${langFilterSql}
        GROUP BY "playerKey"
      ),
      ranked AS (
        SELECT
          "playerKey",
          "totalScore",
          "totalXp",
          ROW_NUMBER() OVER (ORDER BY "totalXp" DESC, "totalScore" DESC, "playerKey" ASC)::int AS "rank"
        FROM agg
      )
      SELECT "playerKey", "totalScore", "totalXp", "rank"
      FROM ranked
      ORDER BY "rank" ASC
      LIMIT 20
    `

    let myAggRow: PeriodAggRow | null =
      topRows.find((r) => reqPlayerKey && r.playerKey === reqPlayerKey) ?? null

    if (!myAggRow && reqPlayerKey) {
      const myRows = await prisma.$queryRaw<PeriodAggRow[]>`
        WITH agg AS (
          SELECT
            "playerKey",
            SUM("score")::int AS "totalScore",
            SUM(
              CASE
                WHEN "xpEarned" > 0 THEN "xpEarned"
                ELSE GREATEST(5, ROUND("score"::numeric / 5))
              END
            )::int AS "totalXp"
          FROM "StudyLog"
          WHERE "createdAt" >= ${since} ${langFilterSql}
          GROUP BY "playerKey"
        ),
        ranked AS (
          SELECT
            "playerKey",
            "totalScore",
            "totalXp",
            ROW_NUMBER() OVER (ORDER BY "totalXp" DESC, "totalScore" DESC, "playerKey" ASC)::int AS "rank"
          FROM agg
        )
        SELECT "playerKey", "totalScore", "totalXp", "rank"
        FROM ranked
        WHERE "playerKey" = ${reqPlayerKey}
        LIMIT 1
      `
      myAggRow = myRows[0] ?? null
    }

    const keysToFetch = topRows.map((r) => r.playerKey)
    if (myAggRow && !keysToFetch.includes(myAggRow.playerKey)) {
      keysToFetch.push(myAggRow.playerKey)
    }

    const [profiles, streakLogs] = keysToFetch.length
      ? await Promise.all([
          prisma.playerProgress.findMany({
            where: { playerKey: { in: keysToFetch } },
            select: {
              playerKey: true,
              playerName: true,
              unlockedLevel: true,
              completedLevels: true,
              writtenChars: true,
            },
          }),
          prisma.studyLog.findMany({
            where: {
              playerKey: { in: keysToFetch },
              ...(language ? { languageId: language.id } : {}),
              createdAt: { gte: since },
            },
            select: { playerKey: true, createdAt: true },
          }),
        ])
      : [[], []]

    type ProfileRow = {
      playerKey: string
      playerName: string
      unlockedLevel: number
      completedLevels: number[]
      writtenChars: string[]
    }
    const profileMap = new Map<string, ProfileRow>(
      (profiles as ProfileRow[]).map((p) => [p.playerKey, p]),
    )
    const datesByPlayer = new Map<string, Date[]>()
    for (const l of streakLogs) {
      const list = datesByPlayer.get(l.playerKey) ?? []
      list.push(l.createdAt)
      datesByPlayer.set(l.playerKey, list)
    }

    const leaders = topRows.map((row) => {
      const prof = profileMap.get(row.playerKey)
      return {
        rank: row.rank,
        playerKey: toPublicPlayerKey(row.playerKey),
        isCurrentUser: Boolean(reqPlayerKey && row.playerKey === reqPlayerKey),
        playerName: prof?.playerName ?? 'Pemain Dojo',
        totalScore: row.totalScore,
        xp: row.totalXp,
        unlockedLevel: prof?.unlockedLevel ?? 1,
        completedCount: prof?.completedLevels.length ?? 0,
        writtenCount: prof?.writtenChars.length ?? 0,
        streakDays: computeDailyStreak(datesByPlayer.get(row.playerKey) ?? []),
      }
    })

    const myEntry = myAggRow
      ? (leaders.find((l) => l.isCurrentUser) ?? {
          rank: myAggRow.rank,
          playerKey: toPublicPlayerKey(myAggRow.playerKey),
          isCurrentUser: true,
          playerName: profileMap.get(myAggRow.playerKey)?.playerName ?? 'Pemain Dojo',
          totalScore: myAggRow.totalScore,
          xp: myAggRow.totalXp,
          unlockedLevel: profileMap.get(myAggRow.playerKey)?.unlockedLevel ?? 1,
          completedCount: profileMap.get(myAggRow.playerKey)?.completedLevels.length ?? 0,
          writtenCount: profileMap.get(myAggRow.playerKey)?.writtenChars.length ?? 0,
          streakDays: computeDailyStreak(datesByPlayer.get(myAggRow.playerKey) ?? []),
        })
      : null

    return NextResponse.json({
      ok: true,
      period,
      myRank: myEntry?.rank ?? null,
      myEntry,
      leaders,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat papan peringkat.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
