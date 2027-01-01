import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import {
  AiFriendlyError,
  generateWordKanjiBatchAuto,
  type WordKanjiBatchInput,
} from '@/lib/geminiWordHints'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse } from '@/lib/rbac'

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

    if (language.code.toLowerCase() !== 'ja') {
      return NextResponse.json(
        { ok: false, message: 'Pengisian Kanji & Furigana hanya tersedia untuk Bahasa Jepang.' },
        { status: 400 },
      )
    }

    const rawItems = Array.isArray(body.items) ? body.items : []
    const items: WordKanjiBatchInput[] = []
    for (const raw of rawItems) {
      if (items.length >= 25) break
      if (!raw || typeof raw !== 'object') continue
      const rec = raw as Record<string, unknown>
      const id = String(rec.id || '').trim()
      const word = String(rec.word || '').trim().slice(0, 120)
      if (!id || !word) continue
      items.push({
        id,
        word,
        romaji: typeof rec.romaji === 'string' ? rec.romaji.trim().slice(0, 120) : null,
        meaningId: typeof rec.meaningId === 'string' ? rec.meaningId.trim().slice(0, 200) : null,
      })
    }

    if (items.length === 0) {
      return NextResponse.json(
        { ok: false, message: 'Pilih minimal 1 kosakata terlebih dahulu.' },
        { status: 400 },
      )
    }

    const selectedChoiceId =
      typeof body.model === 'string' ? body.model.trim() : 'auto'

    const result = await generateWordKanjiBatchAuto({
      items,
      selectedChoiceId,
      referer: request.headers.get('origin') || undefined,
    })

    return NextResponse.json({
      ok: true,
      data: result.items,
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
          'Layanan bantuan otomatis sedang tidak tersedia saat ini. Silakan coba lagi sebentar lagi.',
      },
      { status: 500 },
    )
  }
}
