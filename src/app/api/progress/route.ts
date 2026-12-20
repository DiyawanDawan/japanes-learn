import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'

function hasValidDatabaseUrl() {
  const url = process.env.DATABASE_URL || ''
  return url.length > 0 && !url.includes('[YOUR-PASSWORD]')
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

  try {
    const record = session
      ? await prisma.playerProgress.findFirst({
          where: { OR: [{ userId: session.userId }, { playerKey }] },
        })
      : await prisma.playerProgress.findUnique({
          where: { playerKey },
        })

    return NextResponse.json({ ok: true, data: record })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil data dari Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum diisi password Supabase.' },
      { status: 503 },
    )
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

    const payload = {
      userId: session ? session.userId : undefined,
      playerName: session
        ? session.name
        : typeof body.playerName === 'string' && body.playerName.trim()
          ? body.playerName.trim()
          : 'Pemain Dojo',
      unlockedLevel: Number(body.unlockedLevel) || 1,
      unlockedStage: Number(body.unlockedStage) || 1,
      completedStages: Array.isArray(body.completedStages) ? body.completedStages : [],
      stageStreaks:
        body.stageStreaks && typeof body.stageStreaks === 'object' ? body.stageStreaks : {},
      completedSections: Array.isArray(body.completedSections) ? body.completedSections : [],
      weakChars: body.weakChars && typeof body.weakChars === 'object' ? body.weakChars : {},
      bestScores:
        body.bestScores && typeof body.bestScores === 'object'
          ? body.bestScores
          : { 1: 0, 2: 0, 3: 0 },
      completedLevels: Array.isArray(body.completedLevels) ? body.completedLevels : [],
      writtenChars: Array.isArray(body.writtenChars) ? body.writtenChars : [],
      totalScore: Number(body.totalScore) || 0,
      ...(Number.isSafeInteger(body.xp) && body.xp >= 0 ? { xp: body.xp } : {}),
    }

    const saved = await prisma.playerProgress.upsert({
      where: { playerKey },
      update: payload,
      create: {
        playerKey,
        ...payload,
      },
    })

    return NextResponse.json({ ok: true, data: saved })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan progres ke Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
