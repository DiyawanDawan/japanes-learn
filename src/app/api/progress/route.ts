import { NextResponse } from 'next/server'
import {
  getSessionUser,
  hasValidDatabaseUrl,
  isReservedUserPlayerKey,
  verifySameOrigin,
} from '@/lib/auth'
import { summarizeLevelExamAttempts } from '@/lib/curriculum'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'

function clampInt(value: unknown, min: number, max: number, fallback: number) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function unionInts(a: unknown, b: unknown): number[] {
  const set = new Set<number>()
  if (Array.isArray(a)) {
    for (const v of a) if (Number.isInteger(v)) set.add(v)
  }
  if (Array.isArray(b)) {
    for (const v of b) if (Number.isInteger(v)) set.add(v)
  }
  return Array.from(set).sort((x, y) => x - y).slice(0, 200)
}

function unionStrings(a: unknown, b: unknown): string[] {
  const set = new Set<string>()
  if (Array.isArray(a)) {
    for (const v of a) if (typeof v === 'string' && v.trim()) set.add(v)
  }
  if (Array.isArray(b)) {
    for (const v of b) if (typeof v === 'string' && v.trim()) set.add(v)
  }
  return Array.from(set).slice(0, 200)
}

function mergeNumericMap(
  a: unknown,
  b: unknown,
  maxValue?: number,
): Record<string, number> {
  const result: Record<string, number> = {}
  const apply = (obj: unknown) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const n = Number(v)
      if (!Number.isFinite(n)) continue
      const clamped =
        maxValue !== undefined
          ? Math.max(0, Math.min(maxValue, Math.round(n)))
          : Math.round(n)
      result[k] = Math.max(result[k] ?? 0, clamped)
    }
  }
  apply(a)
  apply(b)
  return result
}

function sanitizeCharMastery(obj: unknown): Record<string, number> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {}
  const result: Record<string, number> = {}
  let count = 0
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (count >= 250) break
    const key = String(k).trim()
    if (!key || key.length > 8) continue
    const n = Number(v)
    if (!Number.isFinite(n)) continue
    result[key] = Math.max(0, Math.min(100, Math.round(n)))
    count += 1
  }
  return result
}

function sanitizeWeakChars(obj: unknown): Record<string, number> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {}
  const result: Record<string, number> = {}
  let count = 0
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (count >= 250) break
    const key = String(k).trim()
    if (!key || key.length > 8) continue
    const n = Number(v)
    if (!Number.isFinite(n) || n <= 0) continue
    result[key] = Math.min(10000, Math.round(n))
    count += 1
  }
  return result
}

export async function GET(request: Request) {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum diisi password Supabase.' },
      { status: 503 },
    )
  }

  const session = await getSessionUser()
  const { searchParams } = new URL(request.url)
  const playerKey = session ? `user-${session.email}` : searchParams.get('playerKey')?.trim()

  if (!playerKey) {
    return NextResponse.json({ ok: false, message: 'playerKey wajib diisi.' }, { status: 400 })
  }

  if (!session && isReservedUserPlayerKey(playerKey)) {
    return NextResponse.json(
      { ok: false, message: 'Silakan masuk untuk mengakses progres akun ini.' },
      { status: 403 },
    )
  }

  try {
    const language = await resolveLanguage(extractLanguageParam(request))
    const langProgress = await prisma.userLanguageProgress.findUnique({
      where: {
        playerKey_languageId: {
          playerKey,
          languageId: language.id,
        },
      },
    })

    const globalRecord = session
      ? await prisma.playerProgress.findFirst({
          where: { OR: [{ userId: session.userId }, { playerKey }] },
        })
      : await prisma.playerProgress.findUnique({
          where: { playerKey },
        })

    const examAttempts = await prisma.userLevelExamAttempt.findMany({
      where: { playerKey, languageId: language.id },
      orderBy: { createdAt: 'desc' },
      select: { levelId: true, scorePercent: true, passed: true, createdAt: true },
    })
    const levelExamSummary = summarizeLevelExamAttempts(examAttempts)

    const completedTopicRows = await prisma.userTopicProgress.findMany({
      where: { playerKey, languageId: language.id, isCompleted: true },
      select: { topicId: true },
    })
    const completedTopicIds = completedTopicRows.map((row) => row.topicId)

    // Backward-compatible fallback for Japanese ('ja') if user_language_progress has not been created yet
    const record = langProgress
      ? {
          ...langProgress,
          playerName: globalRecord?.playerName ?? 'Pemain Dojo',
          languageCode: language.code,
          globalXp: globalRecord?.xp ?? langProgress.xp,
          globalTotalScore: globalRecord?.totalScore ?? langProgress.totalScore,
        }
      : language.code === 'ja' && globalRecord
        ? {
            ...globalRecord,
            languageId: language.id,
            languageCode: language.code,
            globalXp: globalRecord.xp,
            globalTotalScore: globalRecord.totalScore,
          }
        : null

    return NextResponse.json({
      ok: true,
      language,
      data: record,
      levelExamSummary,
      completedTopicIds,
      global: globalRecord
        ? {
            xp: globalRecord.xp,
            totalScore: globalRecord.totalScore,
            activeLanguageCode: globalRecord.activeLanguageCode,
            streakFreezeCount: globalRecord.streakFreezeCount,
            streakFrozenDates: globalRecord.streakFrozenDates,
            energy: globalRecord.energy,
          }
        : null,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil data dari Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum diisi password Supabase.' },
      { status: 503 },
    )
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
        { ok: false, message: 'Silakan masuk untuk menyimpan progres akun ini.' },
        { status: 403 },
      )
    }

    const clientEventId =
      typeof body.clientEventId === 'string' && body.clientEventId.trim()
        ? body.clientEventId.trim().slice(0, 100)
        : null
    const forceReset = body.forceReset === true
    const mergeMode = body.mergeMode !== false && !forceReset
    const xpDelta = clampInt(body.xpDelta, 0, 50000, 0)
    const scoreDelta = clampInt(body.scoreDelta, 0, 100000, 0)

    const incomingLevel = clampInt(body.unlockedLevel, 1, 100, 1)
    const incomingStage = clampInt(body.unlockedStage, 1, 200, 1)
    const incomingScore = clampInt(body.totalScore, 0, 10_000_000, 0)
    const incomingXp =
      typeof body.xp === 'number' && Number.isSafeInteger(body.xp) && body.xp >= 0
        ? Math.min(10_000_000, body.xp)
        : 0
    const incomingBestScores =
      body.bestScores && typeof body.bestScores === 'object'
        ? body.bestScores
        : { 1: 0, 2: 0, 3: 0 }
    const incomingStageStreaks =
      body.stageStreaks && typeof body.stageStreaks === 'object' ? body.stageStreaks : {}
    const incomingWeakChars = sanitizeWeakChars(body.weakChars)
    const incomingCharMastery = sanitizeCharMastery(body.charMastery)
    const incomingCompletedStages = Array.isArray(body.completedStages)
      ? body.completedStages.filter((v: unknown) => Number.isInteger(v)).slice(0, 200)
      : []
    const incomingCompletedLevels = Array.isArray(body.completedLevels)
      ? body.completedLevels.filter((v: unknown) => Number.isInteger(v)).slice(0, 100)
      : []
    const incomingCompletedSections = Array.isArray(body.completedSections)
      ? body.completedSections.filter((v: unknown) => typeof v === 'string').slice(0, 200)
      : []
    const incomingWrittenChars = Array.isArray(body.writtenChars)
      ? body.writtenChars.filter((v: unknown) => typeof v === 'string').slice(0, 200)
      : []
    const incomingActiveLevelId =
      typeof body.activeLevelId === 'string' && body.activeLevelId.trim()
        ? body.activeLevelId.trim().slice(0, 120)
        : undefined
    const playerName = session
      ? session.name
      : typeof body.playerName === 'string' && body.playerName.trim()
        ? body.playerName.trim().slice(0, 60)
        : 'Pemain Dojo'

    const existing = await prisma.userLanguageProgress.findUnique({
      where: {
        playerKey_languageId: {
          playerKey,
          languageId: language.id,
        },
      },
    })

    // Idempotent guard: replay of an already-applied clientEventId returns existing row cleanly
    if (existing && clientEventId && existing.lastClientEventId === clientEventId) {
      return NextResponse.json({ ok: true, deduplicated: true, language, data: existing })
    }

    const initialScore = Math.min(10_000_000, Math.max(incomingScore, scoreDelta))
    const initialXp = Math.min(10_000_000, Math.max(incomingXp, xpDelta))

    let savedLangProgress
    if (!existing) {
      savedLangProgress = await prisma.userLanguageProgress.create({
        data: {
          playerKey,
          userId: session ? session.userId : undefined,
          languageId: language.id,
          unlockedLevel: incomingLevel,
          unlockedStage: incomingStage,
          completedStages: incomingCompletedStages,
          stageStreaks: incomingStageStreaks,
          completedSections: incomingCompletedSections,
          weakChars: incomingWeakChars,
          charMastery: incomingCharMastery,
          bestScores: incomingBestScores,
          completedLevels: incomingCompletedLevels,
          writtenChars: incomingWrittenChars,
          totalScore: initialScore,
          xp: initialXp,
          ...(incomingActiveLevelId ? { activeLevelId: incomingActiveLevelId } : {}),
          lastClientEventId: clientEventId,
          lastSyncedAt: new Date(),
        },
      })
    } else if (forceReset) {
      savedLangProgress = await prisma.userLanguageProgress.update({
        where: { id: existing.id },
        data: {
          userId: session ? session.userId : existing.userId,
          unlockedLevel: incomingLevel,
          unlockedStage: incomingStage,
          completedStages: incomingCompletedStages,
          stageStreaks: incomingStageStreaks,
          completedSections: incomingCompletedSections,
          weakChars: incomingWeakChars,
          charMastery: incomingCharMastery,
          bestScores: incomingBestScores,
          completedLevels: incomingCompletedLevels,
          writtenChars: incomingWrittenChars,
          totalScore: incomingScore,
          xp: incomingXp,
          ...(incomingActiveLevelId !== undefined ? { activeLevelId: incomingActiveLevelId } : {}),
          lastClientEventId: clientEventId,
          lastSyncedAt: new Date(),
        },
      })
    } else {
      const nextXp =
        xpDelta > 0
          ? Math.min(10_000_000, existing.xp + xpDelta)
          : Math.max(existing.xp, incomingXp)
      const nextScore =
        scoreDelta > 0
          ? Math.min(10_000_000, existing.totalScore + scoreDelta)
          : Math.max(existing.totalScore, incomingScore)

      savedLangProgress = await prisma.userLanguageProgress.update({
        where: { id: existing.id },
        data: {
          userId: session ? session.userId : existing.userId,
          unlockedLevel: mergeMode
            ? Math.max(existing.unlockedLevel, incomingLevel)
            : incomingLevel,
          unlockedStage: mergeMode
            ? Math.max(existing.unlockedStage, incomingStage)
            : incomingStage,
          completedStages: mergeMode
            ? unionInts(existing.completedStages, incomingCompletedStages)
            : incomingCompletedStages,
          completedLevels: mergeMode
            ? unionInts(existing.completedLevels, incomingCompletedLevels)
            : incomingCompletedLevels,
          completedSections: mergeMode
            ? unionStrings(existing.completedSections, incomingCompletedSections)
            : incomingCompletedSections,
          writtenChars: mergeMode
            ? unionStrings(existing.writtenChars, incomingWrittenChars)
            : incomingWrittenChars,
          bestScores: mergeMode
            ? mergeNumericMap(existing.bestScores, incomingBestScores)
            : incomingBestScores,
          stageStreaks: mergeMode
            ? mergeNumericMap(existing.stageStreaks, incomingStageStreaks)
            : incomingStageStreaks,
          weakChars: incomingWeakChars,
          charMastery: mergeMode
            ? mergeNumericMap(existing.charMastery, incomingCharMastery, 100)
            : incomingCharMastery,
          totalScore: nextScore,
          xp: nextXp,
          ...(incomingActiveLevelId ? { activeLevelId: incomingActiveLevelId } : {}),
          lastClientEventId: clientEventId ?? existing.lastClientEventId,
          lastSyncedAt: new Date(),
        },
      })
    }

    // Keep global PlayerProgress in sync (aggregated XP/score + activeLanguageCode)
    const allLangTotals = await prisma.userLanguageProgress.aggregate({
      where: { playerKey },
      _sum: { xp: true, totalScore: true },
    })
    const globalXp = allLangTotals._sum.xp ?? savedLangProgress.xp
    const globalScore = allLangTotals._sum.totalScore ?? savedLangProgress.totalScore

    await prisma.playerProgress.upsert({
      where: { playerKey },
      create: {
        playerKey,
        userId: session ? session.userId : undefined,
        playerName,
        activeLanguageCode: language.code,
        unlockedLevel: savedLangProgress.unlockedLevel,
        unlockedStage: savedLangProgress.unlockedStage,
        completedStages: savedLangProgress.completedStages,
        stageStreaks: savedLangProgress.stageStreaks ?? {},
        completedSections: savedLangProgress.completedSections,
        weakChars: savedLangProgress.weakChars ?? {},
        charMastery: savedLangProgress.charMastery ?? {},
        bestScores: savedLangProgress.bestScores ?? { 1: 0, 2: 0, 3: 0 },
        completedLevels: savedLangProgress.completedLevels,
        writtenChars: savedLangProgress.writtenChars,
        totalScore: globalScore,
        xp: globalXp,
        lastClientEventId: clientEventId,
        lastSyncedAt: new Date(),
      },
      update: {
        userId: session ? session.userId : undefined,
        playerName,
        activeLanguageCode: language.code,
        totalScore: globalScore,
        xp: globalXp,
        lastClientEventId: clientEventId ?? undefined,
        lastSyncedAt: new Date(),
        ...(language.code === 'ja'
          ? {
              unlockedLevel: savedLangProgress.unlockedLevel,
              unlockedStage: savedLangProgress.unlockedStage,
              completedStages: savedLangProgress.completedStages,
              stageStreaks: savedLangProgress.stageStreaks ?? {},
              completedSections: savedLangProgress.completedSections,
              weakChars: savedLangProgress.weakChars ?? {},
              charMastery: savedLangProgress.charMastery ?? {},
              bestScores: savedLangProgress.bestScores ?? { 1: 0, 2: 0, 3: 0 },
              completedLevels: savedLangProgress.completedLevels,
              writtenChars: savedLangProgress.writtenChars,
            }
          : {}),
      },
    })

    return NextResponse.json({
      ok: true,
      merged: mergeMode,
      language,
      data: {
        ...savedLangProgress,
        playerName,
        languageCode: language.code,
        globalXp,
        globalTotalScore: globalScore,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan progres ke Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
