import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { normalizeExerciseTypes } from '@/lib/exerciseTypes'
import { extractLanguageParam, resolveLanguageStrict } from '@/lib/language'
import {
  canEditSection,
  canEditTopic,
  forbiddenResponse,
  getLanguagePermissions,
} from '@/lib/rbac'
import { runWithDeadlockRetry } from '@/lib/prismaRetry'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    const sectionId = searchParams.get('sectionId')?.trim() || ''
    const rawLang = extractLanguageParam(request)

    if (id) {
      const topic = await prisma.sectionTopic.findUnique({
        where: { id },
        include: {
          language: { select: { id: true, code: true, name: true } },
          section: {
            select: {
              id: true,
              title: true,
              unit: {
                select: {
                  id: true,
                  title: true,
                  unitNumber: true,
                  themeColor: true,
                  level: { select: { id: true, code: true, name: true, sortOrder: true } },
                },
              },
            },
          },
          materials: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
          _count: { select: { materials: true } },
        },
      })
      if (!topic) {
        return NextResponse.json({ ok: false, message: 'Pembahasan tidak ditemukan.' }, { status: 404 })
      }
      const [permissions, canEditThisTopic] = await Promise.all([
        getLanguagePermissions(auth.user, topic.languageId),
        canEditTopic(auth.user, topic.id),
      ])
      return NextResponse.json({
        ok: true,
        permissions,
        canEditTopic: canEditThisTopic,
        data: topic,
      })
    }

    let languageId: string | undefined
    if (rawLang) {
      const lang = await resolveLanguageStrict(rawLang, { allowInactive: true })
      if (!lang) {
        return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
      }
      languageId = lang.id
    }

    const topics = await prisma.sectionTopic.findMany({
      where: {
        ...(sectionId ? { sectionId } : {}),
        ...(languageId ? { languageId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        materials: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        _count: { select: { materials: true } },
      },
    })

    return NextResponse.json({ ok: true, data: topics })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar pembahasan.'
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
    const sectionId = String(body.sectionId || '').trim()
    const title = String(body.title || '').trim().slice(0, 140)
    const subtitle =
      typeof body.subtitle === 'string' && body.subtitle.trim()
        ? body.subtitle.trim().slice(0, 260)
        : null
    const exerciseTypes = normalizeExerciseTypes(body.exerciseTypes)
    const xpReward = Math.max(0, Math.min(500, Math.round(Number(body.xpReward ?? 20))))
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true

    if (!sectionId || !title) {
      return NextResponse.json(
        { ok: false, message: 'Bagian dan judul pembahasan wajib diisi.' },
        { status: 400 },
      )
    }

    const parentSection = await prisma.unitSection.findUnique({
      where: { id: sectionId },
      select: { id: true, languageId: true },
    })
    if (!parentSection) {
      return NextResponse.json({ ok: false, message: 'Bagian tujuan tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditSection(auth.user, parentSection.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambahkan pembahasan pada bagian ini.')
    }

    let sortOrder: number
    if (body.sortOrder !== undefined && Number(body.sortOrder) >= 1) {
      sortOrder = Math.max(1, Math.round(Number(body.sortOrder)))
    } else {
      const agg = await prisma.sectionTopic.aggregate({
        where: { sectionId: parentSection.id },
        _max: { sortOrder: true },
      })
      sortOrder = (agg._max.sortOrder ?? 0) + 1
    }

    const id = `top-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const created = await prisma.sectionTopic.create({
      data: {
        id,
        sectionId: parentSection.id,
        languageId: parentSection.languageId,
        title,
        subtitle,
        exerciseTypes,
        xpReward,
        sortOrder,
        isActive,
        createdBy: auth.user.id,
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
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID pembahasan wajib diisi.' }, { status: 400 })
    }

    const current = await prisma.sectionTopic.findUnique({
      where: { id },
      select: { id: true, sectionId: true, languageId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Pembahasan tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditTopic(auth.user, current.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah pembahasan ini.')
    }

    if (body.action === 'moveOrder' && (body.direction === 'up' || body.direction === 'down')) {
      if (!(await canEditSection(auth.user, current.sectionId))) {
        return forbiddenResponse('Anda belum memiliki izin untuk mengatur urutan pembahasan di bagian ini.')
      }
      const siblings = await prisma.sectionTopic.findMany({
        where: { sectionId: current.sectionId },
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
        .map((topId, position) => ({ id: topId, sortOrder: position + 1 }))
        .filter((u) => curOrderMap.get(u.id) !== u.sortOrder)
        .sort((a, b) => a.id.localeCompare(b.id))

      if (updates.length > 0) {
        await runWithDeadlockRetry(() =>
          prisma.$transaction(
            updates.map((u) =>
              prisma.sectionTopic.update({
                where: { id: u.id },
                data: { sortOrder: u.sortOrder },
              }),
            ),
          ),
        )
      }
      return NextResponse.json({ ok: true })
    }

    let nextSectionId: string | undefined
    let nextSortOrder: number | undefined
    if (typeof body.sectionId === 'string' && body.sectionId.trim() && body.sectionId.trim() !== current.sectionId) {
      const destSec = await prisma.unitSection.findUnique({
        where: { id: body.sectionId.trim() },
        select: { id: true, languageId: true },
      })
      if (!destSec) {
        return NextResponse.json({ ok: false, message: 'Bagian tujuan tidak ditemukan.' }, { status: 404 })
      }
      if (destSec.languageId !== current.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memindahkan pembahasan ke bahasa yang berbeda.' },
          { status: 400 },
        )
      }
      const [canEditSrc, canEditDest] = await Promise.all([
        canEditSection(auth.user, current.sectionId),
        canEditSection(auth.user, destSec.id),
      ])
      if (!canEditSrc || !canEditDest) {
        return forbiddenResponse(
          'Anda belum memiliki izin untuk memindahkan pembahasan ke bagian tujuan tersebut.',
        )
      }
      nextSectionId = destSec.id
      if (body.sortOrder === undefined) {
        const agg = await prisma.sectionTopic.aggregate({
          where: { sectionId: destSec.id },
          _max: { sortOrder: true },
        })
        nextSortOrder = (agg._max.sortOrder ?? 0) + 1
      }
    }

    const updated = await prisma.sectionTopic.update({
      where: { id },
      data: {
        ...(nextSectionId ? { sectionId: nextSectionId } : {}),
        ...(typeof body.title === 'string' && body.title.trim()
          ? { title: body.title.trim().slice(0, 140) }
          : {}),
        ...(body.subtitle !== undefined
          ? {
              subtitle:
                typeof body.subtitle === 'string' && body.subtitle.trim()
                  ? body.subtitle.trim().slice(0, 260)
                  : null,
            }
          : {}),
        ...(body.exerciseTypes !== undefined
          ? { exerciseTypes: normalizeExerciseTypes(body.exerciseTypes) }
          : {}),
        ...(body.xpReward !== undefined
          ? { xpReward: Math.max(0, Math.min(500, Math.round(Number(body.xpReward) || 20))) }
          : {}),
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
    const message = error instanceof Error ? error.message : 'Gagal memperbarui pembahasan.'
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
      return NextResponse.json({ ok: false, message: 'ID pembahasan wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.sectionTopic.findUnique({
      where: { id },
      select: { sectionId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Pembahasan tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditSection(auth.user, current.sectionId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus pembahasan ini.')
    }
    await prisma.sectionTopic.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus pembahasan.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
