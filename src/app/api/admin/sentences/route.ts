import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const levelParam = searchParams.get('level')?.trim() || ''
    const levelNum = levelParam ? Number(levelParam) : 0
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const where = {
      ...(levelNum >= 1 ? { level: levelNum } : {}),
      ...(q
        ? {
            OR: [
              { sentence: { contains: q, mode: 'insensitive' as const } },
              { romaji: { contains: q, mode: 'insensitive' as const } },
              { meaningId: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [total, data] = await Promise.all([
      prisma.readingSentence.count({ where }),
      prisma.readingSentence.findMany({
        where,
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
        skip,
        take: limit,
      }),
    ])
    return NextResponse.json({
      ok: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat kalimat baca.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const body = await request.json()
    const sentence = String(body.sentence || '').trim()
    const romaji = String(body.romaji || '').trim()
    const meaningId = String(body.meaningId || '').trim()
    const level = Math.max(1, Math.min(4, Math.round(Number(body.level) || 1)))
    const order = Math.max(1, Math.round(Number(body.order) || 1))

    if (!sentence || !romaji || !meaningId) {
      return NextResponse.json(
        { ok: false, message: 'Kalimat, romaji, dan arti wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.readingSentence.create({
      data: { sentence, romaji, meaningId, level, order },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah kalimat baca.'
    const status = message.includes('Unique constraint') ? 409 : 500
    return NextResponse.json({ ok: false, message }, { status })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const body = await request.json()
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID kalimat wajib diisi.' }, { status: 400 })
    }

    const updated = await prisma.readingSentence.update({
      where: { id },
      data: {
        ...(typeof body.sentence === 'string' && body.sentence.trim()
          ? { sentence: body.sentence.trim() }
          : {}),
        ...(typeof body.romaji === 'string' && body.romaji.trim()
          ? { romaji: body.romaji.trim() }
          : {}),
        ...(typeof body.meaningId === 'string' && body.meaningId.trim()
          ? { meaningId: body.meaningId.trim() }
          : {}),
        ...(body.level !== undefined
          ? { level: Math.max(1, Math.min(4, Math.round(Number(body.level) || 1))) }
          : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui kalimat baca.'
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
      return NextResponse.json({ ok: false, message: 'ID kalimat wajib diisi.' }, { status: 400 })
    }
    await prisma.readingSentence.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus kalimat baca.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
