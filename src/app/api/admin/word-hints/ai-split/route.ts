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

    const grammarTokens = new Set([
      'は',
      'を',
      'が',
      'に',
      'で',
      'へ',
      'と',
      'も',
      'の',
      'から',
      'まで',
      'や',
      'ね',
      'よ',
      'か',
      'けど',
      'けれど',
      'けれども',
      'しかし',
      'でも',
      'そして',
      'それから',
      'それで',
      'ので',
      'だから',
    ])
    const isGenericParticleNote = (note: string | null | undefined) =>
      !note || /^(?:partikel|penanda|penyambung|penghubung|akhir kalimat)\b/i.test(note.trim())
    const shorten = (value: string, maxLength = 24) =>
      value.length > maxLength ? `${value.slice(0, maxLength - 1).trimEnd()}…` : value
    const asksAboutPredicate = result.hints.some(
      (hint) =>
        hint.token.trim() === 'か' &&
        /apakah|pertanyaan|tanya/i.test(`${hint.meaning} ${hint.note ?? ''}`),
    )
    const hints = result.hints.map((hint, index) => {
      const token = hint.token.trim()
      const needsParticleNote = hint.note
        ? isGenericParticleNote(hint.note)
        : grammarTokens.has(token)
      if (
        language.code.toLowerCase() !== 'ja' ||
        !needsParticleNote
      ) {
        return hint
      }

      const previousHint = result.hints[index - 1]
      const nextHint = result.hints[index + 1]
      const previous = previousHint?.meaning.trim().replace(/[。.!?]+$/u, '')
      const next = nextHint?.meaning.trim().replace(/[。.!?]+$/u, '')
      const meaning = hint.meaning.toLowerCase()
      const isContrastConnector =
        ['けど', 'けれど', 'けれども', 'しかし', 'でも'].includes(token) ||
        (token === 'が' && /たが|tetapi|namun|walau/.test(meaning))
      let note: string | undefined

      if (grammarTokens.has(token) && isContrastConnector) {
        note = 'Penyambung kontras (tetapi/namun)'
      } else if (grammarTokens.has(token) && (token === 'そして' || token === 'それから')) {
        note = 'Penyambung urutan/lanjutan'
      } else if (grammarTokens.has(token) && token === 'それで') {
        note = 'Penyambung akibat'
      } else if (
        grammarTokens.has(token) &&
        (token === 'ので' || token === 'だから' || (token === 'から' && /karena/.test(meaning)))
      ) {
        note = 'Penyambung alasan (karena)'
      } else if (token === 'は' && previous) {
        note =
          asksAboutPredicate && next
            ? `Partikel topik: ${shorten(previous, 8)}; ditanya soal ${shorten(next, 8)} (dibaca wa)`
            : `Partikel topik: ${shorten(previous)} (dibaca wa)`
      } else if (token === 'を' && previous) {
        note = `Partikel objek: ${shorten(previous)} (dibaca o)`
      } else if (token === 'が' && previous) {
        note = `Subjek: ${shorten(previous)}`
      } else if (token === 'に' && previous) {
        note = /waktu|jam|tanggal/.test(meaning)
          ? `Waktu: ${shorten(previous)}`
          : /ke|tujuan|arah/.test(meaning)
            ? `Tujuan: ${shorten(previous)}`
            : `Tempat/penerima: ${shorten(previous)}`
      } else if (token === 'で' && previous) {
        note = /alat|dengan/.test(meaning)
          ? `Alat/cara: ${shorten(previous)}`
          : `Tempat aksi: ${shorten(previous)}`
      } else if (token === 'へ' && previous) {
        note = `Tujuan: ${shorten(previous)} (dibaca e)`
      } else if (token === 'の' && previous && next) {
        note = `Hubungan: ${shorten(previous)} dan ${shorten(next)}`
      } else if (token === 'も' && previous) {
        note = `Juga: ${shorten(previous)}`
      } else if (token === 'と' && previous) {
        note = /bersama/.test(meaning)
          ? `Bersama: ${shorten(previous)}`
          : `Penghubung: ${shorten(previous)}${next ? ` dan ${shorten(next)}` : ''}`
      } else if (token === 'や' && previous) {
        note = `Daftar: ${shorten(previous)} dan lainnya`
      } else if (token === 'から' && previous) {
        note = `Asal: ${shorten(previous)}`
      } else if (token === 'まで' && previous) {
        note = `Batas: ${shorten(previous)}`
      } else if (token === 'か') {
        note = /atau/.test(meaning) && previous && next
          ? `Pilihan: ${shorten(previous)} atau ${shorten(next)}`
          : 'Penanda pertanyaan akhir kalimat'
      } else if (token === 'ね') {
        note = 'Akhir kalimat: minta persetujuan'
      } else if (token === 'よ') {
        note = 'Akhir kalimat: memberi penegasan'
      }

      const finalNote = note || `Fungsi: ${shorten(hint.meaning.trim())}`
      return finalNote
        ? {
            ...hint,
            note: finalNote.length > 60 ? `${finalNote.slice(0, 59).trimEnd()}…` : finalNote,
          }
        : hint
    })

    return NextResponse.json({
      ok: true,
      data: hints,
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
