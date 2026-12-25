import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const mode = searchParams.get('mode')?.trim() || ''
    const langParam = searchParams.get('lang')?.trim() || ''
    const q = searchParams.get('q')?.trim() || ''
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const resolvedLang =
      langParam && langParam !== 'all'
        ? await resolveLanguage(langParam, { allowInactive: true })
        : null

    const where = {
      ...(resolvedLang ? { languageId: resolvedLang.id } : {}),
      ...(mode ? { mode } : {}),
      ...(q
        ? {
            OR: [
              { playerKey: { contains: q, mode: 'insensitive' as const } },
              { mode: { contains: q, mode: 'insensitive' as const } },
              { user: { name: { contains: q, mode: 'insensitive' as const } } },
              { user: { email: { contains: q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    }

    const [total, logs, modes] = await Promise.all([
      prisma.studyLog.count({ where }),
      prisma.studyLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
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
          language: { select: { code: true, name: true, flagEmoji: true } },
        },
      }),
      prisma.studyLog.findMany({
        distinct: ['mode'],
        select: { mode: true },
        orderBy: { mode: 'asc' },
      }),
    ])

    return NextResponse.json({
      ok: true,
      modes: modes.map((m) => m.mode),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: logs,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat riwayat belajar.'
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
      return NextResponse.json({ ok: false, message: 'ID log wajib diisi.' }, { status: 400 })
    }
    await prisma.studyLog.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus log belajar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
