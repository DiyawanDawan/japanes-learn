import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const group = searchParams.get('group')?.trim() || ''
    const kind = searchParams.get('kind')?.trim() || '' // all | basic | dakuten
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const where = {
      ...(group ? { group } : {}),
      ...(kind === 'basic'
        ? { isDakuten: false }
        : kind === 'dakuten'
          ? { isDakuten: true }
          : {}),
      ...(q
        ? {
            OR: [
              { char: { contains: q, mode: 'insensitive' as const } },
              { romaji: { contains: q, mode: 'insensitive' as const } },
              { group: { contains: q, mode: 'insensitive' as const } },
              { mnemonic: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [total, data, groupRows] = await Promise.all([
      prisma.hiraganaChar.count({ where }),
      prisma.hiraganaChar.findMany({
        where,
        orderBy: { order: 'asc' },
        skip,
        take: limit,
      }),
      prisma.hiraganaChar.findMany({
        distinct: ['group'],
        select: { group: true },
        orderBy: { order: 'asc' },
      }),
    ])
    return NextResponse.json({
      ok: true,
      groups: groupRows.map((g) => g.group),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat karakter Hiragana.'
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
    const char = String(body.char || '').trim()
    const romaji = String(body.romaji || '').trim().toLowerCase()
    const group = String(body.group || '').trim()
    const isDakuten = Boolean(body.isDakuten)
    const mnemonic =
      typeof body.mnemonic === 'string' && body.mnemonic.trim() ? body.mnemonic.trim() : null
    const order = Math.max(1, Math.round(Number(body.order) || 1))

    if (!char || !romaji || !group) {
      return NextResponse.json(
        { ok: false, message: 'Karakter, romaji, dan grup wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.hiraganaChar.create({
      data: { char, romaji, group, isDakuten, mnemonic, order },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambahkan karakter.'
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
      return NextResponse.json({ ok: false, message: 'ID karakter wajib diisi.' }, { status: 400 })
    }

    const updated = await prisma.hiraganaChar.update({
      where: { id },
      data: {
        ...(typeof body.char === 'string' && body.char.trim() ? { char: body.char.trim() } : {}),
        ...(typeof body.romaji === 'string' && body.romaji.trim()
          ? { romaji: body.romaji.trim().toLowerCase() }
          : {}),
        ...(typeof body.group === 'string' && body.group.trim()
          ? { group: body.group.trim() }
          : {}),
        ...(typeof body.isDakuten === 'boolean' ? { isDakuten: body.isDakuten } : {}),
        ...(body.mnemonic !== undefined
          ? {
              mnemonic:
                typeof body.mnemonic === 'string' && body.mnemonic.trim()
                  ? body.mnemonic.trim()
                  : null,
            }
          : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui karakter.'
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
      return NextResponse.json({ ok: false, message: 'ID karakter wajib diisi.' }, { status: 400 })
    }
    await prisma.hiraganaChar.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus karakter.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
