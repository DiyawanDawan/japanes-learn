import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const [data, permissions] = await Promise.all([
      prisma.gameLevel.findMany({
        where: { languageId: language.id },
        orderBy: { level: 'asc' },
      }),
      getLanguagePermissions(auth.user, language.id),
    ])
    return NextResponse.json({ ok: true, language, permissions, data })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat konfigurasi level.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambah aturan level pada bahasa ini.')
    }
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
        id: `level-${language.code}-${level}`,
        languageId: language.id,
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah aturan level pada bahasa ini.')
    }
    const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null
    const level = Math.round(Number(body.level))
    if (!id && (!Number.isInteger(level) || level <= 0)) {
      return NextResponse.json({ ok: false, message: 'ID atau nomor level tidak valid.' }, { status: 400 })
    }

    const updated = await prisma.gameLevel.update({
      where: id ? { id } : { languageId_level: { languageId: language.id, level } },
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    const level = Math.round(Number(searchParams.get('level')))
    if (!id && (!Number.isInteger(level) || level <= 0)) {
      return NextResponse.json({ ok: false, message: 'ID atau nomor level tidak valid.' }, { status: 400 })
    }
    if (id) {
      const existing = await prisma.gameLevel.findUnique({ where: { id }, select: { languageId: true } })
      if (!existing) {
        return NextResponse.json({ ok: false, message: 'Aturan level tidak ditemukan.' }, { status: 404 })
      }
      if (!(await canEditLanguage(auth.user, existing.languageId))) {
        return forbiddenResponse('Anda belum memiliki izin untuk menghapus aturan level pada bahasa ini.')
      }
      await prisma.gameLevel.delete({ where: { id } })
    } else {
      const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
      if (!(await canEditLanguage(auth.user, language.id))) {
        return forbiddenResponse('Anda belum memiliki izin untuk menghapus aturan level pada bahasa ini.')
      }
      await prisma.gameLevel.delete({ where: { languageId_level: { languageId: language.id, level } } })
    }
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus level.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
