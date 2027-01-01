import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import {
  generateWordHintsWithOpenRouter,
  getOpenRouterApiKey,
  OPENROUTER_FREE_MODELS,
} from '@/lib/openRouterWordHints'
import { canEditLanguage, forbiddenResponse } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET() {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  return NextResponse.json({
    ok: true,
    configured: Boolean(getOpenRouterApiKey()),
    models: OPENROUTER_FREE_MODELS,
  })
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, message: 'Permintaan tidak diizinkan.' },
      { status: 403 },
    )
  }

  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), {
      allowInactive: true,
    })

    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse(
        'Anda belum memiliki izin untuk menggunakan AI pemecah hint pada bahasa ini.',
      )
    }

    const sourceText = String(body.sourceText || '').trim().slice(0, 320)
    const kanjiSourceText =
      typeof body.kanjiSourceText === 'string'
        ? body.kanjiSourceText.trim().slice(0, 320)
        : undefined
    const meaningContext =
      typeof body.meaningContext === 'string'
        ? body.meaningContext.trim().slice(0, 400)
        : undefined
    const requestedModel =
      typeof body.model === 'string' ? body.model.trim() : undefined

    if (!sourceText) {
      return NextResponse.json(
        { ok: false, message: 'Kalimat atau ungkapan utama wajib diisi terlebih dahulu.' },
        { status: 400 },
      )
    }

    if (!getOpenRouterApiKey()) {
      return NextResponse.json(
        {
          ok: false,
          message:
            process.env.NODE_ENV === 'production'
              ? 'API key OpenRouter (OPENROUTER_API_KEY) belum aktif di environment server/Vercel. Pastikan nilainya terisi untuk Production, lalu lakukan Redeploy.'
              : 'API key OpenRouter belum tersedia di environment server. Pastikan OPENROUTER_API_KEY sudah diisi di .env.local lalu restart server.',
        },
        { status: 503 },
      )
    }

    // Fetch existing DB vocabulary for this language and rank entries relevant to sourceText
    const allWords = await prisma.hiraganaWord.findMany({
      where: { languageId: language.id },
      select: {
        word: true,
        kanji: true,
        furigana: true,
        romaji: true,
        meaningId: true,
        wordType: true,
        category: true,
      },
      orderBy: [{ level: 'asc' }, { order: 'asc' }],
      take: 2500,
    })

    const lowerSource = sourceText.toLowerCase()
    const lowerKanji = (kanjiSourceText || '').toLowerCase()
    const lowerMeaning = (meaningContext || '').toLowerCase()

    const matchedWords = allWords.filter((w) => {
      const ww = w.word.trim().toLowerCase()
      const wk = w.kanji?.trim().toLowerCase() || ''
      const wm = w.meaningId.trim().toLowerCase()
      if (ww && (lowerSource.includes(ww) || (lowerKanji && lowerKanji.includes(ww)))) {
        return true
      }
      if (wk && (lowerSource.includes(wk) || (lowerKanji && lowerKanji.includes(wk)))) {
        return true
      }
      if (lowerMeaning && wm && lowerMeaning.includes(wm)) {
        return true
      }
      return false
    })

    const result = await generateWordHintsWithOpenRouter({
      sourceText,
      kanjiSourceText,
      meaningContext,
      languageCode: language.code,
      languageName: language.name,
      dbWords: matchedWords,
      requestedModel,
      referer: request.headers.get('origin') || undefined,
    })

    return NextResponse.json({
      ok: true,
      modelUsed: result.modelUsed,
      data: result.hints,
      stats: {
        total: result.hints.length,
        dbMatched: result.dbMatched,
        aiGenerated: result.aiGenerated,
        dbCandidatesSent: matchedWords.length,
      },
    })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Gagal memecah hint dengan OpenRouter AI.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
