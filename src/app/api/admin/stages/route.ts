import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

function parseGroups(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean)
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
  }
  return []
}

export async function GET() {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const [data, groups] = await Promise.all([
      prisma.gameStage.findMany({ orderBy: [{ order: 'asc' }, { id: 'asc' }] }),
      prisma.hiraganaChar.findMany({
        distinct: ['group'],
        select: { group: true },
        orderBy: { order: 'asc' },
      }),
    ])
    return NextResponse.json({
      ok: true,
      availableGroups: groups.map((g) => g.group),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat stage.'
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
    const id = Math.round(Number(body.id))
    const type = String(body.type || '').trim()
    const title = String(body.title || '').trim()
    const subtitle = String(body.subtitle || '').trim()
    const groups = parseGroups(body.groups)
    const questionCount = Math.max(1, Math.round(Number(body.questionCount) || 5))
    const order = Math.max(1, Math.round(Number(body.order) || id || 1))

    if (!Number.isInteger(id) || id <= 0 || !type || !title) {
      return NextResponse.json(
        { ok: false, message: 'ID angka positif, tipe, dan judul wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.gameStage.create({
      data: { id, type, title, subtitle, groups, questionCount, order },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah stage.'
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
    const body = await request.json()
    const id = Math.round(Number(body.id))
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: 'ID stage tidak valid.' }, { status: 400 })
    }

    const updated = await prisma.gameStage.update({
      where: { id },
      data: {
        ...(typeof body.type === 'string' && body.type.trim() ? { type: body.type.trim() } : {}),
        ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
        ...(typeof body.subtitle === 'string' ? { subtitle: body.subtitle.trim() } : {}),
        ...(body.groups !== undefined ? { groups: parseGroups(body.groups) } : {}),
        ...(body.questionCount !== undefined
          ? { questionCount: Math.max(1, Math.round(Number(body.questionCount) || 5)) }
          : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui stage.'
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
    const id = Math.round(Number(searchParams.get('id')))
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: 'ID stage tidak valid.' }, { status: 400 })
    }
    await prisma.gameStage.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus stage.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
