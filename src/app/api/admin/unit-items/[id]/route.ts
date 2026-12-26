import { NextResponse } from 'next/server'
import { requirePortalAccess } from '@/lib/auth'
import { collectAvailableScripts } from '@/lib/japaneseScript'
import { canEditArenaItem, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { id } = await context.params
    const itemId = String(id || '').trim()
    if (!itemId) {
      return NextResponse.json({ ok: false, message: 'ID materi wajib diisi.' }, { status: 400 })
    }

    const item = await prisma.learningUnitItem.findUnique({
      where: { id: itemId },
      include: {
        unit: {
          include: {
            section: { select: { id: true, sectionNumber: true, title: true } },
          },
        },
        materialItems: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    })

    if (!item) {
      return NextResponse.json({ ok: false, message: 'Materi / stage tidak ditemukan.' }, { status: 404 })
    }

    const languageId = item.languageId
    const [language, permissions, canEditItem, units, chars, words, sentences, languageLevels, curriculumUnits] =
      await Promise.all([
        prisma.language.findUnique({
          where: { id: languageId },
          select: { id: true, code: true, name: true, flagEmoji: true },
        }),
        getLanguagePermissions(auth.user!, languageId),
        canEditArenaItem(auth.user!, {
          languageId,
          levelId: item.levelId,
          curriculumUnitId: item.curriculumUnitId,
        }),
        prisma.learningUnit.findMany({
        where: { languageId },
        orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
        select: { id: true, unitNumber: true, title: true, kind: true },
      }),
      prisma.hiraganaChar.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
        select: {
          id: true,
          char: true,
          romaji: true,
          group: true,
          script: true,
          isDakuten: true,
          mnemonic: true,
        },
      }),
      prisma.hiraganaWord.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
        select: {
          id: true,
          word: true,
          romaji: true,
          meaningId: true,
          category: true,
          script: true,
        },
      }),
      prisma.readingSentence.findMany({
        where: { languageId },
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
        select: {
          id: true,
          sentence: true,
          romaji: true,
          meaningId: true,
          level: true,
          script: true,
        },
      }),
      prisma.languageLevel.findMany({
        where: { languageId },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        select: { id: true, code: true, name: true },
      }),
      prisma.curriculumUnit.findMany({
        where: { languageId },
        orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
        select: { id: true, levelId: true, title: true },
      }),
    ])

    const availableGroups = Array.from(new Set(chars.map((c) => c.group)))
    const availableScripts = collectAvailableScripts([...chars, ...words, ...sentences])
    const availableWordCategories = Array.from(new Set(words.map((w) => w.category))).sort()
    const availableSentenceLevels = Array.from(new Set(sentences.map((s) => s.level))).sort(
      (a, b) => Number(a) - Number(b),
    )

    const itemScripts = Array.isArray(item.scripts) ? item.scripts : []
    const scriptMatches = (scriptVal: string | null | undefined) => {
      if (itemScripts.length === 0) return true
      const norm = String(scriptVal || 'hiragana').toLowerCase()
      return itemScripts.includes(norm)
    }

    // Resolved preview of materials currently attached to this item
    const matchedChars = chars.filter(
      (c) =>
        scriptMatches(c.script) &&
        (item.groups.length === 0 || item.groups.includes(c.group)),
    )
    const matchedWords =
      item.wordIds.length > 0
        ? words.filter((w) => item.wordIds.includes(w.id))
        : words.filter(
            (w) =>
              scriptMatches(w.script) &&
              (item.wordCategories.length === 0 || item.wordCategories.includes(w.category)),
          )
    const matchedSentences =
      item.sentenceIds.length > 0
        ? sentences.filter((s) => item.sentenceIds.includes(s.id))
        : sentences.filter(
            (s) =>
              scriptMatches(s.script) &&
              (item.sentenceLevels.length === 0 || item.sentenceLevels.includes(s.level)),
          )

    const rawTypes = (item as { contentTypes?: string[] }).contentTypes
    const resolvedContentTypes =
      Array.isArray(rawTypes) && rawTypes.length > 0 ? rawTypes : [item.contentType || 'chars']

    return NextResponse.json({
      ok: true,
      language,
      permissions,
      canEditItem,
      data: {
        ...item,
        scripts: itemScripts,
        contentTypes: resolvedContentTypes,
      },
      units,
      availableLevels: languageLevels,
      availableCurriculumUnits: curriculumUnits,
      availableGroups,
      availableScripts,
      availableChars: chars,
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
