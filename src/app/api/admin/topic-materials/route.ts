import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguageStrict } from '@/lib/language'
import { canEditMaterial, canEditTopic, forbiddenResponse } from '@/lib/rbac'
import { runWithDeadlockRetry } from '@/lib/prismaRetry'
import { sanitizeWordHints } from '@/lib/wordHintsSchema'
import prisma from '@/lib/prisma'

function cleanOptional(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLen) : null
}

function cleanContentType(value: unknown): 'auto' | 'character' | 'word' | 'sentence' {
  return value === 'character' || value === 'word' || value === 'sentence'
    ? value
    : 'auto'
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const topicId = searchParams.get('topicId')?.trim() || ''
    const rawLang = extractLanguageParam(request)

    let languageId: string | undefined
    if (rawLang) {
      const lang = await resolveLanguageStrict(rawLang, { allowInactive: true })
      if (!lang) {
        return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
      }
      languageId = lang.id
    }

    const materials = await prisma.topicMaterial.findMany({
      where: {
        ...(topicId ? { topicId } : {}),
        ...(languageId ? { languageId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    })

    return NextResponse.json({ ok: true, data: materials })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar materi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const topicId = String(body.topicId || '').trim()

    if (!topicId) {
      return NextResponse.json({ ok: false, message: 'Pembahasan wajib dipilih.' }, { status: 400 })
    }

    const parentTopic = await prisma.sectionTopic.findUnique({
      where: { id: topicId },
      select: { id: true, languageId: true, language: { select: { code: true } } },
    })
    if (!parentTopic) {
      return NextResponse.json({ ok: false, message: 'Pembahasan tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditTopic(auth.user, parentTopic.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambahkan materi pada pembahasan ini.')
    }
    const isJaParent = parentTopic.language.code === 'ja'

    // Bulk insert from full-page bank selector
    if (Array.isArray(body.items)) {
      const existingRows = await prisma.topicMaterial.findMany({
        where: { topicId: parentTopic.id },
        select: { expression: true, sortOrder: true },
      })
      const existingExprs = new Set(
        existingRows.map((r) => r.expression.trim().toLowerCase()),
      )
      let nextOrder = existingRows.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 1

      const drafts: Array<{
        id: string
        topicId: string
        languageId: string
        wordId: string | null
        sentenceId: string | null
        expression: string
        kanjiForm: string | null
        furigana: string | null
        wordHints?: Prisma.InputJsonValue | typeof Prisma.DbNull
        contentType: 'auto' | 'character' | 'word' | 'sentence'
        reading: string | null
        meaning: string
        exampleNote: string | null
        audioUrl: string | null
        audioText: string | null
        sortOrder: number
        isActive: boolean
        createdBy: string
      }> = []
      let skippedCount = 0

      for (let i = 0; i < body.items.length; i++) {
        const raw = (body.items[i] ?? {}) as Record<string, unknown>
        const expr = String(raw.expression || '').trim().slice(0, 240)
        const mean = String(raw.meaning || '').trim().slice(0, 400)
        if (!expr || !mean) continue
        const key = expr.toLowerCase()
        if (existingExprs.has(key)) {
          skippedCount++
          continue
        }
        existingExprs.add(key)
        drafts.push({
          id: `tm-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          topicId: parentTopic.id,
          languageId: parentTopic.languageId,
          wordId: cleanOptional(raw.wordId, 120),
          sentenceId: cleanOptional(raw.sentenceId, 120),
          expression: expr,
          kanjiForm: cleanOptional(raw.kanjiForm, 240),
          furigana: cleanOptional(raw.furigana, 500),
          ...(() => {
            const cleaned = sanitizeWordHints(raw.wordHints, { isJapanese: isJaParent })
            return cleaned ? { wordHints: cleaned as unknown as Prisma.InputJsonValue } : {}
          })(),
          contentType: cleanContentType(raw.contentType),
          reading: cleanOptional(raw.reading, 200),
          meaning: mean,
          exampleNote: cleanOptional(raw.exampleNote, 800),
          audioUrl: cleanOptional(raw.audioUrl, 500),
          audioText: cleanOptional(raw.audioText, 300) ?? expr,
          sortOrder: nextOrder++,
          isActive: typeof raw.isActive === 'boolean' ? raw.isActive : true,
          createdBy: auth.user.id,
        })
      }

      if (drafts.length === 0) {
        return NextResponse.json({
          ok: true,
          createdCount: 0,
          skippedCount,
          data: [],
        })
      }

      const createdRows = await prisma.$transaction(
        drafts.map((d) => prisma.topicMaterial.create({ data: d })),
      )
      return NextResponse.json(
        {
          ok: true,
          createdCount: createdRows.length,
          skippedCount,
          data: createdRows,
        },
        { status: 201 },
      )
    }

    const expression = String(body.expression || '').trim().slice(0, 240)
    const kanjiForm = cleanOptional(body.kanjiForm, 240)
    const furigana = cleanOptional(body.furigana, 500)
    const wordHints = sanitizeWordHints(body.wordHints, { isJapanese: isJaParent })
    const contentType = cleanContentType(body.contentType)
    const wordId = cleanOptional(body.wordId, 120)
    const sentenceId = cleanOptional(body.sentenceId, 120)
    const meaning = String(body.meaning || '').trim().slice(0, 400)
    const reading = cleanOptional(body.reading, 200)
    const exampleNote = cleanOptional(body.exampleNote, 800)
    const audioUrl = cleanOptional(body.audioUrl, 500)
    const audioText = cleanOptional(body.audioText, 300)
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true

    if (!expression || !meaning) {
      return NextResponse.json(
        { ok: false, message: 'Pembahasan, ungkapan/kalimat materi, dan arti wajib diisi.' },
        { status: 400 },
      )
    }

    let sortOrder: number
    if (body.sortOrder !== undefined && Number(body.sortOrder) >= 1) {
      sortOrder = Math.max(1, Math.round(Number(body.sortOrder)))
    } else {
      const agg = await prisma.topicMaterial.aggregate({
        where: { topicId: parentTopic.id },
        _max: { sortOrder: true },
      })
      sortOrder = (agg._max.sortOrder ?? 0) + 1
    }

    const id = `tm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const created = await prisma.topicMaterial.create({
      data: {
        id,
        topicId: parentTopic.id,
        languageId: parentTopic.languageId,
        wordId,
        sentenceId,
        expression,
        kanjiForm,
        furigana,
        ...(wordHints ? { wordHints: wordHints as unknown as Prisma.InputJsonValue } : {}),
        contentType,
        reading,
        meaning,
        exampleNote,
        audioUrl,
        audioText,
        sortOrder,
        isActive,
        createdBy: auth.user.id,
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah materi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>

    // Bulk actions on multiple materials (setActive | moveTopic)
    if (Array.isArray(body.ids) && body.ids.length > 0) {
      const ids = Array.from(
        new Set(body.ids.map((x) => String(x || '').trim()).filter(Boolean)),
      ).slice(0, 500)
      if (ids.length === 0) {
        return NextResponse.json({ ok: false, message: 'Pilih minimal 1 materi.' }, { status: 400 })
      }
      const targetMats = await prisma.topicMaterial.findMany({
        where: { id: { in: ids } },
        select: { topicId: true },
      })
      const uniqueTopicIds = Array.from(new Set<string>(targetMats.map((m) => m.topicId)))
      for (const tId of uniqueTopicIds) {
        if (!(await canEditTopic(auth.user, tId))) {
          return forbiddenResponse('Anda belum memiliki izin untuk mengubah sebagian materi yang dipilih.')
        }
      }
      if (body.action === 'setActive' && typeof body.isActive === 'boolean') {
        const res = await prisma.topicMaterial.updateMany({
          where: { id: { in: ids } },
          data: { isActive: body.isActive },
        })
        return NextResponse.json({ ok: true, updatedCount: res.count })
      }
      if (body.action === 'moveTopic' && typeof body.topicId === 'string' && body.topicId.trim()) {
        const destTopic = await prisma.sectionTopic.findUnique({
          where: { id: body.topicId.trim() },
          select: { id: true, languageId: true },
        })
        if (!destTopic) {
          return NextResponse.json(
            { ok: false, message: 'Pembahasan tujuan tidak ditemukan.' },
            { status: 404 },
          )
        }
        if (!(await canEditTopic(auth.user, destTopic.id))) {
          return forbiddenResponse('Anda belum memiliki izin untuk memindahkan materi ke pembahasan tujuan.')
        }
        const agg = await prisma.topicMaterial.aggregate({
          where: { topicId: destTopic.id },
          _max: { sortOrder: true },
        })
        const baseOrder = agg._max.sortOrder ?? 0
        const sortedMoveItems = ids
          .map((matId, idx) => ({ id: matId, sortOrder: baseOrder + idx + 1 }))
          .sort((a, b) => a.id.localeCompare(b.id))
        await runWithDeadlockRetry(() =>
          prisma.$transaction(
            sortedMoveItems.map((item) =>
              prisma.topicMaterial.update({
                where: { id: item.id },
                data: {
                  topicId: destTopic.id,
                  languageId: destTopic.languageId,
                  sortOrder: item.sortOrder,
                },
              }),
            ),
          ),
        )
        return NextResponse.json({ ok: true, updatedCount: ids.length })
      }
    }

    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
    }

    const current = await prisma.topicMaterial.findUnique({
      where: { id },
      select: {
        id: true,
        topicId: true,
        languageId: true,
        language: { select: { code: true } },
      },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Materi tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditTopic(auth.user, current.topicId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah materi ini.')
    }
    const isJaCurrent = current.language.code === 'ja'

    if (body.action === 'moveOrder' && (body.direction === 'up' || body.direction === 'down')) {
      const siblings = await prisma.topicMaterial.findMany({
        where: { topicId: current.topicId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, sortOrder: true },
      })
      const idx = siblings.findIndex((s) => s.id === current.id)
      const targetIdx = body.direction === 'up' ? idx - 1 : idx + 1
      if (idx === -1 || targetIdx < 0 || targetIdx >= siblings.length) {
        return NextResponse.json({ ok: true })
      }
      const nextOrder = siblings.map((s) => s.id)
      const [moved] = nextOrder.splice(idx, 1)
      nextOrder.splice(targetIdx, 0, moved)

      const curOrderMap = new Map(siblings.map((s) => [s.id, s.sortOrder]))
      const updates = nextOrder
        .map((matId, position) => ({ id: matId, sortOrder: position + 1 }))
        .filter((u) => curOrderMap.get(u.id) !== u.sortOrder)
        .sort((a, b) => a.id.localeCompare(b.id))

      if (updates.length > 0) {
        await runWithDeadlockRetry(() =>
          prisma.$transaction(
            updates.map((u) =>
              prisma.topicMaterial.update({
                where: { id: u.id },
                data: { sortOrder: u.sortOrder },
              }),
            ),
          ),
        )
      }
      return NextResponse.json({ ok: true })
    }

    let nextTopicId: string | undefined
    let nextSortOrder: number | undefined
    if (typeof body.topicId === 'string' && body.topicId.trim() && body.topicId.trim() !== current.topicId) {
      const destTopic = await prisma.sectionTopic.findUnique({
        where: { id: body.topicId.trim() },
        select: { id: true, languageId: true },
      })
      if (!destTopic) {
        return NextResponse.json({ ok: false, message: 'Pembahasan tujuan tidak ditemukan.' }, { status: 404 })
      }
      if (destTopic.languageId !== current.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memindahkan materi ke bahasa yang berbeda.' },
          { status: 400 },
        )
      }
      if (!(await canEditTopic(auth.user, destTopic.id))) {
        return forbiddenResponse(
          'Anda belum memiliki izin untuk memindahkan materi ke pembahasan tujuan tersebut.',
        )
      }
      nextTopicId = destTopic.id
      if (body.sortOrder === undefined) {
        const agg = await prisma.topicMaterial.aggregate({
          where: { topicId: destTopic.id },
          _max: { sortOrder: true },
        })
        nextSortOrder = (agg._max.sortOrder ?? 0) + 1
      }
    }

    const updated = await prisma.topicMaterial.update({
      where: { id },
      data: {
        ...(nextTopicId ? { topicId: nextTopicId } : {}),
        ...(typeof body.expression === 'string' && body.expression.trim()
          ? { expression: body.expression.trim().slice(0, 240) }
          : {}),
        ...(body.kanjiForm !== undefined ? { kanjiForm: cleanOptional(body.kanjiForm, 240) } : {}),
        ...(body.furigana !== undefined ? { furigana: cleanOptional(body.furigana, 500) } : {}),
        ...(body.wordHints !== undefined
          ? {
              wordHints: (() => {
                const cleaned = sanitizeWordHints(body.wordHints, { isJapanese: isJaCurrent })
                return cleaned
                  ? (cleaned as unknown as Prisma.InputJsonValue)
                  : Prisma.DbNull
              })(),
            }
          : {}),
        ...(body.contentType !== undefined
          ? { contentType: cleanContentType(body.contentType) }
          : {}),
        ...(body.wordId !== undefined ? { wordId: cleanOptional(body.wordId, 120) } : {}),
        ...(body.sentenceId !== undefined ? { sentenceId: cleanOptional(body.sentenceId, 120) } : {}),
        ...(body.reading !== undefined ? { reading: cleanOptional(body.reading, 200) } : {}),
        ...(typeof body.meaning === 'string' && body.meaning.trim()
          ? { meaning: body.meaning.trim().slice(0, 400) }
          : {}),
        ...(body.exampleNote !== undefined
          ? { exampleNote: cleanOptional(body.exampleNote, 800) }
          : {}),
        ...(body.audioUrl !== undefined ? { audioUrl: cleanOptional(body.audioUrl, 500) } : {}),
        ...(body.audioText !== undefined ? { audioText: cleanOptional(body.audioText, 300) } : {}),
        ...(body.sortOrder !== undefined
          ? { sortOrder: Math.max(1, Math.round(Number(body.sortOrder) || 1)) }
          : nextSortOrder !== undefined
            ? { sortOrder: nextSortOrder }
            : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui materi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    const idsParam = searchParams.get('ids')?.trim() || ''

    if (idsParam) {
      const ids = Array.from(
        new Set(idsParam.split(',').map((s) => s.trim()).filter(Boolean)),
      ).slice(0, 500)
      if (ids.length === 0) {
        return NextResponse.json({ ok: false, message: 'Daftar ID materi kosong.' }, { status: 400 })
      }
      const mats = await prisma.topicMaterial.findMany({
        where: { id: { in: ids } },
        select: { topicId: true },
      })
      for (const tId of Array.from(new Set<string>(mats.map((m) => m.topicId)))) {
        if (!(await canEditTopic(auth.user, tId))) {
          return forbiddenResponse('Anda belum memiliki izin untuk menghapus sebagian materi yang dipilih.')
        }
      }
      const deleted = await prisma.topicMaterial.deleteMany({
        where: { id: { in: ids } },
      })
      return NextResponse.json({ ok: true, deletedCount: deleted.count })
    }

    if (id) {
      if (!(await canEditMaterial(auth.user, id))) {
        return forbiddenResponse('Anda belum memiliki izin untuk menghapus materi ini.')
      }
      await prisma.topicMaterial.delete({ where: { id } })
      return NextResponse.json({ ok: true, deletedCount: 1 })
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (body && Array.isArray(body.ids)) {
      const ids = Array.from(
        new Set(body.ids.map((x) => String(x || '').trim()).filter(Boolean)),
      ).slice(0, 500)
      if (ids.length === 0) {
        return NextResponse.json({ ok: false, message: 'Pilih minimal 1 materi untuk dihapus.' }, { status: 400 })
      }
      const mats = await prisma.topicMaterial.findMany({
        where: { id: { in: ids } },
        select: { topicId: true },
      })
      for (const tId of Array.from(new Set<string>(mats.map((m) => m.topicId)))) {
        if (!(await canEditTopic(auth.user, tId))) {
          return forbiddenResponse('Anda belum memiliki izin untuk menghapus sebagian materi yang dipilih.')
        }
      }
      const deleted = await prisma.topicMaterial.deleteMany({
        where: { id: { in: ids } },
      })
      return NextResponse.json({ ok: true, deletedCount: deleted.count })
    }

    return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus materi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
