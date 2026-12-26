import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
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
      return NextResponse.json({ ok: true, data: unit })
    }

    const levelId = searchParams.get('levelId')?.trim() || ''
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })

    const units = await prisma.curriculumUnit.findMany({
      where: {
        languageId: language.id,
        ...(levelId ? { levelId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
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
  const auth = await requireSuperAdmin()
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
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json()) as Record<string, unknown>
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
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
      await prisma.learningUnitItem.update({
        where: { id: body.itemId },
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
      await prisma.gameStage.update({
        where: { id: stageId },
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

      const [updated] = await prisma.$transaction([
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
      ])
      return NextResponse.json({ ok: true, data: updated, movedToLevel: destLevel })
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
        select: { id: true, title: true, languageId: true, levelId: true },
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
      await prisma.$transaction(
        orderedIds.map((uid, idx) => {
          const row = byId.get(uid)
          const nextNum = idx + 1
          const nextTitle =
            row && /^Unit\s*\d+\s*:\s*/i.test(row.title.trim())
              ? `Unit ${nextNum}: ${row.title.trim().replace(/^Unit\s*\d+\s*:\s*/i, '')}`
              : row?.title
          return prisma.curriculumUnit.update({
            where: { id: uid },
            data: {
              sortOrder: nextNum,
              unitNumber: nextNum,
              ...(nextTitle ? { title: nextTitle } : {}),
            },
          })
        }),
      )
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
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
    }
    await prisma.curriculumUnit.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus unit kurikulum.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
