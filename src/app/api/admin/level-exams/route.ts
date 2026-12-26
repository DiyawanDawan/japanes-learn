import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { ensureDefaultExamForLevel } from '@/lib/curriculum'
import { canEditLevel, forbiddenResponse } from '@/lib/rbac'
import prisma from '@/lib/prisma'

function parseIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value.map((v) => String(v).trim()).filter(Boolean)))
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const levelId = searchParams.get('levelId')?.trim() || ''
    if (!levelId) {
      return NextResponse.json({ ok: false, message: 'levelId wajib diisi.' }, { status: 400 })
    }

    const level = await prisma.languageLevel.findUnique({
      where: { id: levelId },
      include: { language: { select: { id: true, code: true, name: true } } },
    })
    if (!level) {
      return NextResponse.json({ ok: false, message: 'Jenjang tidak ditemukan.' }, { status: 404 })
    }

    const exam = await ensureDefaultExamForLevel({
      levelId: level.id,
      languageId: level.languageId,
      languageCode: level.language.code,
      levelCode: level.code,
      levelName: level.name,
    })

    const [stats, words, sentences] = await Promise.all([
      prisma.userLevelExamAttempt.aggregate({
        where: { levelId: level.id },
        _count: true,
        _avg: { scorePercent: true },
      }),
      prisma.hiraganaWord.findMany({
        where: { languageId: level.languageId },
        orderBy: { order: 'asc' },
        select: { id: true, word: true, romaji: true, meaningId: true, script: true },
      }),
      prisma.readingSentence.findMany({
        where: { languageId: level.languageId },
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
        select: { id: true, sentence: true, romaji: true, meaningId: true, level: true, script: true },
      }),
    ])

    const passedCount = await prisma.userLevelExamAttempt.count({
      where: { levelId: level.id, passed: true },
    })

    return NextResponse.json({
      ok: true,
      data: exam,
      requireExam: level.requireExam,
      stats: {
        totalAttempts: stats._count,
        passedCount,
        averageScore: Math.round(stats._avg.scorePercent ?? 0),
      },
      availableWords: words,
      availableSentences: sentences,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat pengaturan ujian.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const levelId = String(body.levelId || '').trim()
    if (!levelId) {
      return NextResponse.json({ ok: false, message: 'levelId wajib diisi.' }, { status: 400 })
    }

    const level = await prisma.languageLevel.findUnique({
      where: { id: levelId },
      include: { language: { select: { id: true, code: true } } },
    })
    if (!level) {
      return NextResponse.json({ ok: false, message: 'Jenjang tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLevel(auth.user, level.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah ujian pada level ini.')
    }

    const title = String(body.title || `Ujian Kelulusan ${level.code}`).trim().slice(0, 140)
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 400)
        : null
    const questionCount = Math.max(1, Math.min(100, Math.round(Number(body.questionCount) || 20)))
    const minPassScore = Math.max(1, Math.min(100, Math.round(Number(body.minPassScore) || 80)))
    const timeLimitSeconds = Math.max(
      0,
      Math.min(7200, Math.round(Number(body.timeLimitSeconds ?? 900))),
    )
    const maxAttemptsPerDay = Math.max(
      0,
      Math.min(50, Math.round(Number(body.maxAttemptsPerDay) || 0)),
    )
    const includeChars = body.includeChars !== false
    const includeWords = body.includeWords !== false
    const includeSentences = body.includeSentences !== false
    const includeListening = body.includeListening === true
    const rewardXp = Math.max(0, Math.min(2000, Math.round(Number(body.rewardXp ?? 150))))
    const isActive = body.isActive !== false
    const selectedWordIds = parseIdList(body.selectedWordIds)
    const selectedSentenceIds = parseIdList(body.selectedSentenceIds)

    if (!includeChars && !includeWords && !includeSentences && !includeListening) {
      return NextResponse.json(
        { ok: false, message: 'Minimal pilih 1 jenis soal untuk ujian.' },
        { status: 400 },
      )
    }

    if (typeof body.requireExam === 'boolean') {
      await prisma.languageLevel.update({
        where: { id: level.id },
        data: { requireExam: body.requireExam },
      })
    }

    const saved = await prisma.levelExam.upsert({
      where: { levelId: level.id },
      create: {
        id: `exam-${level.id}`,
        levelId: level.id,
        languageId: level.languageId,
        title,
        description,
        questionCount,
        minPassScore,
        timeLimitSeconds,
        maxAttemptsPerDay,
        includeChars,
        includeWords,
        includeSentences,
        includeListening,
        selectedWordIds,
        selectedSentenceIds,
        rewardXp,
        isActive,
      },
      update: {
        title,
        description,
        questionCount,
        minPassScore,
        timeLimitSeconds,
        maxAttemptsPerDay,
        includeChars,
        includeWords,
        includeSentences,
        includeListening,
        selectedWordIds,
        selectedSentenceIds,
        rewardXp,
        isActive,
      },
    })

    return NextResponse.json({ ok: true, data: saved })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan pengaturan ujian.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
