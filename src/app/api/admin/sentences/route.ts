import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { isJapaneseScript, normalizeScript } from '@/lib/japaneseScript'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const levelParam = searchParams.get('level')?.trim() || ''
    const maxLevelParam = searchParams.get('maxLevel')?.trim() || ''
    const script = searchParams.get('script')?.trim().toLowerCase() || ''
    const levelNum = levelParam ? Number(levelParam) : 0
    const maxLevelNum = maxLevelParam ? Number(maxLevelParam) : 0
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const where = {
      languageId: language.id,
      ...(levelNum >= 1 ? { level: levelNum } : {}),
      ...(maxLevelNum >= 1 && levelNum < 1 ? { level: { lte: maxLevelNum } } : {}),
      ...(isJapaneseScript(script) ? { script } : {}),
      ...(q
        ? {
            OR: [
              { sentence: { contains: q, mode: 'insensitive' as const } },
              { romaji: { contains: q, mode: 'insensitive' as const } },
              { phonetic: { contains: q, mode: 'insensitive' as const } },
              { meaningId: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [total, data, permissions] = await Promise.all([
      prisma.readingSentence.count({ where }),
      prisma.readingSentence.findMany({
        where,
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
        skip,
        take: limit,
      }),
      getLanguagePermissions(auth.user!, language.id),
    ])
    return NextResponse.json({
      ok: true,
      language,
      permissions,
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambah kalimat pada bahasa ini.')
    }
    const sentence = String(body.sentence || '').trim()
    const romaji = String(body.romaji || '').trim()
    const phonetic =
      typeof body.phonetic === 'string' && body.phonetic.trim() ? body.phonetic.trim() : null
    const meaningId = String(body.meaningId || '').trim()
    const script =
      language.code === 'ja'
        ? normalizeScript(body.script, sentence)
        : String(body.script || 'latin').trim()
    const level = Math.max(1, Math.min(6, Math.round(Number(body.level) || 1)))
    const order = Math.max(1, Math.round(Number(body.order) || 1))

    if (!sentence || !meaningId) {
      return NextResponse.json(
        { ok: false, message: 'Kalimat dan arti wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.readingSentence.create({
      data: {
        languageId: language.id,
        sentence,
        romaji: romaji || sentence,
        phonetic,
        meaningId,
        script,
        level,
        order,
      },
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID kalimat wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.readingSentence.findUnique({
      where: { id },
      select: { languageId: true, language: { select: { code: true } } },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Kalimat tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, current.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah kalimat pada bahasa ini.')
    }
    const isJa = current.language.code === 'ja'

    const updated = await prisma.readingSentence.update({
      where: { id },
      data: {
        ...(typeof body.sentence === 'string' && body.sentence.trim()
          ? { sentence: body.sentence.trim() }
          : {}),
        ...(typeof body.romaji === 'string' && body.romaji.trim()
          ? { romaji: body.romaji.trim() }
          : {}),
        ...(body.phonetic !== undefined
          ? {
              phonetic:
                typeof body.phonetic === 'string' && body.phonetic.trim()
                  ? body.phonetic.trim()
                  : null,
            }
          : {}),
        ...(typeof body.meaningId === 'string' && body.meaningId.trim()
          ? { meaningId: body.meaningId.trim() }
          : {}),
        ...(body.script !== undefined
          ? {
              script: isJa
                ? normalizeScript(
                    body.script,
                    typeof body.sentence === 'string' ? body.sentence : undefined,
                  )
                : String(body.script || 'latin').trim(),
            }
          : {}),
        ...(body.level !== undefined
          ? { level: Math.max(1, Math.min(6, Math.round(Number(body.level) || 1))) }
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID kalimat wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.readingSentence.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Kalimat tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, current.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus kalimat pada bahasa ini.')
    }
    await prisma.readingSentence.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus kalimat baca.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
