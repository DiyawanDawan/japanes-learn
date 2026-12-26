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
    const levelId = String(body.levelId || '').trim()

    if (!playerKey || !levelId) {
      return NextResponse.json(
        { ok: false, message: 'playerKey dan levelId wajib diisi.' },
        { status: 400 },
      )
    }
    if (!session && isReservedUserPlayerKey(playerKey)) {
      return NextResponse.json(
        { ok: false, message: 'Silakan masuk untuk mengirim hasil ujian.' },
        { status: 403 },
      )
    }

    const clientEventId =
      typeof body.clientEventId === 'string' && body.clientEventId.trim()
        ? body.clientEventId.trim().slice(0, 120)
        : null

    if (clientEventId) {
      const existingAttempt = await prisma.userLevelExamAttempt.findUnique({
        where: { clientEventId },
      })
      if (existingAttempt) {
        return NextResponse.json({
          ok: true,
          deduplicated: true,
          passed: existingAttempt.passed,
          scorePercent: existingAttempt.scorePercent,
          minPassScore: existingAttempt.minPassScore,
          rewardXpGranted: 0,
          attempt: existingAttempt,
        })
      }
    }

    const level = await prisma.languageLevel.findUnique({
      where: { id: levelId },
      include: { exam: true },
    })
    if (!level || !level.exam) {
      return NextResponse.json(
        { ok: false, message: 'Ujian jenjang tidak ditemukan.' },
        { status: 404 },
      )
    }
    const exam = level.exam

    // Check daily attempt limit if configured
    if (exam.maxAttemptsPerDay > 0) {
      const todayStart = new Date()
      todayStart.setUTCHours(0, 0, 0, 0)
      const todayCount = await prisma.userLevelExamAttempt.count({
        where: { playerKey, levelId: level.id, createdAt: { gte: todayStart } },
      })
      if (todayCount >= exam.maxAttemptsPerDay) {
        return NextResponse.json(
          {
            ok: false,
            limitReached: true,
            message: `Batas percobaan harian (${exam.maxAttemptsPerDay}x) telah tercapai. Coba lagi besok.`,
          },
          { status: 429 },
        )
      }
    }

    const totalQuestions = Math.max(1, Math.min(200, Math.round(Number(body.totalQuestions) || 0)))
    const correctCount = Math.max(
      0,
      Math.min(totalQuestions, Math.round(Number(body.correctCount) || 0)),
    )
    const durationSeconds = Math.max(
      0,
      Math.min(14400, Math.round(Number(body.durationSeconds) || 0)),
    )
    const weakSummary =
      body.weakSummary && typeof body.weakSummary === 'object' && !Array.isArray(body.weakSummary)
        ? (body.weakSummary as Record<string, unknown>)
        : {}

    // Server-side truth: never trust client-provided `passed` or `scorePercent`
    const scorePercent = Math.round((correctCount / totalQuestions) * 100)
    const passed = scorePercent >= exam.minPassScore

    const alreadyPassedBefore = await prisma.userLevelExamAttempt.findFirst({
      where: { playerKey, levelId: level.id, passed: true },
      select: { id: true },
    })

    const attempt = await prisma.userLevelExamAttempt.create({
      data: {
        playerKey,
        userId: session ? session.userId : null,
        languageId: level.languageId,
        levelId: level.id,
        examId: exam.id,
        scorePercent,
        correctCount,
        totalQuestions,
        minPassScore: exam.minPassScore,
        durationSeconds,
        passed,
        weakSummary: weakSummary as object,
        clientEventId,
      },
    })

    // Grant reward XP only on first-time graduation pass
    let rewardXpGranted = 0
    if (passed && !alreadyPassedBefore && exam.rewardXp > 0) {
      rewardXpGranted = exam.rewardXp
      await prisma.userLanguageProgress.upsert({
        where: { playerKey_languageId: { playerKey, languageId: level.languageId } },
        create: {
          playerKey,
          userId: session ? session.userId : undefined,
          languageId: level.languageId,
          xp: rewardXpGranted,
          xpRewardBonus: rewardXpGranted,
        },
        update: {
          xp: { increment: rewardXpGranted },
          xpRewardBonus: { increment: rewardXpGranted },
        },
      })
      await prisma.playerProgress.upsert({
        where: { playerKey },
        create: {
          playerKey,
          userId: session ? session.userId : undefined,
          xp: rewardXpGranted,
        },
        update: {
          xp: { increment: rewardXpGranted },
        },
      })
    }

    return NextResponse.json({
      ok: true,
      passed,
      scorePercent,
      minPassScore: exam.minPassScore,
      rewardXpGranted,
      attempt,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan hasil ujian.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
