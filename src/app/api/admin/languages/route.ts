import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import {
  canDeleteLanguage,
  canEditLanguage,
  forbiddenResponse,
  getLanguagesPermissionsMap,
} from '@/lib/rbac'
import prisma from '@/lib/prisma'

function normalizeCode(value: unknown): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 12)
}

export async function GET() {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const languages = await prisma.language.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        creator: { select: { id: true, name: true, email: true } },
        _count: {
          select: {
            units: true,
            words: true,
            chars: true,
            sentences: true,
            stages: true,
          },
        },
      },
    })
    const permMap = await getLanguagesPermissionsMap(auth.user, languages)
    const enriched = languages.map((lang) => ({
      ...lang,
      permissions: permMap.get(lang.id),
    }))
    return NextResponse.json({ ok: true, data: enriched })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar bahasa.'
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
    const body = await request.json()
    const code = normalizeCode(body.code)
    const name = String(body.name || '').trim().slice(0, 80)
    const nativeName = String(body.nativeName || body.native_name || '').trim().slice(0, 80)
    const flagEmoji = String(body.flagEmoji || body.flag_emoji || '🌐').trim().slice(0, 16) || '🌐'
    const iconUrl =
      typeof body.iconUrl === 'string' && body.iconUrl.trim() ? body.iconUrl.trim().slice(0, 300) : null
    const ttsLocale = String(body.ttsLocale || body.tts_locale || 'en-US').trim().slice(0, 20) || 'en-US'
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true
    const sortOrder = Math.max(1, Math.round(Number(body.sortOrder ?? body.sort_order) || 1))
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 500)
        : null
    const rawUi =
      body.uiConfig && typeof body.uiConfig === 'object' && !Array.isArray(body.uiConfig)
        ? (body.uiConfig as Record<string, unknown>)
        : {}
    const uiConfig = {
      enableWritingCanvas:
        typeof rawUi.enableWritingCanvas === 'boolean'
          ? rawUi.enableWritingCanvas
          : code === 'ja',
      enableGojuon:
        typeof rawUi.enableGojuon === 'boolean' ? rawUi.enableGojuon : code === 'ja',
      enableKotoBlade:
        typeof rawUi.enableKotoBlade === 'boolean' ? rawUi.enableKotoBlade : true,
      enableQuests:
        typeof rawUi.enableQuests === 'boolean' ? rawUi.enableQuests : true,
      enableStreakFreeze:
        typeof rawUi.enableStreakFreeze === 'boolean' ? rawUi.enableStreakFreeze : true,
      enableEnergySystem:
        typeof rawUi.enableEnergySystem === 'boolean' ? rawUi.enableEnergySystem : false,
      enableSlowAudio:
        typeof rawUi.enableSlowAudio === 'boolean' ? rawUi.enableSlowAudio : true,
      enableWordShare:
        typeof rawUi.enableWordShare === 'boolean' ? rawUi.enableWordShare : true,
    }

    if (!code || !name || !nativeName) {
      return NextResponse.json(
        { ok: false, message: 'Kode bahasa, nama bahasa, dan nama asli wajib diisi.' },
        { status: 400 },
      )
    }

    const existingCode = await prisma.language.findUnique({ where: { code } })
    if (existingCode) {
      return NextResponse.json(
        { ok: false, message: `Kode bahasa "${code}" sudah terdaftar. Gunakan kode lain.` },
        { status: 409 },
      )
    }

    const id = `lang-${code}`
    const created = await prisma.language.create({
      data: {
        id,
        code,
        name,
        nativeName,
        flagEmoji,
        iconUrl,
        ttsLocale,
        isActive,
        sortOrder,
        uiConfig,
        description,
        createdBy: auth.user.id,
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const rawMessage = error instanceof Error ? error.message : 'Gagal menambah bahasa.'
    const isDuplicate = rawMessage.includes('Unique constraint')
    const message = isDuplicate
      ? 'Kode bahasa sudah terdaftar. Gunakan kode yang berbeda.'
      : rawMessage
    return NextResponse.json({ ok: false, message }, { status: isDuplicate ? 409 : 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const body = await request.json()
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID bahasa wajib diisi.' }, { status: 400 })
    }

    const existing = await prisma.language.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
    }

    if (!(await canEditLanguage(auth.user, existing.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah bahasa ini.')
    }

    // Prevent disabling the default Japanese language if it's the only active language
    if (body.isActive === false) {
      const otherActiveCount = await prisma.language.count({
        where: { isActive: true, id: { not: id } },
      })
      if (otherActiveCount === 0) {
        return NextResponse.json(
          { ok: false, message: 'Minimal satu bahasa harus tetap aktif.' },
          { status: 400 },
        )
      }
    }

    const updated = await prisma.language.update({
      where: { id },
      data: {
        ...(typeof body.name === 'string' && body.name.trim()
          ? { name: body.name.trim().slice(0, 80) }
          : {}),
        ...(typeof body.nativeName === 'string' && body.nativeName.trim()
          ? { nativeName: body.nativeName.trim().slice(0, 80) }
          : {}),
        ...(typeof body.flagEmoji === 'string' && body.flagEmoji.trim()
          ? { flagEmoji: body.flagEmoji.trim().slice(0, 16) }
          : {}),
        ...(body.iconUrl !== undefined
          ? {
              iconUrl:
                typeof body.iconUrl === 'string' && body.iconUrl.trim()
                  ? body.iconUrl.trim().slice(0, 300)
                  : null,
            }
          : {}),
        ...(typeof body.ttsLocale === 'string' && body.ttsLocale.trim()
          ? { ttsLocale: body.ttsLocale.trim().slice(0, 20) }
          : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
        ...(body.sortOrder !== undefined
          ? { sortOrder: Math.max(1, Math.round(Number(body.sortOrder) || 1)) }
          : {}),
        ...(body.description !== undefined
          ? {
              description:
                typeof body.description === 'string' && body.description.trim()
                  ? body.description.trim().slice(0, 500)
                  : null,
            }
          : {}),
        ...(body.uiConfig && typeof body.uiConfig === 'object' && !Array.isArray(body.uiConfig)
          ? {
              uiConfig: {
                enableWritingCanvas: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableWritingCanvas ??
                    existing.code === 'ja',
                ),
                enableGojuon: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableGojuon ??
                    existing.code === 'ja',
                ),
                enableKotoBlade: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableKotoBlade ?? true,
                ),
                enableQuests: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableQuests ?? true,
                ),
                enableStreakFreeze: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableStreakFreeze ?? true,
                ),
                enableEnergySystem: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableEnergySystem ?? false,
                ),
                enableSlowAudio: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableSlowAudio ?? true,
                ),
                enableWordShare: Boolean(
                  (body.uiConfig as Record<string, unknown>).enableWordShare ?? true,
                ),
              },
            }
          : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui bahasa.'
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
      return NextResponse.json({ ok: false, message: 'ID bahasa wajib diisi.' }, { status: 400 })
    }

    const target = await prisma.language.findUnique({ where: { id } })
    if (!target) {
      return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canDeleteLanguage(auth.user, target.id))) {
      return forbiddenResponse('Hanya pemilik bahasa atau Super Admin yang dapat menghapus bahasa ini.')
    }
    if (target.code === 'ja') {
      return NextResponse.json(
        { ok: false, message: 'Bahasa Jepang (default) tidak dapat dihapus.' },
        { status: 400 },
      )
    }

    await prisma.language.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus bahasa.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
