import { NextResponse } from 'next/server'
import { getSessionUser, hasValidDatabaseUrl, isReservedUserPlayerKey } from '@/lib/auth'
import { summarizeLevelExamAttempts } from '@/lib/curriculum'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum dikonfigurasi.' },
      { status: 503 },
    )
  }

  try {
    const session = await getSessionUser()
    const { searchParams } = new URL(request.url)
    const levelId = searchParams.get('levelId')?.trim() || ''
    const playerKey = session ? `user-${session.email}` : searchParams.get('playerKey')?.trim() || ''

    if (!levelId) {
      return NextResponse.json({ ok: false, message: 'levelId wajib diisi.' }, { status: 400 })
    }
    if (!session && playerKey && isReservedUserPlayerKey(playerKey)) {
      return NextResponse.json(
        { ok: false, message: 'Silakan masuk untuk mengakses riwayat ujian akun ini.' },
        { status: 403 },
      )
    }

    const level = await prisma.languageLevel.findUnique({
      where: { id: levelId },
      include: {
        exam: true,
        units: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
          select: { id: true, title: true },
        },
      },
    })

    if (!level) {
      return NextResponse.json({ ok: false, message: 'Jenjang tidak ditemukan.' }, { status: 404 })
    }

    let attempts: Array<{
      id: string
      levelId: string
      scorePercent: number
      correctCount: number
      totalQuestions: number
      minPassScore: number
      durationSeconds: number
      passed: boolean
      createdAt: Date
    }> = []
    if (playerKey) {
      attempts = await prisma.userLevelExamAttempt.findMany({
        where: { playerKey, levelId: level.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          levelId: true,
          scorePercent: true,
          correctCount: true,
          totalQuestions: true,
          minPassScore: true,
          durationSeconds: true,
          passed: true,
          createdAt: true,
        },
      })
    }

    const todayStart = new Date()
    todayStart.setUTCHours(0, 0, 0, 0)
    const attemptsToday = attempts.filter((a) => a.createdAt >= todayStart).length
    const maxPerDay = level.exam?.maxAttemptsPerDay ?? 0
    const attemptsRemainingToday =
      maxPerDay > 0 ? Math.max(0, maxPerDay - attemptsToday) : null

    const summary = summarizeLevelExamAttempts(attempts)[level.id] ?? {
      levelId: level.id,
      bestScore: 0,
      attemptCount: 0,
      passed: false,
      lastAttemptAt: null,
    }

    return NextResponse.json({
      ok: true,
      level: {
        id: level.id,
        code: level.code,
        name: level.name,
        requireExam: level.requireExam,
      },
      exam: level.exam,
      summary,
      attemptsToday,
      attemptsRemainingToday,
      history: attempts,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat ujian jenjang.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
