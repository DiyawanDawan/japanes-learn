import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const data = await prisma.learningSection.findMany({
      where: { languageId: language.id },
      orderBy: [{ order: 'asc' }, { sectionNumber: 'asc' }],
      include: {
        units: {
          orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
          select: { id: true, unitNumber: true, title: true, isActive: true },
        },
      },
    })
    return NextResponse.json({ ok: true, language, data })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat Bagian.'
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
      return forbiddenResponse('Anda belum memiliki izin untuk menambah Bagian pada bahasa ini.')
    }
    const sectionNumber = Math.max(1, Math.round(Number(body.sectionNumber) || 1))
    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-')
        : `${language.code}-section-${sectionNumber}-${Date.now().toString(36)}`
    const title = String(body.title || '').trim().slice(0, 120)
    const subtitle = String(body.subtitle || '').trim().slice(0, 260)
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || ''))
      ? String(body.accentColor)
      : '#9e2431'
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true
    const order = Math.max(1, Math.round(Number(body.order) || sectionNumber))

    if (!title) {
      return NextResponse.json({ ok: false, message: 'Judul Bagian wajib diisi.' }, { status: 400 })
    }

    const existingSameNum = await prisma.learningSection.findFirst({
      where: { languageId: language.id, sectionNumber },
      select: { title: true },
    })
    if (existingSameNum) {
      const maxRow = await prisma.learningSection.aggregate({
        where: { languageId: language.id },
        _max: { sectionNumber: true },
      })
      const nextFree = (maxRow._max.sectionNumber ?? sectionNumber) + 1
      return NextResponse.json(
        {
          ok: false,
          message: `Nomor Bagian ${sectionNumber} sudah dipakai oleh "${existingSameNum.title}". Gunakan nomor lain (misalnya ${nextFree}).`,
        },
        { status: 409 },
      )
    }

    const created = await prisma.learningSection.create({
      data: { id, languageId: language.id, sectionNumber, title, subtitle, accentColor, isActive, order },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code
    const raw = error instanceof Error ? error.message : 'Gagal menambah Bagian.'
    if (code === 'P2002' || raw.includes('Unique constraint')) {
      return NextResponse.json(
        { ok: false, message: 'Nomor Bagian tersebut sudah dipakai di bahasa ini. Gunakan nomor lain.' },
        { status: 409 },
      )
    }
    return NextResponse.json({ ok: false, message: raw }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = await request.json()
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID Bagian wajib diisi.' }, { status: 400 })
    }
    const existing = await prisma.learningSection.findUnique({
      where: { id },
      select: { id: true, languageId: true },
    })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Bagian tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existing.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah Bagian pada bahasa ini.')
    }

    const updated = await prisma.learningSection.update({
      where: { id },
      data: {
        ...(body.sectionNumber !== undefined
          ? { sectionNumber: Math.max(1, Math.round(Number(body.sectionNumber) || 1)) }
          : {}),
        ...(typeof body.title === 'string' && body.title.trim()
          ? { title: body.title.trim().slice(0, 120) }
          : {}),
        ...(typeof body.subtitle === 'string'
          ? { subtitle: body.subtitle.trim().slice(0, 260) }
          : {}),
        ...(typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentColor)
          ? { accentColor: body.accentColor }
          : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code
    const raw = error instanceof Error ? error.message : 'Gagal memperbarui Bagian.'
    if (code === 'P2002' || raw.includes('Unique constraint')) {
      return NextResponse.json(
        { ok: false, message: 'Nomor Bagian tersebut sudah dipakai oleh Bagian lain di bahasa ini.' },
        { status: 409 },
      )
    }
    return NextResponse.json({ ok: false, message: raw }, { status: 500 })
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
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID Bagian wajib diisi.' }, { status: 400 })
    }
    const existing = await prisma.learningSection.findUnique({
      where: { id },
      select: { id: true, languageId: true },
    })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Bagian tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existing.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus Bagian pada bahasa ini.')
    }
    await prisma.learningSection.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus Bagian.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
