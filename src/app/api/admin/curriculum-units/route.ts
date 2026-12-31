import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import {
  canEditLevel,
  canEditUnit,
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
    if (id) {
      const unit = await prisma.curriculumUnit.findUnique({
        where: { id },
        include: {
          language: { select: { id: true, code: true, name: true } },
          level: { select: { id: true, code: true, name: true, sortOrder: true } },
          sections: {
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
          },
          _count: { select: { items: true, stages: true, sections: true } },
        },
      })
      if (!unit) {
        return NextResponse.json({ ok: false, message: 'Unit kurikulum tidak ditemukan.' }, { status: 404 })
      }
      const permissions = await getLanguagePermissions(auth.user, unit.languageId)
      const canEditThisUnit =
        permissions.canEditLanguage ||
        permissions.editableLevelIds.includes(unit.levelId) ||
        permissions.editableUnitIds.includes(unit.id)
      return NextResponse.json({
        ok: true,
        permissions,
        canEditUnit: canEditThisUnit,
        data: unit,
      })
    }

    const levelId = searchParams.get('levelId')?.trim() || ''
    const q = searchParams.get('q')?.trim() || ''
    const focusUnitId = searchParams.get('focusUnitId')?.trim() || ''
    const pageParam = searchParams.get('page')
    const limitParam = searchParams.get('limit')
    const isPaginated = pageParam !== null || limitParam !== null
    const limit = Math.min(100, Math.max(5, Math.round(Number(limitParam) || 10)))
    let page = Math.max(1, Math.round(Number(pageParam) || 1))

    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })

    const baseWhere = {
      languageId: language.id,
      ...(levelId ? { levelId } : {}),
    }

    const numMatch = q.match(/^(?:u(?:nit)?\s*)?(\d+)$/i)
    const parsedUnitNum = numMatch ? Number(numMatch[1]) : null

    const where = {
      ...baseWhere,
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
              ...(parsedUnitNum && Number.isInteger(parsedUnitNum)
                ? [{ unitNumber: parsedUnitNum }]
                : []),
              {
                sections: {
                  some: {
                    OR: [
                      { title: { contains: q, mode: 'insensitive' as const } },
                      { description: { contains: q, mode: 'insensitive' as const } },
                      {
                        topics: {
                          some: {
                            title: { contains: q, mode: 'insensitive' as const },
                          },
                        },
                      },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    }

    // If caller asks to focus a specific unitId (e.g. from "Lihat Node ->"), resolve its exact page on server
    if (isPaginated && focusUnitId && !q) {
      const orderedIds = await prisma.curriculumUnit.findMany({
        where: baseWhere,
        orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
        select: { id: true },
      })
      const focusIdx = orderedIds.findIndex((row) => row.id === focusUnitId)
      if (focusIdx >= 0) {
        page = Math.floor(focusIdx / limit) + 1
      }
    }

    const [total, totalUnitsInScope, totalSections, totalTopics, totalMaterials, permissions] =
      await Promise.all([
        prisma.curriculumUnit.count({ where }),
        prisma.curriculumUnit.count({ where: baseWhere }),
        prisma.unitSection.count({
          where: {
            languageId: language.id,
            ...(levelId ? { unit: { levelId } } : {}),
          },
        }),
        prisma.sectionTopic.count({
          where: {
            languageId: language.id,
            ...(levelId ? { section: { unit: { levelId } } } : {}),
          },
        }),
        prisma.topicMaterial.count({
          where: {
            languageId: language.id,
            ...(levelId ? { topic: { section: { unit: { levelId } } } } : {}),
          },
        }),
        getLanguagePermissions(auth.user, language.id),
      ])

    const totalPages = isPaginated ? Math.max(1, Math.ceil(total / limit)) : 1
    if (isPaginated && page > totalPages) {
      page = totalPages
    }
    const skip = isPaginated ? (page - 1) * limit : undefined
    const take = isPaginated ? limit : undefined

    const units = await prisma.curriculumUnit.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
      ...(skip !== undefined ? { skip } : {}),
      ...(take !== undefined ? { take } : {}),
      include: {
        level: { select: { id: true, code: true, name: true } },
        items: {
          orderBy: [{ order: 'asc' }, { stepNumber: 'asc' }],
          select: {
            id: true,
            sectionKey: true,
            stepNumber: true,
            title: true,
            subtitle: true,
            contentType: true,
            contentTypes: true,
            scripts: true,
            isActive: true,
            _count: { select: { materialItems: true } },
          },
        },
        stages: {
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            stageNumber: true,
            type: true,
            title: true,
            subtitle: true,
            scripts: true,
            groups: true,
            questionCount: true,
          },
        },
        sections: {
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
        },
        _count: { select: { items: true, stages: true, sections: true } },
      },
    })

    return NextResponse.json({
      ok: true,
      language,
      permissions,
      page,
      limit: isPaginated ? limit : total,
      total,
      totalPages,
      stats: {
        totalUnits: totalUnitsInScope,
        totalSections,
        totalTopics,
        totalMaterials,
      },
      data: units,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat unit kurikulum.'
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
    const levelId = String(body.levelId || '').trim()
    const title = String(body.title || '').trim().slice(0, 140)
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 400)
        : null
    const guidebookText =
      typeof body.guidebookText === 'string' && body.guidebookText.trim()
        ? body.guidebookText.trim().slice(0, 1200)
        : null
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || ''))
      ? String(body.accentColor)
      : '#9e2431'
    const themeColor = /^#[0-9a-fA-F]{6}$/.test(String(body.themeColor || ''))
      ? String(body.themeColor)
      : accentColor
    const sequentialLock =
      typeof body.sequentialLock === 'boolean' ? body.sequentialLock : true
    const unitNumber = Math.max(1, Math.round(Number(body.unitNumber) || 1))
    const sortOrder = Math.max(1, Math.round(Number(body.sortOrder) || unitNumber))
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true

    if (!levelId || !title) {
      return NextResponse.json(
        { ok: false, message: 'Jenjang dan judul unit wajib diisi.' },
        { status: 400 },
      )
    }

    const level = await prisma.languageLevel.findUnique({
      where: { id: levelId },
      select: { id: true, languageId: true, code: true },
    })
    if (!level) {
      return NextResponse.json({ ok: false, message: 'Jenjang tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLevel(auth.user, level.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambahkan unit pada level ini.')
    }

    const id = `cu-${level.code.toLowerCase()}-${unitNumber}-${Date.now().toString(36)}`
    const created = await prisma.curriculumUnit.create({
      data: {
        id,
        levelId: level.id,
        languageId: level.languageId,
        unitNumber,
        title,
        description,
        guidebookText,
        accentColor,
        themeColor,
        sequentialLock,
        sortOrder,
        isActive,
        createdBy: auth.user.id,
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah unit kurikulum.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

function buildUnitUpdateFields(body: Record<string, unknown>) {
  const validAccent =
    typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentColor)
      ? body.accentColor
      : undefined
  const validTheme =
    typeof body.themeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.themeColor)
      ? body.themeColor
      : undefined

  return {
    ...(body.unitNumber !== undefined
      ? { unitNumber: Math.max(1, Math.round(Number(body.unitNumber) || 1)) }
      : {}),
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
    ...(body.guidebookText !== undefined
      ? {
          guidebookText:
            typeof body.guidebookText === 'string' && body.guidebookText.trim()
              ? body.guidebookText.trim().slice(0, 1200)
              : null,
        }
      : {}),
    ...(validAccent || validTheme ? { accentColor: validAccent ?? validTheme } : {}),
    ...(validTheme || validAccent ? { themeColor: validTheme ?? validAccent } : {}),
    ...(typeof body.sequentialLock === 'boolean' ? { sequentialLock: body.sequentialLock } : {}),
    ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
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
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
    }
    if (body.action === 'reorderUnits' || body.action === 'moveUnitToPosition') {
      const firstUnit = await prisma.curriculumUnit.findUnique({
        where: { id },
        select: { levelId: true },
      })
      if (!firstUnit) {
        return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan.' }, { status: 404 })
      }
      if (!(await canEditLevel(auth.user, firstUnit.levelId))) {
        return forbiddenResponse('Anda belum memiliki izin untuk mengurutkan unit pada level ini.')
      }
    } else if (!(await canEditUnit(auth.user, id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah unit ini.')
    }

    // Optional action: attach/detach existing item or stage directly to this unit
    if (body.action === 'attachItem' && typeof body.itemId === 'string') {
      const [unit, targetItem] = await Promise.all([
        prisma.curriculumUnit.findUnique({
          where: { id },
          select: { id: true, levelId: true, languageId: true },
        }),
        prisma.learningUnitItem.findUnique({
          where: { id: body.itemId },
          select: { id: true, languageId: true },
        }),
      ])
      if (!unit || !targetItem) {
        return NextResponse.json({ ok: false, message: 'Unit atau materi tidak ditemukan.' }, { status: 404 })
      }
      if (unit.languageId !== targetItem.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memasangkan materi dari bahasa berbeda.' },
          { status: 400 },
        )
      }
      await prisma.learningUnitItem.update({
        where: { id: targetItem.id },
        data: { levelId: unit.levelId, curriculumUnitId: unit.id },
      })
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'detachItem' && typeof body.itemId === 'string') {
      await prisma.learningUnitItem.updateMany({
        where: { id: body.itemId, curriculumUnitId: id },
        data: { curriculumUnitId: null },
      })
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'attachStage' && body.stageId !== undefined) {
      const stageId = Math.round(Number(body.stageId))
      if (!Number.isInteger(stageId)) {
        return NextResponse.json({ ok: false, message: 'ID stage tidak valid.' }, { status: 400 })
      }
      const [unit, targetStage] = await Promise.all([
        prisma.curriculumUnit.findUnique({
          where: { id },
          select: { id: true, levelId: true, languageId: true },
        }),
        prisma.gameStage.findUnique({
          where: { id: stageId },
          select: { id: true, languageId: true },
        }),
      ])
      if (!unit || !targetStage) {
        return NextResponse.json({ ok: false, message: 'Unit atau stage tidak ditemukan.' }, { status: 404 })
      }
      if (unit.languageId !== targetStage.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memasangkan stage dari bahasa berbeda.' },
          { status: 400 },
        )
      }
      await prisma.gameStage.update({
        where: { id: stageId },
        data: { levelId: unit.levelId, curriculumUnitId: unit.id },
      })
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'detachStage' && body.stageId !== undefined) {
      const stageId = Math.round(Number(body.stageId))
      if (!Number.isInteger(stageId)) {
        return NextResponse.json({ ok: false, message: 'ID stage tidak valid.' }, { status: 400 })
      }
      await prisma.gameStage.updateMany({
        where: { id: stageId, curriculumUnitId: id },
        data: { curriculumUnitId: null },
      })
      return NextResponse.json({ ok: true })
    }

    // Optional moveUnit: move this unit to another level (same language enforced)
    // and cascade levelId to all LearningUnitItem & GameStage inside it.
    if (body.action === 'moveUnit' || (typeof body.levelId === 'string' && body.levelId.trim())) {
      const targetLevelId = String(body.levelId || '').trim()
      if (!targetLevelId) {
        return NextResponse.json({ ok: false, message: 'Level tujuan wajib dipilih.' }, { status: 400 })
      }
      const [currentUnit, destLevel] = await Promise.all([
        prisma.curriculumUnit.findUnique({
          where: { id },
          select: { id: true, languageId: true, levelId: true },
        }),
        prisma.languageLevel.findUnique({
          where: { id: targetLevelId },
          select: { id: true, languageId: true, code: true, name: true },
        }),
      ])
      if (!currentUnit || !destLevel) {
        return NextResponse.json({ ok: false, message: 'Unit atau level tujuan tidak ditemukan.' }, { status: 404 })
      }
      if (destLevel.id !== currentUnit.levelId) {
        const [canEditSrc, canEditDest] = await Promise.all([
          canEditLevel(auth.user, currentUnit.levelId),
          canEditLevel(auth.user, destLevel.id),
        ])
        if (!canEditSrc || !canEditDest) {
          return forbiddenResponse(
            'Anda belum memiliki izin untuk memindahkan unit ke level tujuan tersebut.',
          )
        }
      }
      if (currentUnit.languageId !== destLevel.languageId) {
        return NextResponse.json(
          { ok: false, message: 'Tidak bisa memindahkan unit ke level dari bahasa berbeda.' },
          { status: 400 },
        )
      }
      const agg = await prisma.curriculumUnit.aggregate({
        where: { levelId: destLevel.id },
        _max: { sortOrder: true },
      })
      const nextSortOrder =
        body.sortOrder !== undefined
          ? Math.max(1, Math.round(Number(body.sortOrder) || 1))
          : currentUnit.levelId === destLevel.id
            ? undefined
            : (agg._max.sortOrder ?? 0) + 1

      const [updated] = await runWithDeadlockRetry(() =>
        prisma.$transaction([
          prisma.curriculumUnit.update({
            where: { id },
            data: {
              levelId: destLevel.id,
              ...buildUnitUpdateFields(body),
              ...(nextSortOrder !== undefined ? { sortOrder: nextSortOrder } : {}),
            },
          }),
          prisma.learningUnitItem.updateMany({
            where: { curriculumUnitId: id },
            data: { levelId: destLevel.id },
          }),
          prisma.gameStage.updateMany({
            where: { curriculumUnitId: id },
            data: { levelId: destLevel.id },
          }),
        ]),
      )
      return NextResponse.json({ ok: true, data: updated, movedToLevel: destLevel })
    }

    if (body.action === 'moveUnitToPosition') {
      const targetUnit = await prisma.curriculumUnit.findUnique({
        where: { id },
        select: { id: true, levelId: true, languageId: true },
      })
      if (!targetUnit) {
        return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan.' }, { status: 404 })
      }
      const levelUnits = await prisma.curriculumUnit.findMany({
        where: { languageId: targetUnit.languageId, levelId: targetUnit.levelId },
        orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
        select: { id: true, title: true, sortOrder: true, unitNumber: true },
      })
      const fromIdx = levelUnits.findIndex((u) => u.id === id)
      if (fromIdx === -1) {
        return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan pada level ini.' }, { status: 404 })
      }
      const totalInLevel = levelUnits.length
      let toIdx = fromIdx
      if (body.targetPosition !== undefined) {
        const pos = Math.round(Number(body.targetPosition))
        if (!Number.isFinite(pos) || pos < 1 || pos > totalInLevel) {
          return NextResponse.json(
            { ok: false, message: `Nomor urutan harus antara 1 sampai ${totalInLevel}.` },
            { status: 400 },
          )
        }
        toIdx = pos - 1
      } else if (body.delta !== undefined) {
        const delta = Math.round(Number(body.delta))
        toIdx = Math.max(0, Math.min(totalInLevel - 1, fromIdx + delta))
      }
      if (toIdx !== fromIdx) {
        const next = [...levelUnits]
        const [moved] = next.splice(fromIdx, 1)
        next.splice(toIdx, 0, moved)

        const pendingUpdates = next
          .map((row, idx) => {
            const nextNum = idx + 1
            const nextTitle = /^Unit\s*\d+\s*:\s*/i.test(row.title.trim())
              ? `Unit ${nextNum}: ${row.title.trim().replace(/^Unit\s*\d+\s*:\s*/i, '')}`
              : row.title
            const changed =
              row.sortOrder !== nextNum ||
              row.unitNumber !== nextNum ||
              row.title !== nextTitle
            return changed
              ? { id: row.id, sortOrder: nextNum, unitNumber: nextNum, title: nextTitle }
              : null
          })
          .filter(
            (u): u is { id: string; sortOrder: number; unitNumber: number; title: string } =>
              u !== null,
          )
          .sort((a, b) => a.id.localeCompare(b.id))

        if (pendingUpdates.length > 0) {
          await runWithDeadlockRetry(() =>
            prisma.$transaction(
              pendingUpdates.map((u) =>
                prisma.curriculumUnit.update({
                  where: { id: u.id },
                  data: {
                    sortOrder: u.sortOrder,
                    unitNumber: u.unitNumber,
                    title: u.title,
                  },
                }),
              ),
            ),
          )
        }
      }
      return NextResponse.json({ ok: true, newPosition: toIdx + 1, totalUnits: totalInLevel })
    }

    if (body.action === 'reorderUnits' && Array.isArray(body.orderedIds)) {
      const orderedIds = Array.from(
        new Set(
          body.orderedIds
            .map((v) => String(v || '').trim())
            .filter(Boolean),
        ),
      )
      if (orderedIds.length === 0) {
        return NextResponse.json({ ok: false, message: 'Daftar ID unit kosong.' }, { status: 400 })
      }
      const existing = await prisma.curriculumUnit.findMany({
        where: { id: { in: orderedIds } },
        select: { id: true, title: true, sortOrder: true, unitNumber: true, languageId: true, levelId: true },
      })
      if (existing.length !== orderedIds.length) {
        return NextResponse.json({ ok: false, message: 'Sebagian unit tidak ditemukan.' }, { status: 404 })
      }
      const first = existing[0]
      if (existing.some((u) => u.languageId !== first.languageId || u.levelId !== first.levelId)) {
        return NextResponse.json(
          { ok: false, message: 'Semua unit yang diurutkan harus berada pada level yang sama.' },
          { status: 400 },
        )
      }
      const byId = new Map<string, (typeof existing)[number]>(
        existing.map((u) => [u.id, u]),
      )
      // Compute only actually-changed rows and sort deterministically by PK `id` ASC
      // so concurrent transactions acquire row locks in identical order (prevents PG 40P01 deadlock).
      const pendingUpdates = orderedIds
        .map((uid, idx) => {
          const row = byId.get(uid)
          if (!row) return null
          const nextNum = idx + 1
          const nextTitle = /^Unit\s*\d+\s*:\s*/i.test(row.title.trim())
            ? `Unit ${nextNum}: ${row.title.trim().replace(/^Unit\s*\d+\s*:\s*/i, '')}`
            : row.title
          const changed =
            row.sortOrder !== nextNum ||
            row.unitNumber !== nextNum ||
            row.title !== nextTitle
          return changed ? { id: uid, sortOrder: nextNum, unitNumber: nextNum, title: nextTitle } : null
        })
        .filter((u): u is { id: string; sortOrder: number; unitNumber: number; title: string } => u !== null)
        .sort((a, b) => a.id.localeCompare(b.id))

      if (pendingUpdates.length > 0) {
        await runWithDeadlockRetry(() =>
          prisma.$transaction(
            pendingUpdates.map((u) =>
              prisma.curriculumUnit.update({
                where: { id: u.id },
                data: {
                  sortOrder: u.sortOrder,
                  unitNumber: u.unitNumber,
                  title: u.title,
                },
              }),
            ),
          ),
        )
      }
      return NextResponse.json({ ok: true })
    }

    const updated = await prisma.curriculumUnit.update({
      where: { id },
      data: {
        ...buildUnitUpdateFields(body),
        ...(body.sortOrder !== undefined
          ? { sortOrder: Math.max(1, Math.round(Number(body.sortOrder) || 1)) }
          : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui unit kurikulum.'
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
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
    }
    const existingUnit = await prisma.curriculumUnit.findUnique({
      where: { id },
      select: { levelId: true },
    })
    if (!existingUnit) {
      return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLevel(auth.user, existingUnit.levelId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus unit ini.')
    }
    await prisma.curriculumUnit.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus unit kurikulum.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
