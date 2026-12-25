import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { parseScriptList } from '@/lib/japaneseScript'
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

const ALLOWED_CONTENT_TYPES = new Set(['chars', 'words', 'sentences', 'meaning', 'arrange'])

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
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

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
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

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

    const updated = await prisma.learningUnitItem.update({
      where: { id },
      data: {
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
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
    }
    await prisma.learningUnitItem.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus materi unit.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
