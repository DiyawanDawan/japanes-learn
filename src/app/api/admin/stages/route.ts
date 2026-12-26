import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { collectAvailableScripts, parseScriptList } from '@/lib/japaneseScript'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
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

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const [data, chars, languageLevels, curriculumUnits] = await Promise.all([
      prisma.gameStage.findMany({
        where: { languageId: language.id },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
      }),
      prisma.hiraganaChar.findMany({
        where: { languageId: language.id },
        select: { group: true, script: true },
        orderBy: { order: 'asc' },
      }),
      prisma.languageLevel.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        select: { id: true, code: true, name: true },
      }),
      prisma.curriculumUnit.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
        select: { id: true, levelId: true, title: true },
      }),
    ])
    return NextResponse.json({
      ok: true,
      language,
      availableGroups: Array.from(new Set(chars.map((g) => g.group))),
      availableScripts: collectAvailableScripts(chars),
      availableLevels: languageLevels,
      availableCurriculumUnits: curriculumUnits,
      permissions: await getLanguagePermissions(auth.user!, language.id),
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambah stage pada bahasa ini.')
    }
    const requestedId = Math.round(Number(body.id))
    let id = requestedId
    if (!Number.isInteger(id) || id <= 0) {
      const agg = await prisma.gameStage.aggregate({ _max: { id: true } })
      id = (agg._max.id ?? 0) + 1
    }
    const stageNumber = Math.max(1, Math.round(Number(body.stageNumber) || id))
    const type = String(body.type || '').trim()
    const title = String(body.title || '').trim()
    const subtitle = String(body.subtitle || '').trim()
    const groups = parseGroups(body.groups)
    const scripts = parseScriptList(body.scripts)
    const questionCount = Math.max(1, Math.round(Number(body.questionCount) || 5))
    const order = Math.max(1, Math.round(Number(body.order) || stageNumber || 1))
    const monsterName =
      typeof body.monsterName === 'string' && body.monsterName.trim()
        ? body.monsterName.trim().slice(0, 60)
        : null
    const monsterIcon =
      typeof body.monsterIcon === 'string' && body.monsterIcon.trim()
        ? body.monsterIcon.trim().slice(0, 40)
        : null
    const rewardCoins =
      body.rewardCoins !== undefined && Number.isFinite(Number(body.rewardCoins))
        ? Math.max(1, Math.round(Number(body.rewardCoins)))
        : null
    const curriculumUnitId =
      typeof body.curriculumUnitId === 'string' && body.curriculumUnitId.trim()
        ? body.curriculumUnitId.trim()
        : null
    let levelId =
      typeof body.levelId === 'string' && body.levelId.trim() ? body.levelId.trim() : null
    if (curriculumUnitId && !levelId) {
      const cu = await prisma.curriculumUnit.findUnique({
        where: { id: curriculumUnitId },
        select: { levelId: true },
      })
      if (cu) levelId = cu.levelId
    }

    if (!type || !title) {
      return NextResponse.json(
        { ok: false, message: 'Tipe dan judul stage wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.gameStage.create({
      data: {
        id,
        languageId: language.id,
        stageNumber,
        type,
        title,
        subtitle,
        groups,
        scripts,
        questionCount,
        order,
        monsterName,
        monsterIcon,
        rewardCoins,
        ...(levelId ? { levelId } : {}),
        ...(curriculumUnitId ? { curriculumUnitId } : {}),
      },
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = await request.json()
    const id = Math.round(Number(body.id))
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: 'ID stage tidak valid.' }, { status: 400 })
    }
    const existingStage = await prisma.gameStage.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!existingStage) {
      return NextResponse.json({ ok: false, message: 'Stage tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existingStage.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah stage pada bahasa ini.')
    }

    const updated = await prisma.gameStage.update({
      where: { id },
      data: {
        ...(typeof body.type === 'string' && body.type.trim() ? { type: body.type.trim() } : {}),
        ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
        ...(typeof body.subtitle === 'string' ? { subtitle: body.subtitle.trim() } : {}),
        ...(body.groups !== undefined ? { groups: parseGroups(body.groups) } : {}),
        ...(body.scripts !== undefined ? { scripts: parseScriptList(body.scripts) } : {}),
        ...(body.levelId !== undefined
          ? {
              levelId:
                typeof body.levelId === 'string' && body.levelId.trim()
                  ? body.levelId.trim()
                  : null,
            }
          : {}),
        ...(body.curriculumUnitId !== undefined
          ? {
              curriculumUnitId:
                typeof body.curriculumUnitId === 'string' && body.curriculumUnitId.trim()
                  ? body.curriculumUnitId.trim()
                  : null,
            }
          : {}),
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
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const id = Math.round(Number(searchParams.get('id')))
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: 'ID stage tidak valid.' }, { status: 400 })
    }
    const existingStage = await prisma.gameStage.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!existingStage) {
      return NextResponse.json({ ok: false, message: 'Stage tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existingStage.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus stage pada bahasa ini.')
    }
    await prisma.gameStage.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus stage.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
