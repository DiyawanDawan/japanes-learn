import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { isJapaneseScript, normalizeScript } from '@/lib/japaneseScript'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const group = searchParams.get('group')?.trim() || ''
    const groupsParam = searchParams.get('groups')?.trim() || ''
    const groupsList = groupsParam
      ? groupsParam
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean)
      : []
    const script = searchParams.get('script')?.trim().toLowerCase() || ''
    const scriptsParam = searchParams.get('scripts')?.trim().toLowerCase() || ''
    const scriptsList = scriptsParam
      ? scriptsParam
          .split(',')
          .map((s) => s.trim())
          .filter(isJapaneseScript)
      : []
    const kind = searchParams.get('kind')?.trim() || '' // all | basic | dakuten
    const levelParam = searchParams.get('level')?.trim() || ''
    const levelsParam = searchParams.get('levels')?.trim() || ''
    const maxLevelParam = searchParams.get('maxLevel')?.trim() || ''
    const levelNum = levelParam ? Number(levelParam) : 0
    const levelsList = levelsParam
      ? levelsParam
          .split(',')
          .map((n) => Math.round(Number(n)))
          .filter((n) => Number.isFinite(n) && n >= 1)
      : []
    const maxLevelNum = maxLevelParam ? Number(maxLevelParam) : 0
    const fetchAll = searchParams.get('all') === '1' || searchParams.get('all') === 'true'
    const limit = fetchAll
      ? 2500
      : Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = fetchAll ? 1 : Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const levelFilter =
      levelsList.length > 0
        ? {
            level: {
              in: maxLevelNum >= 1 ? levelsList.filter((lv) => lv <= maxLevelNum) : levelsList,
            },
          }
        : levelNum >= 1
          ? { level: levelNum }
          : maxLevelNum >= 1
            ? { level: { lte: maxLevelNum } }
            : {}

    const where = {
      languageId: language.id,
      ...(groupsList.length > 0 ? { group: { in: groupsList } } : group ? { group } : {}),
      ...(scriptsList.length > 0
        ? { script: { in: scriptsList } }
        : isJapaneseScript(script)
          ? { script }
          : {}),
      ...levelFilter,
      ...(kind === 'basic'
        ? { isDakuten: false }
        : kind === 'dakuten'
          ? { isDakuten: true }
          : {}),
      ...(q
        ? {
            OR: [
              { char: { contains: q, mode: 'insensitive' as const } },
              { romaji: { contains: q, mode: 'insensitive' as const } },
              { group: { contains: q, mode: 'insensitive' as const } },
              { mnemonic: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const metaWhere = {
      languageId: language.id,
      ...(maxLevelNum >= 1 ? { level: { lte: maxLevelNum } } : {}),
      ...(scriptsList.length > 0
        ? { script: { in: scriptsList } }
        : isJapaneseScript(script)
          ? { script }
          : {}),
    }

    const [total, data, groupRows, scriptRows, levelRows, permissions] = await Promise.all([
      prisma.hiraganaChar.count({ where }),
      prisma.hiraganaChar.findMany({
        where,
        orderBy: { order: 'asc' },
        skip,
        take: limit,
      }),
      prisma.hiraganaChar.findMany({
        where: metaWhere,
        distinct: ['group'],
        select: { group: true },
        orderBy: { order: 'asc' },
      }),
      prisma.hiraganaChar.findMany({
        where: { languageId: language.id },
        distinct: ['script'],
        select: { script: true },
      }),
      prisma.hiraganaChar.findMany({
        where: { languageId: language.id },
        distinct: ['level'],
        select: { level: true },
        orderBy: { level: 'asc' },
      }),
      getLanguagePermissions(auth.user!, language.id),
    ])
    return NextResponse.json({
      ok: true,
      language,
      permissions,
      groups: groupRows.map((g) => g.group),
      scripts: scriptRows.map((s) => s.script).filter(Boolean),
      levels: levelRows.map((l) => l.level),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat karakter Hiragana.'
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
      return forbiddenResponse('Anda belum memiliki izin untuk menambah huruf pada bahasa ini.')
    }
    const char = String(body.char || '').trim()
    const romaji = String(body.romaji || '').trim().toLowerCase()
    const phonetic =
      typeof body.phonetic === 'string' && body.phonetic.trim() ? body.phonetic.trim() : null
    const group = String(body.group || '').trim()
    const script =
      language.code === 'ja' ? normalizeScript(body.script, char) : String(body.script || 'latin').trim()
    const isDakuten = Boolean(body.isDakuten)
    const mnemonic =
      typeof body.mnemonic === 'string' && body.mnemonic.trim() ? body.mnemonic.trim() : null
    const level = Math.max(1, Math.min(6, Math.round(Number(body.level) || 1)))
    const order = Math.max(1, Math.round(Number(body.order) || 1))

    if (!char || !romaji || !group) {
      return NextResponse.json(
        { ok: false, message: 'Karakter, pelafalan/romaji, dan grup wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.hiraganaChar.create({
      data: { languageId: language.id, char, romaji, phonetic, group, script, isDakuten, mnemonic, level, order },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambahkan karakter.'
    const status = message.includes('Unique constraint') ? 409 : 500
    return NextResponse.json({ ok: false, message }, { status })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID karakter wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.hiraganaChar.findUnique({
      where: { id },
      select: { languageId: true, language: { select: { code: true } } },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Karakter tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, current.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah huruf pada bahasa ini.')
    }
    const isJa = current.language.code === 'ja'

    const updated = await prisma.hiraganaChar.update({
      where: { id },
      data: {
        ...(typeof body.char === 'string' && body.char.trim() ? { char: body.char.trim() } : {}),
        ...(typeof body.romaji === 'string' && body.romaji.trim()
          ? { romaji: body.romaji.trim().toLowerCase() }
          : {}),
        ...(body.phonetic !== undefined
          ? {
              phonetic:
                typeof body.phonetic === 'string' && body.phonetic.trim()
                  ? body.phonetic.trim()
                  : null,
            }
          : {}),
        ...(typeof body.group === 'string' && body.group.trim()
          ? { group: body.group.trim() }
          : {}),
        ...(body.script !== undefined
          ? {
              script: isJa
                ? normalizeScript(body.script, typeof body.char === 'string' ? body.char : undefined)
                : String(body.script || 'latin').trim(),
            }
          : {}),
        ...(typeof body.isDakuten === 'boolean' ? { isDakuten: body.isDakuten } : {}),
        ...(body.mnemonic !== undefined
          ? {
              mnemonic:
                typeof body.mnemonic === 'string' && body.mnemonic.trim()
                  ? body.mnemonic.trim()
                  : null,
            }
          : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui karakter.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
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
      return NextResponse.json({ ok: false, message: 'ID karakter wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.hiraganaChar.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Karakter tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, current.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus huruf pada bahasa ini.')
    }
    await prisma.hiraganaChar.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus karakter.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
