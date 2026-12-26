import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { collectAvailableScripts } from '@/lib/japaneseScript'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const languageId = language.id

    const [units, sections, charGroupsAndScripts, wordRows, sentenceRows, unitMetaRows] = await Promise.all([
      prisma.learningUnit.findMany({
        where: { languageId },
        orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
        include: {
          section: { select: { id: true, sectionNumber: true, title: true } },
          items: {
            orderBy: [{ order: 'asc' }, { stepNumber: 'asc' }],
            include: {
              _count: { select: { materialItems: true } },
            },
          },
        },
      }),
      prisma.learningSection.findMany({
        where: { languageId },
        orderBy: [{ order: 'asc' }, { sectionNumber: 'asc' }],
      }),
      prisma.hiraganaChar.findMany({
        where: { languageId },
        select: { group: true, script: true },
        orderBy: { order: 'asc' },
      }),
      prisma.hiraganaWord.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
        select: { id: true, word: true, romaji: true, meaningId: true, category: true, script: true },
      }),
      prisma.readingSentence.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
        select: { id: true, sentence: true, romaji: true, meaningId: true, level: true, script: true },
      }),
      prisma.$queryRaw<Array<{ id: string; kind: string | null; sequentialLock: boolean | null }>>`
        SELECT id, kind, "sequentialLock" FROM "LearningUnit" WHERE "languageId" = ${languageId}
      `,
    ])

    const metaMap = new Map<string, { id: string; kind: string | null; sequentialLock: boolean | null }>(
      unitMetaRows.map((m: { id: string; kind: string | null; sequentialLock: boolean | null }) => [
        m.id,
        m,
      ]),
    )
    const enrichedUnits = units.map((u) => {
      const meta = metaMap.get(u.id)
      const kind: 'learn' | 'game' =
        meta?.kind === 'game' || (u as { kind?: string }).kind === 'game' ? 'game' : 'learn'
      const rawSeq = (u as { sequentialLock?: boolean }).sequentialLock
      const sequentialLock =
        typeof meta?.sequentialLock === 'boolean'
          ? meta.sequentialLock
          : typeof rawSeq === 'boolean'
            ? rawSeq
            : kind !== 'game'
      return { ...u, kind, sequentialLock }
    })

    const availableGroups = Array.from(new Set(charGroupsAndScripts.map((g) => g.group)))
    const availableScripts = collectAvailableScripts([
      ...charGroupsAndScripts,
      ...wordRows,
      ...sentenceRows,
    ])
    const availableWordCategories = Array.from(new Set(wordRows.map((w) => w.category))).sort()
    const availableSentenceLevels = Array.from(new Set(sentenceRows.map((s) => s.level))).sort(
      (a, b) => Number(a) - Number(b),
    )

    const permissions = await getLanguagePermissions(auth.user!, language.id)
    return NextResponse.json({
      ok: true,
      language,
      permissions,
      sections,
      availableGroups,
      availableScripts,
      availableWordCategories,
      availableWords: wordRows,
      availableSentenceLevels,
      availableSentences: sentenceRows,
      data: enrichedUnits,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar unit.'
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
      return forbiddenResponse('Anda belum memiliki izin untuk menambah Arena / Unit pada bahasa ini.')
    }
    const unitNumber = Math.max(1, Math.round(Number(body.unitNumber) || 1))
    const rawId =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim()
        : `${language.code}-unit-${unitNumber}-${Date.now().toString(36)}`
    const id = rawId.toLowerCase().replace(/[^a-z0-9-_]/g, '-')
    const jpTag = String(body.jpTag || `第${unitNumber}単元`).trim().slice(0, 80)
    const title = String(body.title || '').trim().slice(0, 120)
    const subtitle = String(body.subtitle || '').trim().slice(0, 300)
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || ''))
      ? String(body.accentColor)
      : '#9e2431'
    const kind = body.kind === 'game' ? 'game' : 'learn'
    const sequentialLock =
      typeof body.sequentialLock === 'boolean' ? body.sequentialLock : kind === 'learn'
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true
    const order = Math.max(1, Math.round(Number(body.order) || unitNumber))

    if (!title) {
      return NextResponse.json({ ok: false, message: 'Judul unit wajib diisi.' }, { status: 400 })
    }

    const existingSameNum = await prisma.learningUnit.findFirst({
      where: { languageId: language.id, unitNumber },
      select: { title: true },
    })
    if (existingSameNum) {
      const maxRow = await prisma.learningUnit.aggregate({
        where: { languageId: language.id },
        _max: { unitNumber: true },
      })
      const nextFree = (maxRow._max.unitNumber ?? unitNumber) + 1
      return NextResponse.json(
        {
          ok: false,
          message: `Nomor Unit ${unitNumber} sudah dipakai oleh "${existingSameNum.title}". Gunakan nomor lain (misalnya ${nextFree}).`,
        },
        { status: 409 },
      )
    }

    const sectionId =
      typeof body.sectionId === 'string' && body.sectionId.trim() ? body.sectionId.trim() : null
    const guidebookText =
      typeof body.guidebookText === 'string' && body.guidebookText.trim()
        ? body.guidebookText.trim().slice(0, 1200)
        : null

    const created = await prisma.learningUnit.create({
      data: {
        id,
        language: { connect: { id: language.id } },
        ...(sectionId ? { section: { connect: { id: sectionId } } } : {}),
        unitNumber,
        jpTag,
        title,
        subtitle,
        guidebookText,
        accentColor,
        kind,
        sequentialLock,
        isActive,
        order,
      },
      include: { items: true, section: { select: { id: true, sectionNumber: true, title: true } } },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code
    const raw = error instanceof Error ? error.message : 'Gagal menambah unit.'
    if (code === 'P2002' || raw.includes('Unique constraint')) {
      return NextResponse.json(
        { ok: false, message: 'Nomor unit atau ID unit tersebut sudah dipakai di bahasa ini. Gunakan nomor lain.' },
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
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
    }
    const existing = await prisma.learningUnit.findUnique({
      where: { id },
      select: { id: true, languageId: true },
    })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existing.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah Arena / Unit pada bahasa ini.')
    }

    const updated = await prisma.learningUnit.update({
      where: { id },
      data: {
        ...(body.sectionId !== undefined
          ? {
              section:
                typeof body.sectionId === 'string' && body.sectionId.trim()
                  ? { connect: { id: body.sectionId.trim() } }
                  : { disconnect: true },
            }
          : {}),
        ...(body.guidebookText !== undefined
          ? {
              guidebookText:
                typeof body.guidebookText === 'string' && body.guidebookText.trim()
                  ? body.guidebookText.trim().slice(0, 1200)
                  : null,
            }
          : {}),
        ...(body.unitNumber !== undefined
          ? { unitNumber: Math.max(1, Math.round(Number(body.unitNumber) || 1)) }
          : {}),
        ...(typeof body.jpTag === 'string' && body.jpTag.trim()
          ? { jpTag: body.jpTag.trim().slice(0, 80) }
          : {}),
        ...(typeof body.title === 'string' && body.title.trim()
          ? { title: body.title.trim().slice(0, 120) }
          : {}),
        ...(typeof body.subtitle === 'string' ? { subtitle: body.subtitle.trim().slice(0, 300) } : {}),
        ...(typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentColor)
          ? { accentColor: body.accentColor }
          : {}),
        ...(body.kind === 'game' || body.kind === 'learn' ? { kind: body.kind } : {}),
        ...(typeof body.sequentialLock === 'boolean' ? { sequentialLock: body.sequentialLock } : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
      include: { items: { orderBy: { order: 'asc' } } },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code
    const raw = error instanceof Error ? error.message : 'Gagal memperbarui unit.'
    if (code === 'P2002' || raw.includes('Unique constraint')) {
      return NextResponse.json(
        { ok: false, message: 'Nomor unit tersebut sudah dipakai oleh unit lain di bahasa ini.' },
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
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
    }
    const existing = await prisma.learningUnit.findUnique({
      where: { id },
      select: { id: true, languageId: true },
    })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existing.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus Arena / Unit pada bahasa ini.')
    }
    await prisma.learningUnit.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus unit.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
