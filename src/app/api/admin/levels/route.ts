import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const data = await prisma.gameLevel.findMany({ orderBy: { level: 'asc' } })
    return NextResponse.json({ ok: true, data })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat konfigurasi level.'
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
    const level = Math.round(Number(body.level))
    const jpTitle = String(body.jpTitle || '').trim()
    const title = String(body.title || '').trim()
    const subtitle = String(body.subtitle || '').trim()
    const questionCount = Math.max(1, Math.round(Number(body.questionCount) || 10))
    const timePerQuestion = Math.max(5, Math.round(Number(body.timePerQuestion) || 15))
    const minScore = Math.max(0, Math.round(Number(body.minScore) || 0))
    const requireZeroMistakes = Boolean(body.requireZeroMistakes)

    if (!Number.isInteger(level) || level <= 0 || !title) {
      return NextResponse.json(
        { ok: false, message: 'Nomor level positif dan judul wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.gameLevel.create({
      data: {
        level,
        jpTitle,
        title,
        subtitle,
        questionCount,
        timePerQuestion,
        minScore,
        requireZeroMistakes,
      },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah level.'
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
    const level = Math.round(Number(body.level))
    if (!Number.isInteger(level) || level <= 0) {
      return NextResponse.json({ ok: false, message: 'Nomor level tidak valid.' }, { status: 400 })
    }

    const updated = await prisma.gameLevel.update({
      where: { level },
      data: {
        ...(typeof body.jpTitle === 'string' ? { jpTitle: body.jpTitle.trim() } : {}),
        ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
        ...(typeof body.subtitle === 'string' ? { subtitle: body.subtitle.trim() } : {}),
        ...(body.questionCount !== undefined
          ? { questionCount: Math.max(1, Math.round(Number(body.questionCount) || 10)) }
          : {}),
        ...(body.timePerQuestion !== undefined
          ? { timePerQuestion: Math.max(5, Math.round(Number(body.timePerQuestion) || 15)) }
          : {}),
        ...(body.minScore !== undefined
          ? { minScore: Math.max(0, Math.round(Number(body.minScore) || 0)) }
          : {}),
        ...(typeof body.requireZeroMistakes === 'boolean'
          ? { requireZeroMistakes: body.requireZeroMistakes }
          : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui level.'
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
    const level = Math.round(Number(searchParams.get('level')))
    if (!Number.isInteger(level) || level <= 0) {
      return NextResponse.json({ ok: false, message: 'Nomor level tidak valid.' }, { status: 400 })
    }
    await prisma.gameLevel.delete({ where: { level } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus level.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
