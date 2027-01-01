import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { isJapaneseScript, normalizeScript } from '@/lib/japaneseScript'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

function parseChars(value: unknown, fallbackWord: string): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean)
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
  }
  return Array.from(fallbackWord)
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const category = searchParams.get('category')?.trim() || ''
    const categoriesParam = searchParams.get('categories')?.trim() || ''
    const categoriesList = categoriesParam
      ? categoriesParam
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      : []
    const script = searchParams.get('script')?.trim().toLowerCase() || ''
    const kanjiFilter = searchParams.get('kanji')?.trim().toLowerCase() || ''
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
      ? 3000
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
      ...(categoriesList.length > 0
        ? { category: { in: categoriesList } }
        : category
          ? { category }
          : {}),
      ...(isJapaneseScript(script) ? { script } : {}),
      ...(kanjiFilter === 'filled'
        ? { kanji: { not: null } }
        : kanjiFilter === 'empty'
          ? { kanji: null }
          : {}),
      ...levelFilter,
      ...(q
        ? {
            OR: [
              { word: { contains: q, mode: 'insensitive' as const } },
              { kanji: { contains: q, mode: 'insensitive' as const } },
              { furigana: { contains: q, mode: 'insensitive' as const } },
              { romaji: { contains: q, mode: 'insensitive' as const } },
              { phonetic: { contains: q, mode: 'insensitive' as const } },
              { meaningId: { contains: q, mode: 'insensitive' as const } },
              { category: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [total, data, categoryRows, levelRows, permissions] = await Promise.all([
      prisma.hiraganaWord.count({ where }),
      prisma.hiraganaWord.findMany({
        where,
        orderBy: { order: 'asc' },
        skip,
        take: limit,
      }),
      prisma.hiraganaWord.findMany({
        where: {
          languageId: language.id,
          ...(maxLevelNum >= 1 ? { level: { lte: maxLevelNum } } : {}),
        },
        distinct: ['category'],
        select: { category: true },
        orderBy: { category: 'asc' },
      }),
      prisma.hiraganaWord.findMany({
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
      categories: categoryRows.map((c) => c.category).filter(Boolean),
      levels: levelRows.map((l) => l.level),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat kosakata.'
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
      return forbiddenResponse('Anda belum memiliki izin untuk menambah kosakata pada bahasa ini.')
    }
    const word = String(body.word || '').trim()
    const kanji =
      language.code === 'ja' && typeof body.kanji === 'string' && body.kanji.trim()
        ? body.kanji.trim().slice(0, 120)
        : null
    const furigana =
      language.code === 'ja' && typeof body.furigana === 'string' && body.furigana.trim()
        ? body.furigana.trim().slice(0, 200)
        : null
    const romaji = String(body.romaji || '').trim().toLowerCase()
    const phonetic =
      typeof body.phonetic === 'string' && body.phonetic.trim() ? body.phonetic.trim() : null
    const wordType =
      typeof body.wordType === 'string' && body.wordType.trim() ? body.wordType.trim() : null
    const meaningId = String(body.meaningId || '').trim()
    const category = String(body.category || 'Umum').trim()
    const script =
      language.code === 'ja' ? normalizeScript(body.script, word) : String(body.script || 'latin').trim()
    const level = Math.max(1, Math.min(6, Math.round(Number(body.level) || 1)))
    const order = Math.max(1, Math.round(Number(body.order) || 1))
    const chars = parseChars(body.chars, word)

    if (!word || !meaningId) {
      return NextResponse.json(
        { ok: false, message: 'Kata dan arti wajib diisi.' },
        { status: 400 },
      )
    }

    const created = await prisma.hiraganaWord.create({
      data: {
        languageId: language.id,
        word,
        kanji,
        furigana,
        chars,
        romaji: romaji || word.toLowerCase(),
        phonetic,
        wordType,
        meaningId,
        category,
        script,
        level,
        order,
      },
    })
    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambahkan kosakata.'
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
      return NextResponse.json({ ok: false, message: 'ID kosakata wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.hiraganaWord.findUnique({
      where: { id },
      select: { languageId: true, language: { select: { code: true } } },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Kosakata tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, current.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah kosakata pada bahasa ini.')
    }
    const isJa = current.language.code === 'ja'

    const nextWord = typeof body.word === 'string' && body.word.trim() ? body.word.trim() : undefined
    const updated = await prisma.hiraganaWord.update({
      where: { id },
      data: {
        ...(nextWord !== undefined ? { word: nextWord } : {}),
        ...(body.kanji !== undefined
          ? {
              kanji:
                isJa && typeof body.kanji === 'string' && body.kanji.trim()
                  ? body.kanji.trim().slice(0, 120)
                  : null,
            }
          : {}),
        ...(body.furigana !== undefined
          ? {
              furigana:
                isJa && typeof body.furigana === 'string' && body.furigana.trim()
                  ? body.furigana.trim().slice(0, 200)
                  : null,
            }
          : {}),
        ...(body.chars !== undefined ? { chars: parseChars(body.chars, nextWord ?? '') } : {}),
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
        ...(body.wordType !== undefined
          ? {
              wordType:
                typeof body.wordType === 'string' && body.wordType.trim()
                  ? body.wordType.trim()
                  : null,
            }
          : {}),
        ...(typeof body.meaningId === 'string' && body.meaningId.trim()
          ? { meaningId: body.meaningId.trim() }
          : {}),
        ...(typeof body.category === 'string' && body.category.trim()
          ? { category: body.category.trim() }
          : {}),
        ...(body.script !== undefined
          ? {
              script: isJa
                ? normalizeScript(body.script, nextWord)
                : String(body.script || 'latin').trim(),
            }
          : {}),
        ...(body.level !== undefined
          ? { level: Math.max(1, Math.min(6, Math.round(Number(body.level) || 1))) }
          : {}),
        ...(body.order !== undefined ? { order: Math.max(1, Math.round(Number(body.order) || 1)) } : {}),
      },
    })
    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui kosakata.'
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
      return NextResponse.json({ ok: false, message: 'ID kosakata wajib diisi.' }, { status: 400 })
    }
    const current = await prisma.hiraganaWord.findUnique({
      where: { id },
      select: { languageId: true },
    })
    if (!current) {
      return NextResponse.json({ ok: false, message: 'Kosakata tidak ditemukan.' }, { status: 404 })
    }
    if (!(await canEditLanguage(auth.user, current.languageId))) {
      return forbiddenResponse('Anda belum memiliki izin untuk menghapus kosakata pada bahasa ini.')
    }
    await prisma.hiraganaWord.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus kosakata.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
