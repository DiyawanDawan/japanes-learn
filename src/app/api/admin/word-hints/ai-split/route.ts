import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import {
  AI_MODEL_CHOICES,
  AiFriendlyError,
  generateWordHintsAuto,
  getGoogleApiKey,
} from '@/lib/geminiWordHints'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { getOpenRouterApiKey } from '@/lib/openRouterWordHints'
import { canEditLanguage, forbiddenResponse } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET() {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  const hasGoogle = Boolean(getGoogleApiKey())
  const hasOpenRouter = Boolean(getOpenRouterApiKey())

  const availableChoices = AI_MODEL_CHOICES.filter((c) => {
    if (c.provider === 'auto') return hasGoogle || hasOpenRouter
    if (c.provider === 'google') return hasGoogle
    return hasOpenRouter
  }).map(({ id, label }) => ({ id, label }))

  return NextResponse.json({
    ok: true,
    configured: hasGoogle || hasOpenRouter,
    choices: availableChoices,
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
        'Anda belum memiliki izin untuk menggunakan bantuan otomatis pada bahasa ini.',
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
    const selectedChoiceId =
      typeof body.model === 'string' ? body.model.trim() : 'auto'

    if (!sourceText) {
      return NextResponse.json(
        { ok: false, message: 'Isi kalimat atau ungkapan utama terlebih dahulu.' },
        { status: 400 },
      )
    }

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

    const result = await generateWordHintsAuto({
      sourceText,
      kanjiSourceText,
      meaningContext,
      languageCode: language.code,
      languageName: language.name,
      dbWords: matchedWords,
      selectedChoiceId,
      referer: request.headers.get('origin') || undefined,
    })

    return NextResponse.json({
      ok: true,
      data: result.hints,
      spacedSentence: result.spacedSentence,
      kanjiSentence: result.kanjiSentence,
      furigana: result.furigana,
      usedFallback: result.usedFallback,
    })
  } catch (error: unknown) {
    if (error instanceof AiFriendlyError) {
      return NextResponse.json(
        {
          ok: false,
          busy: error.rateLimited,
          message: error.message,
        },
        { status: error.statusCode },
      )
    }
    return NextResponse.json(
      {
        ok: false,
        message:
          'Layanan bantuan otomatis sedang tidak tersedia saat ini. Silakan coba lagi sebentar lagi atau gunakan "Isi dari Kamus Kosakata".',
      },
      { status: 500 },
    )
  }
}
