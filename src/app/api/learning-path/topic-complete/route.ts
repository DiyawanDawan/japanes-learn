import { NextResponse } from 'next/server'
import {
  getSessionUser,
  hasValidDatabaseUrl,
  isReservedUserPlayerKey,
  verifySameOrigin,
} from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum dikonfigurasi.' },
      { status: 503 },
    )
  }

  try {
    const session = await getSessionUser()
    const body = (await request.json()) as Record<string, unknown>
    const playerKey = session
      ? `user-${session.email}`
      : String(body.playerKey || '').trim().slice(0, 80)
    const topicId = String(body.topicId || '').trim()
    const accuracy = Math.max(0, Math.min(100, Math.round(Number(body.accuracy ?? 100))))
    const durationSeconds = Math.max(0, Math.min(7200, Math.round(Number(body.durationSeconds ?? 0))))
    const clientEventId =
      typeof body.clientEventId === 'string' && body.clientEventId.trim()
        ? body.clientEventId.trim().slice(0, 120)
        : null

    if (!playerKey || !topicId) {
      return NextResponse.json(
        { ok: false, message: 'playerKey dan topicId wajib diisi.' },
        { status: 400 },
      )
    }
    if (!session && isReservedUserPlayerKey(playerKey)) {
      return NextResponse.json(
        { ok: false, message: 'Silakan masuk untuk menyimpan progres pelajaran.' },
        { status: 403 },
      )
    }

    if (clientEventId) {
      const dedup = await prisma.userTopicProgress.findUnique({
        where: { clientEventId },
      })
      if (dedup) {
        const completedRows = await prisma.userTopicProgress.findMany({
          where: { playerKey, languageId: dedup.languageId, isCompleted: true },
          select: { topicId: true },
        })
        return NextResponse.json({
          ok: true,
          deduplicated: true,
          rewardXpGranted: 0,
          completedTopicIds: completedRows.map((r) => r.topicId),
        })
      }
    }

    const topic = await prisma.sectionTopic.findUnique({
      where: { id: topicId },
      include: {
        section: {
          select: { id: true, unitId: true, xpReward: true },
        },
      },
    })
    if (!topic) {
      return NextResponse.json({ ok: false, message: 'Pembahasan tidak ditemukan.' }, { status: 404 })
    }

    const existing = await prisma.userTopicProgress.findUnique({
      where: {
        playerKey_topicId: {
          playerKey,
          topicId: topic.id,
        },
      },
    })
    const isFirstCompletion = !existing?.isCompleted
    const rewardXp = isFirstCompletion ? topic.xpReward : 5

    await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.userTopicProgress.update({
          where: { id: existing.id },
          data: {
            isCompleted: true,
            bestAccuracy: Math.max(existing.bestAccuracy, accuracy),
            attempts: existing.attempts + 1,
            ...(clientEventId ? { clientEventId } : {}),
            completedAt: new Date(),
          },
        })
      } else {
        await tx.userTopicProgress.create({
          data: {
            playerKey,
            userId: session?.userId ?? null,
            languageId: topic.languageId,
            topicId: topic.id,
            isCompleted: true,
            bestAccuracy: accuracy,
            attempts: 1,
            ...(clientEventId ? { clientEventId } : {}),
          },
        })
      }

      if (rewardXp > 0) {
        await tx.userLanguageProgress.upsert({
          where: {
            playerKey_languageId: {
              playerKey,
              languageId: topic.languageId,
            },
          },
          create: {
            playerKey,
            userId: session?.userId ?? null,
            languageId: topic.languageId,
            xp: rewardXp,
            totalScore: accuracy,
          },
          update: {
            xp: { increment: rewardXp },
            totalScore: { increment: accuracy },
          },
        })

        const globalRec = session
          ? await tx.playerProgress.findFirst({
              where: { OR: [{ userId: session.userId }, { playerKey }] },
              select: { id: true },
            })
          : await tx.playerProgress.findUnique({
              where: { playerKey },
              select: { id: true },
            })

        if (globalRec) {
          await tx.playerProgress.update({
            where: { id: globalRec.id },
            data: {
              xp: { increment: rewardXp },
              totalScore: { increment: accuracy },
              lastSyncedAt: new Date(),
            },
          })
        } else {
          await tx.playerProgress.create({
            data: {
              playerKey,
              userId: session?.userId ?? null,
              xp: rewardXp,
              totalScore: accuracy,
              lastSyncedAt: new Date(),
            },
          })
        }
      }

      await tx.studyLog.create({
        data: {
          playerKey,
          userId: session?.userId ?? null,
          languageId: topic.languageId,
          mode: 'topic_practice',
          score: accuracy,
          xpEarned: rewardXp,
          accuracy,
          durationSeconds,
        },
      })
    })

    const [sectionTopics, completedInLang] = await Promise.all([
      prisma.sectionTopic.findMany({
        where: { sectionId: topic.sectionId, isActive: true },
        select: { id: true },
      }),
      prisma.userTopicProgress.findMany({
        where: { playerKey, languageId: topic.languageId, isCompleted: true },
        select: { topicId: true },
      }),
    ])

    const completedSet = new Set(completedInLang.map((r) => r.topicId))
    const sectionDoneCount = sectionTopics.filter((t) => completedSet.has(t.id)).length

    return NextResponse.json({
      ok: true,
      topicId: topic.id,
      sectionId: topic.sectionId,
      sectionDoneTopics: sectionDoneCount,
      sectionTotalTopics: sectionTopics.length,
      sectionCompleted: sectionTopics.length > 0 && sectionDoneCount >= sectionTopics.length,
      rewardXpGranted: rewardXp,
      completedTopicIds: Array.from(completedSet),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan progres pembahasan.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
