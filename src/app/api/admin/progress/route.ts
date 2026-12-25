import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const scope = searchParams.get('scope') ?? 'all' // all | guest | user
    const q = searchParams.get('q')?.trim() || ''
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const where = {
      ...(scope === 'guest' ? { userId: null } : scope === 'user' ? { userId: { not: null } } : {}),
      ...(q
        ? {
            OR: [
              { playerName: { contains: q, mode: 'insensitive' as const } },
              { playerKey: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [total, rows, maxLevelAgg, maxStageAgg] = await Promise.all([
      prisma.playerProgress.count({ where }),
      prisma.playerProgress.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }],
        skip,
        take: limit,
        select: {
          id: true,
          playerKey: true,
          playerName: true,
          userId: true,
          unlockedLevel: true,
          unlockedStage: true,
          completedLevels: true,
          completedStages: true,
          writtenChars: true,
          weakChars: true,
          charMastery: true,
          totalScore: true,
          xp: true,
          updatedAt: true,
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.gameLevel.aggregate({ _max: { level: true } }),
      prisma.gameStage.aggregate({ _max: { id: true } }),
    ])

    return NextResponse.json({
      ok: true,
      maxLevel: maxLevelAgg._max.level ?? 3,
      maxStage: maxStageAgg._max.id ?? 11,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: rows,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat progres pemain.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    const id = String(body.id || '').trim()
    const userId = typeof body.userId === 'string' && body.userId.trim() ? body.userId.trim() : null

    if (!id && !userId) {
      return NextResponse.json(
        { ok: false, message: 'ID progres atau userId wajib diisi.' },
        { status: 400 },
      )
    }

    let existing = id
      ? await prisma.playerProgress.findUnique({ where: { id } })
      : await prisma.playerProgress.findUnique({ where: { userId } })

    if (!existing && userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true },
      })
      if (!user) {
        return NextResponse.json({ ok: false, message: 'User tidak ditemukan.' }, { status: 404 })
      }
      existing = await prisma.playerProgress.create({
        data: {
          playerKey: `user-${user.email}`,
          userId: user.id,
          playerName: user.name,
        },
      })
    }

    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Data progres tidak ditemukan.' }, { status: 404 })
    }

    const action = typeof body.action === 'string' ? body.action : ''
    if (action === 'unlock_all') {
      const [levels, stages] = await Promise.all([
        prisma.gameLevel.findMany({
          where: { languageId: language.id },
          orderBy: { level: 'asc' },
          select: { level: true },
        }),
        prisma.gameStage.findMany({
          where: { languageId: language.id },
          orderBy: { id: 'asc' },
          select: { id: true },
        }),
      ])
      const allLevels = levels.map((l) => l.level)
      const allStages = stages.map((s) => s.id)
      const unlockData = {
        unlockedLevel: allLevels.length ? Math.max(...allLevels) : 3,
        unlockedStage: allStages.length ? Math.max(...allStages) : 11,
        completedLevels: allLevels,
        completedStages: allStages,
      }
      const updated = await prisma.playerProgress.update({
        where: { id: existing.id },
        data: unlockData,
      })
      await prisma.userLanguageProgress.upsert({
        where: {
          playerKey_languageId: {
            playerKey: existing.playerKey,
            languageId: language.id,
          },
        },
        create: {
          playerKey: existing.playerKey,
          userId: existing.userId,
          languageId: language.id,
          ...unlockData,
        },
        update: unlockData,
      })
      return NextResponse.json({ ok: true, data: updated })
    }

    if (action === 'reset') {
      const resetData = {
        unlockedLevel: 1,
        unlockedStage: 1,
        completedLevels: [],
        completedStages: [],
        completedSections: [],
        stageStreaks: {},
        weakChars: {},
        charMastery: {},
        bestScores: { 1: 0, 2: 0, 3: 0 },
        writtenChars: [],
        totalScore: 0,
        xp: 0,
      }
      const updated = await prisma.playerProgress.update({
        where: { id: existing.id },
        data: resetData,
      })
      await prisma.userLanguageProgress.upsert({
        where: {
          playerKey_languageId: {
            playerKey: existing.playerKey,
            languageId: language.id,
          },
        },
        create: {
          playerKey: existing.playerKey,
          userId: existing.userId,
          languageId: language.id,
          ...resetData,
        },
        update: resetData,
      })
      return NextResponse.json({ ok: true, data: updated })
    }

    const clampInt = (v: unknown, min: number, max: number) =>
      Math.max(min, Math.min(max, Math.round(Number(v))))

    const data: {
      unlockedLevel?: number
      unlockedStage?: number
      xp?: number
      totalScore?: number
      completedLevels?: number[]
      completedStages?: number[]
    } = {}

    if (body.unlockedLevel !== undefined && Number.isFinite(Number(body.unlockedLevel))) {
      data.unlockedLevel = clampInt(body.unlockedLevel, 1, 100)
    }
    if (body.unlockedStage !== undefined && Number.isFinite(Number(body.unlockedStage))) {
      data.unlockedStage = clampInt(body.unlockedStage, 1, 200)
    }
    if (body.xp !== undefined && Number.isFinite(Number(body.xp))) {
      data.xp = clampInt(body.xp, 0, 10_000_000)
    }
    if (body.totalScore !== undefined && Number.isFinite(Number(body.totalScore))) {
      data.totalScore = clampInt(body.totalScore, 0, 10_000_000)
    }
    if (Array.isArray(body.completedLevels)) {
      data.completedLevels = body.completedLevels
        .map((n: unknown) => Math.round(Number(n)))
        .filter((n: number) => Number.isInteger(n) && n > 0)
    }
    if (Array.isArray(body.completedStages)) {
      data.completedStages = body.completedStages
        .map((n: unknown) => Math.round(Number(n)))
        .filter((n: number) => Number.isInteger(n) && n > 0)
    }

    const updated = await prisma.playerProgress.update({
      where: { id: existing.id },
      data,
    })

    await prisma.userLanguageProgress.upsert({
      where: {
        playerKey_languageId: {
          playerKey: existing.playerKey,
          languageId: language.id,
        },
      },
      create: {
        playerKey: existing.playerKey,
        userId: existing.userId,
        languageId: language.id,
        ...data,
      },
      update: data,
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui progres pemain.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID progres wajib diisi.' }, { status: 400 })
    }
    const existing = await prisma.playerProgress.findUnique({
      where: { id },
      select: { id: true, playerKey: true },
    })
    if (existing) {
      await prisma.userLanguageProgress.deleteMany({
        where: { playerKey: existing.playerKey },
      })
      await prisma.playerProgress.delete({ where: { id } })
    }
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus progres.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
