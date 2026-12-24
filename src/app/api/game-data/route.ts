import { NextResponse } from 'next/server'
import { hasValidDatabaseUrl } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum diisi password Supabase.' },
      { status: 503 },
    )
  }

  try {
    const [chars, words, stages, levels, sentences, donationConfig, sections, units] =
      await Promise.all([
        prisma.hiraganaChar.findMany({ orderBy: { order: 'asc' } }),
        prisma.hiraganaWord.findMany({ orderBy: { order: 'asc' } }),
        prisma.gameStage.findMany({ orderBy: [{ order: 'asc' }, { id: 'asc' }] }),
        prisma.gameLevel.findMany({ orderBy: { level: 'asc' } }),
        prisma.readingSentence.findMany({ orderBy: [{ level: 'asc' }, { order: 'asc' }] }),
        prisma.donationConfig.findUnique({ where: { id: 'default' } }),
        prisma.learningSection.findMany({
          where: { isActive: true },
          orderBy: [{ order: 'asc' }, { sectionNumber: 'asc' }],
        }),
        prisma.learningUnit.findMany({
          where: { isActive: true },
          orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
          include: {
            section: { select: { id: true, sectionNumber: true, title: true } },
            items: {
              where: { isActive: true },
              orderBy: [{ order: 'asc' }, { stepNumber: 'asc' }],
            },
          },
        }),
      ])

    const hiraganaChars = chars
      .filter((c) => !c.isDakuten)
      .map((c) => ({ char: c.char, romaji: c.romaji, group: c.group }))

    const dakutenChars = chars
      .filter((c) => c.isDakuten)
      .map((c) => ({ char: c.char, romaji: c.romaji, group: c.group }))

    const mnemonics: Record<string, string> = {}
    const strokes: Record<string, number[][][]> = {}
    const romajiMap: Record<string, string> = {}
    chars.forEach((c) => {
      if (c.mnemonic) mnemonics[c.char] = c.mnemonic
      if (c.strokes) strokes[c.char] = c.strokes as number[][][]
      const key = c.romaji.toLowerCase()
      if (key === 'n') {
        romajiMap.nn = c.char
      } else {
        romajiMap[key] = c.char
      }
    })

    // IME input aliases and yoon combinations derived from DB characters
    const charByKana = new Map(chars.map((c) => [c.char, c.char]))
    const imeAliases: Array<[string, string]> = [
      ['si', 'し'],
      ['ti', 'ち'],
      ['tu', 'つ'],
      ['hu', 'ふ'],
      ['zi', 'じ'],
    ]
    imeAliases.forEach(([alias, kana]) => {
      if (charByKana.has(kana)) romajiMap[alias] = kana
    })

    const yoonBases: Array<[string, string]> = [
      ['ky', 'き'],
      ['sh', 'し'],
      ['ch', 'ち'],
      ['ny', 'に'],
      ['hy', 'ひ'],
      ['my', 'み'],
      ['ry', 'り'],
    ]
    const yoonVowels: Array<[string, string]> = [
      ['a', 'ゃ'],
      ['u', 'ゅ'],
      ['o', 'ょ'],
    ]
    yoonBases.forEach(([prefix, baseKana]) => {
      if (!charByKana.has(baseKana)) return
      yoonVowels.forEach(([vowel, smallKana]) => {
        romajiMap[`${prefix}${vowel}`] = `${baseKana}${smallKana}`
      })
    })

    const hiraganaWords = words.map((w) => ({
      id: w.id,
      word: w.word,
      chars: w.chars,
      romaji: w.romaji,
      meaningId: w.meaningId,
      category: w.category,
    }))

    const level1Stages = stages.map((s) => ({
      id: s.id,
      type: s.type,
      title: s.title,
      subtitle: s.subtitle,
      groups: s.groups,
      questionCount: s.questionCount,
    }))

    const levelConfig: Record<
      number,
      {
        level: number
        jpTitle: string
        title: string
        subtitle: string
        questionCount: number
        timePerQuestion: number
        minScore: number
        requireZeroMistakes: boolean
      }
    > = {}
    levels.forEach((l) => {
      levelConfig[l.level] = {
        level: l.level,
        jpTitle: l.jpTitle,
        title: l.title,
        subtitle: l.subtitle,
        questionCount: l.questionCount,
        timePerQuestion: l.timePerQuestion,
        minScore: l.minScore,
        requireZeroMistakes: l.requireZeroMistakes,
      }
    })

    const readingSentences = sentences.map((s) => ({
      id: s.id,
      sentence: s.sentence,
      romaji: s.romaji,
      meaningId: s.meaningId,
      level: s.level,
    }))

    const donationInfo = donationConfig
      ? {
          recipient: donationConfig.recipient,
          channel: donationConfig.channel,
          supportUrl: donationConfig.supportUrl,
          message: donationConfig.message,
          isActive: donationConfig.isActive,
        }
      : null

    const learningSections = sections.map((s) => ({
      id: s.id,
      sectionNumber: s.sectionNumber,
      title: s.title,
      subtitle: s.subtitle,
      accentColor: s.accentColor,
      order: s.order,
    }))

    const learningUnits = units.map((u) => ({
      id: u.id,
      sectionId: u.sectionId,
      sectionNumber: u.section?.sectionNumber ?? null,
      sectionTitle: u.section?.title ?? null,
      unitNumber: u.unitNumber,
      jpTag: u.jpTag,
      title: u.title,
      subtitle: u.subtitle,
      guidebookText: u.guidebookText,
      accentColor: u.accentColor,
      kind: u.kind ?? 'learn',
      sequentialLock: u.sequentialLock ?? true,
      order: u.order,
      items: u.items.map((item) => ({
        id: item.id,
        sectionKey: item.sectionKey,
        stepNumber: item.stepNumber,
        title: item.title,
        subtitle: item.subtitle,
        materialNotes: item.materialNotes,
        contentType: item.contentType ?? 'chars',
        contentTypes:
          Array.isArray(item.contentTypes) && item.contentTypes.length > 0
            ? item.contentTypes
            : [item.contentType ?? 'chars'],
        groups: item.groups,
        wordCategories: item.wordCategories ?? [],
        wordIds: item.wordIds ?? [],
        sentenceLevels: item.sentenceLevels ?? [],
        sentenceIds: item.sentenceIds ?? [],
        iconKey: item.iconKey,
        minUnlockedLevel: item.minUnlockedLevel,
        totalParts: item.totalParts,
        partLabels: item.partLabels,
        order: item.order,
      })),
    }))

    return NextResponse.json({
      ok: true,
      seeded: hiraganaChars.length > 0,
      data: {
        hiraganaChars,
        dakutenChars,
        hiraganaWords,
        readingSentences,
        donationInfo,
        learningSections,
        learningUnits,
        level1Stages,
        levelConfig,
        mnemonics,
        strokes,
        romajiMap,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil data game dari Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
