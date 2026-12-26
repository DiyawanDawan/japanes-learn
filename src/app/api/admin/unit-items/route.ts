import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { parseScriptList } from '@/lib/japaneseScript'
import { canEditArenaItem, forbiddenResponse } from '@/lib/rbac'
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

function parseIntList(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value
    .map((v) => Math.max(1, Math.round(Number(v))))
    .filter((n) => Number.isFinite(n) && n >= 1)
}

const ALLOWED_CONTENT_TYPES = new Set([
  'chars',
  'words',
  'sentences',
  'meaning',
  'arrange',
  'learn',
  'match',
  'listen',
  'fill_blank',
  'type_answer',
])

function normalizeContentTypes(body: Record<string, unknown>, fallbackSingle?: string): string[] {
  const arr = Array.isArray(body.contentTypes)
    ? Array.from(
        new Set(
          body.contentTypes
            .map((v) => String(v).trim().toLowerCase())
            .filter((v) => ALLOWED_CONTENT_TYPES.has(v)),
        ),
      )
    : []
  if (arr.length > 0) return arr
  const single = String(body.contentType ?? fallbackSingle ?? 'chars').trim().toLowerCase()
  return ALLOWED_CONTENT_TYPES.has(single) ? [single] : ['chars']
}

function derivePrimaryContentType(contentTypes: string[]): 'chars' | 'words' | 'sentences' {
  if (contentTypes.includes('chars')) return 'chars'
  if (contentTypes.includes('words') || contentTypes.includes('meaning') || contentTypes.includes('arrange')) {
    return 'words'
  }
  return 'sentences'
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const unitId = String(body.unitId || '').trim()
    const baseSectionKey = String(body.sectionKey || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/^-+|-+$/g, '')
    const title = String(body.title || '').trim().slice(0, 120)
    const subtitle = String(body.subtitle || '').trim().slice(0, 260)
    const materialNotes =
      typeof body.materialNotes === 'string' && body.materialNotes.trim()
        ? body.materialNotes.trim().slice(0, 800)
        : null
    const groups = parseGroups(body.groups)
    const scripts = parseScriptList(body.scripts)
    const contentTypes = normalizeContentTypes(body)
    const contentType = derivePrimaryContentType(contentTypes)
    const wordCategories = parseGroups(body.wordCategories)
    const wordIds = parseGroups(body.wordIds)
    const sentenceLevels = parseIntList(body.sentenceLevels)
    const sentenceIds = parseGroups(body.sentenceIds)
    const iconKey = String(body.iconKey || 'book').trim().slice(0, 32)
    const stepNumber = Math.max(1, Math.round(Number(body.stepNumber) || 1))
    const minUnlockedLevel = Math.max(1, Math.min(100, Math.round(Number(body.minUnlockedLevel) || 1)))
    const xpReward = Math.max(0, Math.min(500, Math.round(Number(body.xpReward ?? 20))))
    const totalParts = Math.max(1, Math.min(12, Math.round(Number(body.totalParts) || 4)))
    const partLabels = parseGroups(body.partLabels).slice(0, 12)
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true
    const order = Math.max(1, Math.round(Number(body.order) || 1))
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

    if (!unitId || !baseSectionKey || !title) {
      return NextResponse.json(
        { ok: false, message: 'Unit, jenis aktivitas, dan judul materi wajib diisi.' },
        { status: 400 },
      )
    }

    const parentUnit = await prisma.learningUnit.findUnique({
      where: { id: unitId },
      select: { languageId: true },
    })
    if (!parentUnit) {
      return NextResponse.json({ ok: false, message: 'Unit induk tidak ditemukan.' }, { status: 404 })
    }
    const languageId = parentUnit.languageId
    if (
      !(await canEditArenaItem(auth.user, {
        languageId,
        levelId,
        curriculumUnitId,
      }))
    ) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambah stage pada Arena Game ini.')
    }

    // Enforce mandatory Level & Unit selection when this language has curriculum levels
    const hasLevels = await prisma.languageLevel.count({ where: { languageId } })
    if (hasLevels > 0 && (!curriculumUnitId || !levelId)) {
      return NextResponse.json(
        { ok: false, message: 'Wajib pilih Level/Bagian dan Unit tujuan sebelum menambah materi.' },
        { status: 400 },
      )
    }
    if (curriculumUnitId) {
      const cu = await prisma.curriculumUnit.findUnique({
        where: { id: curriculumUnitId },
        select: { id: true, languageId: true, levelId: true },
      })
      if (!cu) {
        return NextResponse.json({ ok: false, message: 'Unit tujuan tidak ditemukan.' }, { status: 404 })
      }
      if (cu.languageId !== languageId) {
        return NextResponse.json(
          { ok: false, message: 'Unit tujuan harus berasal dari bahasa yang sama.' },
          { status: 400 },
        )
      }
      if (levelId && cu.levelId !== levelId) {
        return NextResponse.json(
          { ok: false, message: 'Unit tujuan tidak berada di dalam level yang dipilih.' },
          { status: 400 },
        )
      }
      levelId = cu.levelId
    } else if (levelId) {
      const lv = await prisma.languageLevel.findUnique({
        where: { id: levelId },
        select: { id: true, languageId: true },
      })
      if (!lv || lv.languageId !== languageId) {
        return NextResponse.json(
          { ok: false, message: 'Level tujuan tidak valid untuk bahasa ini.' },
          { status: 400 },
        )
      }
    }

    // Ensure unique sectionKey per language automatically if admin reuses an activity type preset
    let sectionKey = baseSectionKey
    const existingKeys = await prisma.learningUnitItem.findMany({
      where: { languageId, sectionKey: { startsWith: baseSectionKey } },
      select: { sectionKey: true },
    })
    const taken = new Set(existingKeys.map((r) => r.sectionKey))
    if (taken.has(sectionKey)) {
      let suffix = 2
      while (taken.has(`${baseSectionKey}-${suffix}`)) {
        suffix += 1
      }
      sectionKey = `${baseSectionKey}-${suffix}`
    }

    const created = await prisma.learningUnitItem.create({
      data: {
        language: { connect: { id: languageId } },
        unit: { connect: { id: unitId } },
        ...(levelId ? { level: { connect: { id: levelId } } } : {}),
        ...(curriculumUnitId ? { curriculumUnit: { connect: { id: curriculumUnitId } } } : {}),
        sectionKey,
        stepNumber,
        title,
        subtitle,
        materialNotes,
        contentType,
        contentTypes,
        scripts,
        groups,
        wordCategories,
        wordIds,
        sentenceLevels,
        sentenceIds,
        iconKey,
        minUnlockedLevel,
        xpReward,
        totalParts,
        partLabels,
        isActive,
        order,
      },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah materi unit.'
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
      return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
    }

    const hasContentTypeUpdate =
      body.contentTypes !== undefined || body.contentType !== undefined
    const nextContentTypes = hasContentTypeUpdate
      ? normalizeContentTypes(body)
      : undefined
    const nextPrimaryType = nextContentTypes
      ? derivePrimaryContentType(nextContentTypes)
      : undefined

    const currentItem = await prisma.learningUnitItem.findUnique({
      where: { id },
      select: { id: true, languageId: true, levelId: true, curriculumUnitId: true },
    })
    if (!currentItem) {
      return NextResponse.json({ ok: false, message: 'Materi tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditArenaItem(auth.user, currentItem))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah stage / materi ini.')
    }

    let resolvedLevelId: string | null | undefined = undefined
    let resolvedCuId: string | null | undefined = undefined
    if (body.curriculumUnitId !== undefined) {
      const nextCuId =
        typeof body.curriculumUnitId === 'string' && body.curriculumUnitId.trim()
          ? body.curriculumUnitId.trim()
          : null
      if (nextCuId) {
        const cu = await prisma.curriculumUnit.findUnique({
          where: { id: nextCuId },
          select: { id: true, languageId: true, levelId: true },
        })
        if (!cu) {
          return NextResponse.json({ ok: false, message: 'Unit tujuan tidak ditemukan.' }, { status: 404 })
        }
        if (cu.languageId !== currentItem.languageId) {
          return NextResponse.json(
            { ok: false, message: 'Tidak bisa memindahkan materi ke bahasa yang berbeda.' },
            { status: 400 },
          )
        }
        resolvedCuId = cu.id
        resolvedLevelId = cu.levelId
      } else {
        resolvedCuId = null
      }
    }
    if (body.levelId !== undefined && resolvedLevelId === undefined) {
      const nextLvId =
        typeof body.levelId === 'string' && body.levelId.trim() ? body.levelId.trim() : null
      if (nextLvId) {
        const lv = await prisma.languageLevel.findUnique({
          where: { id: nextLvId },
          select: { id: true, languageId: true },
        })
        if (!lv || lv.languageId !== currentItem.languageId) {
          return NextResponse.json(
            { ok: false, message: 'Level tujuan tidak valid untuk bahasa ini.' },
            { status: 400 },
          )
        }
        resolvedLevelId = lv.id
      } else {
        resolvedLevelId = null
      }
    }
    if (typeof body.unitId === 'string' && body.unitId.trim()) {
      const destUnit = await prisma.learningUnit.findUnique({
        where: { id: body.unitId.trim() },
        select: { id: true, languageId: true },
      })
      if (!destUnit || destUnit.languageId !== currentItem.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Unit induk tujuan tidak valid untuk bahasa ini.' },
          { status: 400 },
        )
      }
    }

    const updated = await prisma.learningUnitItem.update({
      where: { id },
      data: {
        ...(resolvedLevelId !== undefined
          ? {
              level: resolvedLevelId
                ? { connect: { id: resolvedLevelId } }
                : { disconnect: true },
            }
          : {}),
        ...(resolvedCuId !== undefined
          ? {
              curriculumUnit: resolvedCuId
                ? { connect: { id: resolvedCuId } }
                : { disconnect: true },
            }
          : {}),
        ...(typeof body.unitId === 'string' && body.unitId.trim()
          ? { unit: { connect: { id: body.unitId.trim() } } }
          : {}),
        ...(typeof body.sectionKey === 'string' && body.sectionKey.trim()
          ? {
              sectionKey: body.sectionKey
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9-_]/g, '-'),
            }
          : {}),
        ...(body.stepNumber !== undefined
          ? { stepNumber: Math.max(1, Math.round(Number(body.stepNumber) || 1)) }
          : {}),
        ...(typeof body.title === 'string' && body.title.trim()
          ? { title: body.title.trim().slice(0, 120) }
          : {}),
        ...(typeof body.subtitle === 'string' ? { subtitle: body.subtitle.trim().slice(0, 260) } : {}),
        ...(body.materialNotes !== undefined
          ? {
              materialNotes:
                typeof body.materialNotes === 'string' && body.materialNotes.trim()
                  ? body.materialNotes.trim().slice(0, 800)
                  : null,
            }
          : {}),
        ...(body.groups !== undefined ? { groups: parseGroups(body.groups) } : {}),
        ...(body.scripts !== undefined ? { scripts: parseScriptList(body.scripts) } : {}),
        ...(nextPrimaryType !== undefined ? { contentType: nextPrimaryType } : {}),
        ...(nextContentTypes !== undefined ? { contentTypes: nextContentTypes } : {}),
        ...(body.wordCategories !== undefined ? { wordCategories: parseGroups(body.wordCategories) } : {}),
        ...(body.wordIds !== undefined ? { wordIds: parseGroups(body.wordIds) } : {}),
        ...(body.sentenceLevels !== undefined ? { sentenceLevels: parseIntList(body.sentenceLevels) } : {}),
        ...(body.sentenceIds !== undefined ? { sentenceIds: parseGroups(body.sentenceIds) } : {}),
        ...(typeof body.iconKey === 'string' && body.iconKey.trim()
          ? { iconKey: body.iconKey.trim().slice(0, 32) }
          : {}),
        ...(body.minUnlockedLevel !== undefined
          ? { minUnlockedLevel: Math.max(1, Math.min(100, Math.round(Number(body.minUnlockedLevel) || 1))) }
          : {}),
        ...(body.xpReward !== undefined
          ? { xpReward: Math.max(0, Math.min(500, Math.round(Number(body.xpReward) || 20))) }
          : {}),
        ...(body.totalParts !== undefined
          ? { totalParts: Math.max(1, Math.min(12, Math.round(Number(body.totalParts) || 4))) }
          : {}),
        ...(body.partLabels !== undefined
          ? { partLabels: parseGroups(body.partLabels).slice(0, 12) }
          : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code
    const rawMsg = error instanceof Error ? error.message : 'Gagal memperbarui materi unit.'
    if (code === 'P2002' || rawMsg.includes('Unique constraint')) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Kode jenis aktivitas tersebut sudah dipakai materi lain. Gunakan kode yang berbeda (mis. tambah angka -2).',
        },
        { status: 409 },
      )
    }
    return NextResponse.json({ ok: false, message: rawMsg }, { status: 500 })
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
      return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
    }
    const currentItem = await prisma.learningUnitItem.findUnique({
      where: { id },
      select: { id: true, languageId: true, levelId: true, curriculumUnitId: true },
    })
    if (!currentItem) {
      return NextResponse.json({ ok: false, message: 'Materi tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditArenaItem(auth.user, currentItem))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus stage / materi ini.')
    }
    await prisma.learningUnitItem.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus materi unit.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
