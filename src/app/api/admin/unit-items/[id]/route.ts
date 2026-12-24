import { NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { id } = await context.params
    const itemId = String(id || '').trim()
    if (!itemId) {
      return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
    }

    const [item, units, chars, words, sentences] = await Promise.all([
      prisma.learningUnitItem.findUnique({
        where: { id: itemId },
        include: {
          unit: {
            include: {
              section: { select: { id: true, sectionNumber: true, title: true } },
            },
          },
        },
      }),
      prisma.learningUnit.findMany({
        orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
        select: { id: true, unitNumber: true, title: true, kind: true },
      }),
      prisma.hiraganaChar.findMany({
        orderBy: { order: 'asc' },
        select: { id: true, char: true, romaji: true, group: true, isDakuten: true, mnemonic: true },
      }),
      prisma.hiraganaWord.findMany({
        orderBy: { order: 'asc' },
        select: { id: true, word: true, romaji: true, meaningId: true, category: true },
      }),
      prisma.readingSentence.findMany({
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
        select: { id: true, sentence: true, romaji: true, meaningId: true, level: true },
      }),
    ])

    if (!item) {
      return NextResponse.json({ ok: false, message: 'Materi / stage tidak ditemukan.' }, { status: 404 })
    }

    const availableGroups = Array.from(new Set(chars.map((c) => c.group)))
    const availableWordCategories = Array.from(new Set(words.map((w) => w.category))).sort()
    const availableSentenceLevels = Array.from(new Set(sentences.map((s) => s.level))).sort(
      (a, b) => Number(a) - Number(b),
    )

    // Resolved preview of materials currently attached to this item
    const matchedChars =
      item.groups.length > 0 ? chars.filter((c) => item.groups.includes(c.group)) : chars
    const matchedWords =
      item.wordIds.length > 0
        ? words.filter((w) => item.wordIds.includes(w.id))
        : item.wordCategories.length > 0
          ? words.filter((w) => item.wordCategories.includes(w.category))
          : words
    const matchedSentences =
      item.sentenceIds.length > 0
        ? sentences.filter((s) => item.sentenceIds.includes(s.id))
        : item.sentenceLevels.length > 0
          ? sentences.filter((s) => item.sentenceLevels.includes(s.level))
          : sentences

    const rawTypes = (item as { contentTypes?: string[] }).contentTypes
    const resolvedContentTypes =
      Array.isArray(rawTypes) && rawTypes.length > 0 ? rawTypes : [item.contentType || 'chars']

    return NextResponse.json({
      ok: true,
      data: {
        ...item,
        contentTypes: resolvedContentTypes,
      },
      units,
      availableGroups,
      availableWordCategories,
      availableWords: words,
      availableSentenceLevels,
      availableSentences: sentences,
      preview: {
        matchedChars,
        matchedWords,
        matchedSentences,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat detail materi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
