import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguageStrict } from '@/lib/language'
import { canEditSection, canEditUnit, forbiddenResponse } from '@/lib/rbac'
import { runWithDeadlockRetry } from '@/lib/prismaRetry'
import prisma from '@/lib/prisma'

const ALLOWED_NODE_TYPES = new Set(['star', 'book', 'headphone'])

function normalizeNodeType(raw: unknown): string {
  const val = String(raw || 'star').trim().toLowerCase()
  return ALLOWED_NODE_TYPES.has(val) ? val : 'star'
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const unitId = searchParams.get('unitId')?.trim() || ''
    const rawLang = extractLanguageParam(request)

    let languageId: string | undefined
    if (rawLang) {
      const lang = await resolveLanguageStrict(rawLang, { allowInactive: true })
      if (!lang) {
        return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
      }
      languageId = lang.id
    }

    const sections = await prisma.unitSection.findMany({
      where: {
        ...(unitId ? { unitId } : {}),
        ...(languageId ? { languageId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        topics: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            _count: { select: { materials: true } },
          },
        },
        _count: { select: { topics: true } },
      },
    })

    return NextResponse.json({ ok: true, data: sections })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar bagian.'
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
    const unitId = String(body.unitId || '').trim()
    const title = String(body.title || '').trim().slice(0, 140)
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 400)
        : null
    const nodeType = normalizeNodeType(body.nodeType)
    const xpReward = Math.max(0, Math.min(500, Math.round(Number(body.xpReward ?? 25))))
    const sequentialLock = typeof body.sequentialLock === 'boolean' ? body.sequentialLock : true
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true

    if (!unitId || !title) {
      return NextResponse.json(
        { ok: false, message: 'Unit dan judul bagian wajib diisi.' },
        { status: 400 },
      )
    }

    const parentUnit = await prisma.curriculumUnit.findUnique({
      where: { id: unitId },
      select: { id: true, languageId: true },
    })
    if (!parentUnit) {
      return NextResponse.json({ ok: false, message: 'Unit tujuan tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditUnit(auth.user, parentUnit.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambahkan bagian pada unit ini.')
    }

    let sortOrder: number
    if (body.sortOrder !== undefined && Number(body.sortOrder) >= 1) {
      sortOrder = Math.max(1, Math.round(Number(body.sortOrder)))
    } else {
      const agg = await prisma.unitSection.aggregate({
        where: { unitId: parentUnit.id },
        _max: { sortOrder: true },
      })
      sortOrder = (agg._max.sortOrder ?? 0) + 1
    }

    const id = `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const created = await prisma.unitSection.create({
      data: {
        id,
        unitId: parentUnit.id,
        languageId: parentUnit.languageId,
        title,
        description,
        nodeType,
        xpReward,
        sequentialLock,
        sortOrder,
        isActive,
        createdBy: auth.user.id,
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah bagian.'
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
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID bagian wajib diisi.' }, { status: 400 })
    }

    const current = await prisma.unitSection.findUnique({
      where: { id },
      select: { id: true, unitId: true, languageId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Bagian tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditSection(auth.user, current.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah bagian ini.')
    }

    if (body.action === 'moveOrder' && (body.direction === 'up' || body.direction === 'down')) {
      if (!(await canEditUnit(auth.user, current.unitId))) {
        return forbiddenResponse('Anda belum memiliki izin untuk mengatur urutan bagian di unit ini.')
      }
      const siblings = await prisma.unitSection.findMany({
        where: { unitId: current.unitId },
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
        .map((secId, position) => ({ id: secId, sortOrder: position + 1 }))
        .filter((u) => curOrderMap.get(u.id) !== u.sortOrder)
        .sort((a, b) => a.id.localeCompare(b.id))

      if (updates.length > 0) {
        await runWithDeadlockRetry(() =>
          prisma.$transaction(
            updates.map((u) =>
              prisma.unitSection.update({
                where: { id: u.id },
                data: { sortOrder: u.sortOrder },
              }),
            ),
          ),
        )
      }
      return NextResponse.json({ ok: true })
    }

    let nextUnitId: string | undefined
    let nextSortOrder: number | undefined
    if (typeof body.unitId === 'string' && body.unitId.trim() && body.unitId.trim() !== current.unitId) {
      const destUnit = await prisma.curriculumUnit.findUnique({
        where: { id: body.unitId.trim() },
        select: { id: true, languageId: true },
      })
      if (!destUnit) {
        return NextResponse.json({ ok: false, message: 'Unit tujuan tidak ditemukan.' }, { status: 404 })
      }
      if (destUnit.languageId !== current.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memindahkan bagian ke bahasa yang berbeda.' },
          { status: 400 },
        )
      }
      const [canEditSrc, canEditDest] = await Promise.all([
        canEditUnit(auth.user, current.unitId),
        canEditUnit(auth.user, destUnit.id),
      ])
      if (!canEditSrc || !canEditDest) {
        return forbiddenResponse(
          'Anda belum memiliki izin untuk memindahkan bagian ke unit tujuan tersebut.',
        )
      }
      nextUnitId = destUnit.id
      if (body.sortOrder === undefined) {
        const agg = await prisma.unitSection.aggregate({
          where: { unitId: destUnit.id },
          _max: { sortOrder: true },
        })
        nextSortOrder = (agg._max.sortOrder ?? 0) + 1
      }
    }

    const updated = await prisma.unitSection.update({
      where: { id },
      data: {
        ...(nextUnitId ? { unitId: nextUnitId } : {}),
        ...(typeof body.title === 'string' && body.title.trim()
          ? { title: body.title.trim().slice(0, 140) }
          : {}),
        ...(body.description !== undefined
          ? {
              description:
                typeof body.description === 'string' && body.description.trim()
                  ? body.description.trim().slice(0, 400)
                  : null,
            }
          : {}),
        ...(body.nodeType !== undefined ? { nodeType: normalizeNodeType(body.nodeType) } : {}),
        ...(body.xpReward !== undefined
          ? { xpReward: Math.max(0, Math.min(500, Math.round(Number(body.xpReward) || 25))) }
          : {}),
        ...(typeof body.sequentialLock === 'boolean' ? { sequentialLock: body.sequentialLock } : {}),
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
    const message = error instanceof Error ? error.message : 'Gagal memperbarui bagian.'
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
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID bagian wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.unitSection.findUnique({
      where: { id },
      select: { unitId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Bagian tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditUnit(auth.user, current.unitId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus bagian ini.')
    }
    await prisma.unitSection.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus bagian.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
