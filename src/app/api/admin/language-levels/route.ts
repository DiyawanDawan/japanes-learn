import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { ensureDefaultExamForLevel, LEVEL_PRESETS } from '@/lib/curriculum'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const [levels, permissions] = await Promise.all([
      prisma.languageLevel.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        include: {
          exam: true,
          units: {
            orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
            include: {
              _count: { select: { items: true, stages: true } },
            },
          },
          _count: { select: { units: true, unitItems: true, stages: true } },
        },
      }),
      getLanguagePermissions(auth.user, language.id),
    ])

    return NextResponse.json({
      ok: true,
      language,
      permissions,
      data: levels,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar jenjang.'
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
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menambahkan level pada bahasa ini.')
    }

    // Support quick preset creation: { preset: 'jlpt' | 'cefr' }
    if (body.preset === 'jlpt' || body.preset === 'cefr') {
      const presetList = LEVEL_PRESETS[body.preset]
      const createdLevels = []
      for (const def of presetList) {
        const slug = def.code.toLowerCase().replace(/[^a-z0-9]/g, '')
        const id = `level-${language.code}-${slug}`
        const row = await prisma.languageLevel.upsert({
          where: { languageId_code: { languageId: language.id, code: def.code } },
          update: {},
          create: {
            id,
            languageId: language.id,
            code: def.code,
            name: def.name,
            description: def.description,
            standardLabel: def.standardLabel,
            accentColor: def.accentColor,
            sequentialLock: def.sequentialLock,
            requireExam: def.requireExam,
            sortOrder: def.sortOrder,
            isActive: true,
            createdBy: auth.user.id,
          },
        })
        await ensureDefaultExamForLevel({
          levelId: row.id,
          languageId: language.id,
          languageCode: language.code,
          levelCode: row.code,
          levelName: row.name,
        })
        createdLevels.push(row)
      }
      return NextResponse.json({ ok: true, data: createdLevels }, { status: 201 })
    }

    const code = String(body.code || '').trim().toUpperCase().slice(0, 16)
    const name = String(body.name || '').trim().slice(0, 120)
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 400)
        : null
    const standardLabel =
      typeof body.standardLabel === 'string' && body.standardLabel.trim()
        ? body.standardLabel.trim().slice(0, 32)
        : null
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || ''))
      ? String(body.accentColor)
      : '#9e2431'
    const sequentialLock =
      typeof body.sequentialLock === 'boolean' ? body.sequentialLock : true
    const requireExam = typeof body.requireExam === 'boolean' ? body.requireExam : true
    const sortOrder = Math.max(1, Math.round(Number(body.sortOrder) || 1))
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true

    if (!code || !name) {
      return NextResponse.json(
        { ok: false, message: 'Kode jenjang dan nama jenjang wajib diisi.' },
        { status: 400 },
      )
    }

    const slug = code.toLowerCase().replace(/[^a-z0-9-_]/g, '-')
    const id = `level-${language.code}-${slug}-${Date.now().toString(36)}`

    const created = await prisma.languageLevel.create({
      data: {
        id,
        languageId: language.id,
        code,
        name,
        description,
        standardLabel,
        accentColor,
        sequentialLock,
        requireExam,
        sortOrder,
        isActive,
        createdBy: auth.user.id,
      },
    })

    await ensureDefaultExamForLevel({
      levelId: created.id,
      languageId: language.id,
      languageCode: language.code,
      levelCode: created.code,
      levelName: created.name,
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambah jenjang.'
    const status = message.includes('Unique constraint') ? 409 : 500
    return NextResponse.json({ ok: false, message }, { status })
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
      return NextResponse.json({ ok: false, message: 'ID jenjang wajib diisi.' }, { status: 400 })
    }

    const existingLevel = await prisma.languageLevel.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!existingLevel) {
      return NextResponse.json({ ok: false, message: 'Jenjang tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existingLevel.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah level ini.')
    }

    const updated = await prisma.languageLevel.update({
      where: { id },
      data: {
        ...(typeof body.code === 'string' && body.code.trim()
          ? { code: body.code.trim().toUpperCase().slice(0, 16) }
          : {}),
        ...(typeof body.name === 'string' && body.name.trim()
          ? { name: body.name.trim().slice(0, 120) }
          : {}),
        ...(body.description !== undefined
          ? {
              description:
                typeof body.description === 'string' && body.description.trim()
                  ? body.description.trim().slice(0, 400)
                  : null,
            }
          : {}),
        ...(body.standardLabel !== undefined
          ? {
              standardLabel:
                typeof body.standardLabel === 'string' && body.standardLabel.trim()
                  ? body.standardLabel.trim().slice(0, 32)
                  : null,
            }
          : {}),
        ...(typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentColor)
          ? { accentColor: body.accentColor }
          : {}),
        ...(typeof body.sequentialLock === 'boolean' ? { sequentialLock: body.sequentialLock } : {}),
        ...(typeof body.requireExam === 'boolean' ? { requireExam: body.requireExam } : {}),
        ...(body.sortOrder !== undefined
          ? { sortOrder: Math.max(1, Math.round(Number(body.sortOrder) || 1)) }
          : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui jenjang.'
    const status = message.includes('Unique constraint') ? 409 : 500
    return NextResponse.json({ ok: false, message }, { status })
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
      return NextResponse.json({ ok: false, message: 'ID jenjang wajib diisi.' }, { status: 400 })
    }
    const existingLevel = await prisma.languageLevel.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!existingLevel) {
      return NextResponse.json({ ok: false, message: 'Jenjang tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, existingLevel.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus level ini.')
    }
    await prisma.languageLevel.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus jenjang.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
