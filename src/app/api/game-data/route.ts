import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

function hasValidDatabaseUrl() {
  const url = process.env.DATABASE_URL || ''
  return url.length > 0 && !url.includes('[YOUR-PASSWORD]')
}

export async function GET() {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum diisi password Supabase.' },
      { status: 503 },
    )
  }

  try {
    const [chars, words, stages, levels] = await Promise.all([
      prisma.hiraganaChar.findMany({ orderBy: { order: 'asc' } }),
      prisma.hiraganaWord.findMany({ orderBy: { order: 'asc' } }),
      prisma.gameStage.findMany({ orderBy: { order: 'asc' } }),
      prisma.gameLevel.findMany({ orderBy: { level: 'asc' } }),
    ])

    const hiraganaChars = chars
      .filter((c) => !c.isDakuten)
      .map((c) => ({ char: c.char, romaji: c.romaji, group: c.group }))

    const dakutenChars = chars
      .filter((c) => c.isDakuten)
      .map((c) => ({ char: c.char, romaji: c.romaji, group: c.group }))

    const mnemonics: Record<string, string> = {}
    const strokes: Record<string, number[][][]> = {}
    chars.forEach((c) => {
      if (c.mnemonic) mnemonics[c.char] = c.mnemonic
      if (c.strokes) strokes[c.char] = c.strokes as number[][][]
    })

    const hiraganaWords = words.map((w) => ({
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

    const levelConfig: Record<number, any> = {}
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

    return NextResponse.json({
      ok: true,
      seeded: hiraganaChars.length > 0,
      data: {
        hiraganaChars,
        dakutenChars,
        hiraganaWords,
        level1Stages,
        levelConfig,
        mnemonics,
        strokes,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil data game dari Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
