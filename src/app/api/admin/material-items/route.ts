import { NextResponse } from 'next/server'
import { requirePortalAccess, requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguageStrict } from '@/lib/language'
import prisma from '@/lib/prisma'

const MAX_TITLE = 200
const MAX_READING = 200
const MAX_MEANING = 400
const MAX_NOTE = 800
const MAX_AUDIO = 300

function cleanOptional(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLen) : null
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const materialId = searchParams.get('materialId')?.trim() || ''
    const rawLang = extractLanguageParam(request)

    let languageFilter: string | undefined
    if (rawLang) {
      const resolved = await resolveLanguageStrict(rawLang, { allowInactive: true })
      if (!resolved) {
        return NextResponse.json(
          { ok: false, message: 'Bahasa tidak ditemukan.' },
          { status: 404 },
        )
      }
      languageFilter = resolved.id
    }

    const items = await prisma.materialItem.findMany({
      where: {
        ...(materialId ? { materialId } : {}),
        ...(languageFilter ? { languageId: languageFilter } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        material: {
          select: {
            id: true,
            title: true,
            languageId: true,
            levelId: true,
            curriculumUnitId: true,
          },
        },
      },
    })

    return NextResponse.json({ ok: true, data: items })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat pembahasan.'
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
    const body = (await request.json()) as Record<string, unknown>
    const materialId = String(body.materialId || '').trim()
    const title = String(body.title || '').trim().slice(0, MAX_TITLE)
    const meaning = String(body.meaning || '').trim().slice(0, MAX_MEANING)
    const reading = cleanOptional(body.reading, MAX_READING)
    const exampleNote = cleanOptional(body.exampleNote, MAX_NOTE)
    const audioText = cleanOptional(body.audioText, MAX_AUDIO)
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true

    if (!materialId || !title || !meaning) {
      return NextResponse.json(
        { ok: false, message: 'Materi utama, ungkapan/judul pembahasan, dan arti wajib diisi.' },
        { status: 400 },
      )
    }

    const parent = await prisma.learningUnitItem.findUnique({
      where: { id: materialId },
      select: { id: true, languageId: true },
    })
    if (!parent) {
      return NextResponse.json({ ok: false, message: 'Materi utama tidak ditemukan.' }, { status: 404 })
    }

    if (typeof body.languageId === 'string' && body.languageId.trim() && body.languageId.trim() !== parent.languageId) {
      return NextResponse.json(
        { ok: false, message: 'Pembahasan tidak boleh lintas bahasa.' },
        { status: 400 },
      )
    }

    let sortOrder: number
    if (body.sortOrder !== undefined && Number(body.sortOrder) >= 1) {
      sortOrder = Math.max(1, Math.round(Number(body.sortOrder)))
    } else {
      const agg = await prisma.materialItem.aggregate({
        where: { materialId: parent.id },
        _max: { sortOrder: true },
      })
      sortOrder = (agg._max.sortOrder ?? 0) + 1
    }

    const created = await prisma.materialItem.create({
      data: {
        materialId: parent.id,
        languageId: parent.languageId,
        title,
        reading,
        meaning,
        exampleNote,
        audioText,
        sortOrder,
        isActive,
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah pembahasan.'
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
    const body = (await request.json()) as Record<string, unknown>
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID pembahasan wajib diisi.' }, { status: 400 })
    }

    const current = await prisma.materialItem.findUnique({
      where: { id },
      select: { id: true, materialId: true, languageId: true, sortOrder: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Pembahasan tidak ditemukan.' }, { status: 404 })
    }

    // Optional action: swap sort order up/down within the same material
    if (body.action === 'moveOrder' && (body.direction === 'up' || body.direction === 'down')) {
      const siblings = await prisma.materialItem.findMany({
        where: { materialId: current.materialId },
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

      await prisma.$transaction(
        nextOrder.map((itemId, position) =>
          prisma.materialItem.update({
            where: { id: itemId },
            data: { sortOrder: position + 1 },
          }),
        ),
      )
      return NextResponse.json({ ok: true })
    }

    // Optional move to a different Materi Utama (same language enforced)
    let targetMaterialId = current.materialId
    let movedSortOrder: number | undefined
    if (typeof body.materialId === 'string' && body.materialId.trim() && body.materialId.trim() !== current.materialId) {
      const dest = await prisma.learningUnitItem.findUnique({
        where: { id: body.materialId.trim() },
        select: { id: true, languageId: true },
      })
      if (!dest) {
        return NextResponse.json({ ok: false, message: 'Materi utama tujuan tidak ditemukan.' }, { status: 404 })
      }
      if (dest.languageId !== current.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memindahkan pembahasan ke bahasa yang berbeda.' },
          { status: 400 },
        )
      }
      targetMaterialId = dest.id
      if (body.sortOrder === undefined) {
        const agg = await prisma.materialItem.aggregate({
          where: { materialId: dest.id },
          _max: { sortOrder: true },
        })
        movedSortOrder = (agg._max.sortOrder ?? 0) + 1
      }
    }

    const updated = await prisma.materialItem.update({
      where: { id },
      data: {
        ...(targetMaterialId !== current.materialId ? { materialId: targetMaterialId } : {}),
        ...(typeof body.title === 'string' && body.title.trim()
          ? { title: body.title.trim().slice(0, MAX_TITLE) }
          : {}),
        ...(body.reading !== undefined ? { reading: cleanOptional(body.reading, MAX_READING) } : {}),
        ...(typeof body.meaning === 'string' && body.meaning.trim()
          ? { meaning: body.meaning.trim().slice(0, MAX_MEANING) }
          : {}),
        ...(body.exampleNote !== undefined
          ? { exampleNote: cleanOptional(body.exampleNote, MAX_NOTE) }
          : {}),
        ...(body.audioText !== undefined ? { audioText: cleanOptional(body.audioText, MAX_AUDIO) } : {}),
        ...(body.sortOrder !== undefined
          ? { sortOrder: Math.max(1, Math.round(Number(body.sortOrder) || 1)) }
          : movedSortOrder !== undefined
            ? { sortOrder: movedSortOrder }
            : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui pembahasan.'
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
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID pembahasan wajib diisi.' }, { status: 400 })
    }
    await prisma.materialItem.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus pembahasan.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
