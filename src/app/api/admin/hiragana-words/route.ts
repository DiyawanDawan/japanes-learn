import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

function parseChars(value: unknown, fallbackWord: string): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean)
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
  }
  return Array.from(fallbackWord)
}

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const category = searchParams.get('category')?.trim() || ''
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const where = {
      ...(category ? { category } : {}),
      ...(q
        ? {
            OR: [
              { word: { contains: q, mode: 'insensitive' as const } },
              { romaji: { contains: q, mode: 'insensitive' as const } },
              { meaningId: { contains: q, mode: 'insensitive' as const } },
              { category: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [total, data, categoryRows] = await Promise.all([
      prisma.hiraganaWord.count({ where }),
      prisma.hiraganaWord.findMany({
        where,
        orderBy: { order: 'asc' },
        skip,
        take: limit,
      }),
      prisma.hiraganaWord.findMany({
        distinct: ['category'],
        select: { category: true },
        orderBy: { category: 'asc' },
      }),
    ])
    return NextResponse.json({
      ok: true,
      categories: categoryRows.map((c) => c.category),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat kosakata.'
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
    const word = String(body.word || '').trim()
    const romaji = String(body.romaji || '').trim().toLowerCase()
    const meaningId = String(body.meaningId || '').trim()
    const category = String(body.category || 'umum').trim()
    const order = Math.max(1, Math.round(Number(body.order) || 1))
    const chars = parseChars(body.chars, word)

    if (!word || !romaji || !meaningId) {
      return NextResponse.json(
        { ok: false, message: 'Kata, romaji, dan arti wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.hiraganaWord.create({
      data: { word, chars, romaji, meaningId, category, order },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambahkan kosakata.'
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
      return NextResponse.json({ ok: false, message: 'ID kosakata wajib diisi.' }, { status: 400 })
    }

    const nextWord = typeof body.word === 'string' && body.word.trim() ? body.word.trim() : undefined
    const updated = await prisma.hiraganaWord.update({
      where: { id },
      data: {
        ...(nextWord !== undefined ? { word: nextWord } : {}),
        ...(body.chars !== undefined ? { chars: parseChars(body.chars, nextWord ?? '') } : {}),
        ...(typeof body.romaji === 'string' && body.romaji.trim()
          ? { romaji: body.romaji.trim().toLowerCase() }
          : {}),
        ...(typeof body.meaningId === 'string' && body.meaningId.trim()
          ? { meaningId: body.meaningId.trim() }
          : {}),
        ...(typeof body.category === 'string' && body.category.trim()
          ? { category: body.category.trim() }
          : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui kosakata.'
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
      return NextResponse.json({ ok: false, message: 'ID kosakata wajib diisi.' }, { status: 400 })
    }
    await prisma.hiraganaWord.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus kosakata.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
