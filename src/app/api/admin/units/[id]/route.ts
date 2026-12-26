import { NextResponse } from 'next/server'
import { requirePortalAccess } from '@/lib/auth'
import { collectAvailableScripts } from '@/lib/japaneseScript'
import prisma from '@/lib/prisma'

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const { id } = await context.params
    const unitId = String(id || '').trim()
    if (!unitId) {
      return NextResponse.json({ ok: false, message: 'ID unit wajib diisi.' }, { status: 400 })
    }

    const unit = await prisma.learningUnit.findUnique({
      where: { id: unitId },
      include: {
        section: { select: { id: true, sectionNumber: true, title: true } },
        items: { orderBy: [{ order: 'asc' }, { stepNumber: 'asc' }] },
      },
    })

    if (!unit) {
      return NextResponse.json({ ok: false, message: 'Unit tidak ditemukan.' }, { status: 404 })
    }

    const languageId = unit.languageId
    const [sections, groups, wordRows, sentenceRows] = await Promise.all([
      prisma.learningSection.findMany({
        where: { languageId },
        orderBy: [{ order: 'asc' }, { sectionNumber: 'asc' }],
      }),
      prisma.hiraganaChar.findMany({
        where: { languageId },
        select: { group: true, script: true },
        orderBy: { order: 'asc' },
      }),
      prisma.hiraganaWord.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
        select: { id: true, word: true, romaji: true, meaningId: true, category: true, script: true },
      }),
      prisma.readingSentence.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
        select: { id: true, sentence: true, romaji: true, meaningId: true, level: true, script: true },
      }),
    ])

    return NextResponse.json({
      ok: true,
      data: unit,
      sections,
      availableGroups: Array.from(new Set(groups.map((g) => g.group))),
      availableScripts: collectAvailableScripts([...groups, ...wordRows, ...sentenceRows]),
      availableWordCategories: Array.from(new Set(wordRows.map((w) => w.category))).sort(),
      availableWords: wordRows,
      availableSentenceLevels: Array.from(new Set(sentenceRows.map((s) => s.level))).sort(
        (a, b) => Number(a) - Number(b),
      ),
      availableSentences: sentenceRows,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat detail unit.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
