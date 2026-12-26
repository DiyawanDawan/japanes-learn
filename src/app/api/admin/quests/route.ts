import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { CHEST_TIERS, QUEST_METRICS, QUEST_PERIODS } from '@/lib/quests'
import prisma from '@/lib/prisma'

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const langParam = searchParams.get('lang')?.trim()
    const periodParam = searchParams.get('period')?.trim()

    const whereClause: Record<string, unknown> = {}
    if (langParam === 'global') {
      whereClause.languageId = null
    } else if (langParam && langParam !== 'all') {
      const lang = await prisma.language.findFirst({
        where: { OR: [{ id: langParam }, { code: langParam.toLowerCase() }] },
        select: { id: true },
      })
      if (lang) {
        whereClause.OR = [{ languageId: lang.id }, { languageId: null }]
      }
    }
    if (periodParam && (QUEST_PERIODS as readonly string[]).includes(periodParam)) {
      whereClause.period = periodParam
    }

    const data = await prisma.questTemplate.findMany({
      where: whereClause,
      include: {
        language: { select: { id: true, code: true, name: true, flagEmoji: true } },
        _count: { select: { progressRows: true } },
      },
      orderBy: [{ period: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    })

    return NextResponse.json({ ok: true, data })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar misi.'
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
    const title = String(body.title || '').trim().slice(0, 120)
    if (!title) {
      return NextResponse.json({ ok: false, message: 'Judul misi wajib diisi.' }, { status: 400 })
    }

    const period = (QUEST_PERIODS as readonly string[]).includes(String(body.period))
      ? String(body.period)
      : 'daily'
    const metricType = (QUEST_METRICS as readonly string[]).includes(String(body.metricType))
      ? String(body.metricType)
      : 'sessions'
    const chestTier = (CHEST_TIERS as readonly string[]).includes(String(body.chestTier))
      ? String(body.chestTier)
      : 'common'

    let languageId: string | null = null
    if (typeof body.languageId === 'string' && body.languageId.trim() && body.languageId !== 'global') {
      const found = await prisma.language.findFirst({
        where: { OR: [{ id: body.languageId.trim() }, { code: body.languageId.trim().toLowerCase() }] },
        select: { id: true },
      })
      languageId = found?.id ?? null
    }

    const rawCode = String(body.code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')
    const code = rawCode || `${period}_${metricType}_${Date.now().toString(36)}`

    const created = await prisma.questTemplate.create({
      data: {
        languageId,
        code,
        period,
        metricType,
        title,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 240) || null : null,
        targetValue: clampInt(body.targetValue, 1, 500, 1),
        rewardXp: clampInt(body.rewardXp, 0, 5000, 20),
        rewardFreeze: clampInt(body.rewardFreeze, 0, 5, 0),
        chestTier,
        iconKey: typeof body.iconKey === 'string' && body.iconKey.trim() ? body.iconKey.trim().slice(0, 32) : 'target',
        isActive: body.isActive !== false,
        sortOrder: clampInt(body.sortOrder, 1, 999, 1),
      },
      include: {
        language: { select: { id: true, code: true, name: true, flagEmoji: true } },
      },
    })

    return NextResponse.json({ ok: true, data: created })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membuat misi baru.'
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
      return NextResponse.json({ ok: false, message: 'ID misi wajib diisi.' }, { status: 400 })
    }

    const data: Record<string, unknown> = {}
    if (body.title !== undefined) {
      const t = String(body.title).trim().slice(0, 120)
      if (!t) return NextResponse.json({ ok: false, message: 'Judul misi tidak boleh kosong.' }, { status: 400 })
      data.title = t
    }
    if (body.subtitle !== undefined) {
      data.subtitle = typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 240) || null : null
    }
    if (body.period !== undefined && (QUEST_PERIODS as readonly string[]).includes(String(body.period))) {
      data.period = String(body.period)
    }
    if (body.metricType !== undefined && (QUEST_METRICS as readonly string[]).includes(String(body.metricType))) {
      data.metricType = String(body.metricType)
    }
    if (body.chestTier !== undefined && (CHEST_TIERS as readonly string[]).includes(String(body.chestTier))) {
      data.chestTier = String(body.chestTier)
    }
    if (body.languageId !== undefined) {
      if (!body.languageId || body.languageId === 'global') {
        data.languageId = null
      } else {
        const found = await prisma.language.findFirst({
          where: { OR: [{ id: String(body.languageId).trim() }, { code: String(body.languageId).trim().toLowerCase() }] },
          select: { id: true },
        })
        data.languageId = found?.id ?? null
      }
    }
    if (body.targetValue !== undefined) data.targetValue = clampInt(body.targetValue, 1, 500, 1)
    if (body.rewardXp !== undefined) data.rewardXp = clampInt(body.rewardXp, 0, 5000, 20)
    if (body.rewardFreeze !== undefined) data.rewardFreeze = clampInt(body.rewardFreeze, 0, 5, 0)
    if (body.iconKey !== undefined && typeof body.iconKey === 'string') {
      data.iconKey = body.iconKey.trim().slice(0, 32) || 'target'
    }
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive)
    if (body.sortOrder !== undefined) data.sortOrder = clampInt(body.sortOrder, 1, 999, 1)

    const updated = await prisma.questTemplate.update({
      where: { id },
      data,
      include: {
        language: { select: { id: true, code: true, name: true, flagEmoji: true } },
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui misi.'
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
    const id = searchParams.get('id')?.trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID misi wajib diisi.' }, { status: 400 })
    }
    await prisma.questTemplate.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus misi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
