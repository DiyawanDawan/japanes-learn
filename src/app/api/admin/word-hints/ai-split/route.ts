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
    const isGenericParticleNote = (note: string | null | undefined) => {
      const value = note?.trim()
      if (!value) return true
      if (/^(?:penyambung|penghubung|akhir kalimat)\b/i.test(value)) {
        return !/:\s*\S/.test(value)
      }
      return /^(?:partikel|penanda)\b/i.test(value) && !/:\s*\S/.test(value)
    }
    const shorten = (value: string, maxLength = 24) =>
      value.length > maxLength ? `${value.slice(0, maxLength - 1).trimEnd()}…` : value
    const asksAboutPredicate = result.hints.some(
      (hint) =>
        hint.token.trim() === 'か' &&
        /apakah|pertanyaan|tanya/i.test(`${hint.meaning} ${hint.note ?? ''}`),
    )
    const hints = result.hints.map((hint, index) => {
      const token = hint.token.trim()
      const nextHint = result.hints[index + 1]
      const nextToken = nextHint?.token.trim()
      const hasNextAction =
        nextToken !== undefined &&
        !grammarTokens.has(nextToken) &&
        !['です', 'でした', 'ます', 'ました'].includes(nextToken)
      const needsTopicQuestionContext =
        token === 'は' &&
        asksAboutPredicate &&
        !/ditanya soal/i.test(hint.note ?? '')
      const needsQuestionContext =
        token === 'か' && asksAboutPredicate && !/[?？]/u.test(hint.note ?? '')
      const needsObjectActionContext =
        token === 'を' && hasNextAction && !/;\s*aksi:/i.test(hint.note ?? '')
      const needsParticleNote =
        needsTopicQuestionContext ||
        needsQuestionContext ||
        needsObjectActionContext ||
        (hint.note ? isGenericParticleNote(hint.note) : grammarTokens.has(token))
      if (
        language.code.toLowerCase() !== 'ja' ||
        !needsParticleNote
      ) {
        return hint
      }

      const previousHint = result.hints[index - 1]
      const previous = previousHint?.meaning.trim().replace(/[。.!?]+$/u, '')
      const next = nextHint?.meaning.trim().replace(/[。.!?]+$/u, '')
      const meaning = hint.meaning.toLowerCase()
      const isContrastConnector =
        ['けど', 'けれど', 'けれども', 'しかし', 'でも'].includes(token) ||
        (token === 'が' && /たが|tetapi|namun|walau/.test(meaning))
      let note: string | undefined

      if (grammarTokens.has(token) && isContrastConnector) {
        note = 'Penyambung kontras: tetapi/namun'
      } else if (grammarTokens.has(token) && (token === 'そして' || token === 'それから')) {
        note = 'Penyambung urutan: kelanjutan'
      } else if (grammarTokens.has(token) && token === 'それで') {
        note = 'Penyambung akibat: hasil sebelumnya'
      } else if (
        grammarTokens.has(token) &&
        (token === 'ので' || token === 'だから' || (token === 'から' && /karena/.test(meaning)))
      ) {
        note = 'Penyambung alasan: karena'
      } else if (token === 'は' && previous) {
        note =
          asksAboutPredicate && next
            ? `Partikel topik: ${shorten(previous, 8)}; ditanya soal ${shorten(next, 8)} (dibaca wa)`
            : `Partikel topik: ${shorten(previous)} (dibaca wa)`
      } else if (token === 'を' && previous) {
        note = hasNextAction && next
          ? `Partikel objek: ${shorten(previous, 8)}; aksi: ${shorten(next, 8)} (dibaca o)`
          : `Partikel objek: ${shorten(previous)} (dibaca o)`
      } else if (token === 'が' && previous) {
        note = `Partikel subjek: ${shorten(previous)}`
      } else if (token === 'に' && previous) {
        note = /waktu|jam|tanggal/.test(meaning) || /^(?:pukul|jam|hari|tanggal|bulan|tahun)\b/i.test(previous)
          ? `Partikel waktu: ${shorten(previous)}`
          : /ke|tujuan|arah/.test(meaning)
            ? `Partikel tujuan: ke ${shorten(previous)}`
            : `Partikel tempat/penerima: ${shorten(previous)}`
      } else if (token === 'で' && previous) {
        const placeReference = /sekolah|rumah|kelas|kantor|taman|stasiun|pasar|restoran|perpustakaan|kamar|hotel/i.test(previous)
        const toolReference = /sumpit|sendok|garpu|pisau|pensil|pulpen|komputer|mobil|sepeda|kereta/i.test(previous)
        note = toolReference || (/alat/.test(meaning) && !/tempat/.test(meaning))
          ? `Partikel alat: dengan ${shorten(previous)}`
          : placeReference || (/tempat/.test(meaning) && !/alat/.test(meaning))
            ? `Partikel tempat: di ${shorten(previous)}`
            : `Partikel tempat/alat: ${shorten(previous)}`
      } else if (token === 'へ' && previous) {
        note = `Partikel arah: ke ${shorten(previous)} (dibaca e)`
      } else if (token === 'の' && previous && next) {
        note = `Partikel kepemilikan: ${shorten(next)} milik ${shorten(previous)}`
      } else if (token === 'も' && previous) {
        note = `Partikel tambahan: ${shorten(previous)} juga`
      } else if (token === 'と' && previous) {
        note = /bersama/.test(meaning) && !/dan/.test(meaning)
          ? `Partikel kebersamaan: bersama ${shorten(previous)}`
          : `Partikel penghubung: ${shorten(previous)}${next ? ` dan ${shorten(next)}` : ''}`
      } else if (token === 'や' && previous) {
        note = next
          ? `Partikel daftar: ${shorten(previous)} dan ${shorten(next)}`
          : `Partikel daftar: ${shorten(previous)} dan lainnya`
      } else if (token === 'から' && previous) {
        note = `Partikel asal: dari ${shorten(previous)}`
      } else if (token === 'まで' && previous) {
        note = `Partikel batas: sampai ${shorten(previous)}`
      } else if (token === 'か') {
        note = /atau/.test(meaning) && previous && next
          ? `Partikel pilihan: ${shorten(previous)} atau ${shorten(next)}`
          : (() => {
              let topic: string | undefined
              let predicate: string | undefined
              for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
                const candidate = result.hints[cursor]
                const candidateToken = candidate.token.trim()
                if (candidateToken === 'は' && cursor > 0) {
                  topic = result.hints[cursor - 1].meaning.trim()
                  break
                }
              }
              for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
                const candidate = result.hints[cursor]
                const candidateToken = candidate.token.trim()
                if (
                  grammarTokens.has(candidateToken) ||
                  ['です', 'でした', 'ます', 'ました'].includes(candidateToken)
                ) {
                  continue
                }
                predicate = candidate.meaning.trim()
                break
              }
              const question = [topic, predicate].filter(Boolean).join(' ')
              return question
                ? `Partikel tanya: apakah ${shorten(question, 40)}?`
                : 'Partikel tanya: pertanyaan akhir kalimat'
            })()
      } else if (token === 'ね') {
        note = 'Partikel akhir: meminta persetujuan'
      } else if (token === 'よ') {
        note = 'Partikel akhir: memberi penegasan'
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
