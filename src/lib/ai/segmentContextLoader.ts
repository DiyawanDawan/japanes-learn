import type {
  SegmentAiBankSentenceCandidate,
  SegmentAiBankWordCandidate,
  SegmentAiContextSnapshot,
  SegmentAiDetectedChapter,
} from '../aiSegmentTypes'
import prisma from '../prisma'

function padChapter(n: number): string {
  return String(n).padStart(2, '0')
}

/**
 * Pure helper that detects Minna no Nihongo book & chapter metadata from unit,
 * section, or topic IDs and titles (e.g. "MNN1 Pelajaran 1", "MNN1 Bab 01",
 * "cu-ja-mnn1-b01-2", "top-ja-mnn1-b01-rev-1").
 */
export function detectMnnChapter(
  sources: ReadonlyArray<string | null | undefined>,
): SegmentAiDetectedChapter | null {
  const combined = sources
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean)
    .join(' | ')

  if (!combined) return null

  // Pattern 1: ID slug e.g. mnn1-b01, mnn2-b26
  const slugMatch = combined.match(/mnn(\d+)[-_]b(\d{1,2})/i)
  if (slugMatch) {
    const book = Number(slugMatch[1])
    const chapter = Number(slugMatch[2])
    if (book >= 1 && chapter >= 1 && chapter <= 50) {
      return {
        book,
        chapter,
        categoryHint: `MNN${book} Bab ${padChapter(chapter)}`,
      }
    }
  }

  // Pattern 2: Explicit title e.g. "MNN1 Pelajaran 1", "MNN 2 Bab 26"
  const explicitMatch = combined.match(
    /mnn\s*(\d+)\s*(?:pelajaran|bab|lesson)\s*0*(\d{1,2})/i,
  )
  if (explicitMatch) {
    const book = Number(explicitMatch[1])
    const chapter = Number(explicitMatch[2])
    if (book >= 1 && chapter >= 1 && chapter <= 50) {
      return {
        book,
        chapter,
        categoryHint: `MNN${book} Bab ${padChapter(chapter)}`,
      }
    }
  }

  // Pattern 3: Mention of "MNN1" / "Minna no Nihongo 1" together with "Bab X" / "Pelajaran X"
  const hasMnnBook = combined.match(/(?:mnn|minna\s+no\s+nihongo)\s*(\d+)/i)
  const chapterOnly = combined.match(/(?:bab|pelajaran|lesson)\s*0*(\d{1,2})\b/i)
  if (hasMnnBook && chapterOnly) {
    const book = Number(hasMnnBook[1])
    const chapter = Number(chapterOnly[1])
    if (book >= 1 && chapter >= 1 && chapter <= 50) {
      return {
        book,
        chapter,
        categoryHint: `MNN${book} Bab ${padChapter(chapter)}`,
      }
    }
  }

  return null
}

/**
 * Loads full read-only curriculum context & relevant Single-Source-of-Truth
 * vocabulary/sentence candidates for a given SectionTopic (Segmen Ring).
 * Strictly read-only (only Prisma findUnique / findMany).
 */
export async function loadSegmentAiContext(
  topicId: string,
): Promise<SegmentAiContextSnapshot | null> {
  const cleanTopicId = topicId.trim()
  if (!cleanTopicId) return null

  const topic = await prisma.sectionTopic.findUnique({
    where: { id: cleanTopicId },
    select: {
      id: true,
      title: true,
      subtitle: true,
      exerciseTypes: true,
      languageId: true,
      language: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
      section: {
        select: {
          id: true,
          title: true,
          description: true,
          nodeType: true,
          topics: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            select: {
              id: true,
              title: true,
              exerciseTypes: true,
              _count: { select: { materials: true } },
            },
          },
          unit: {
            select: {
              id: true,
              title: true,
              unitNumber: true,
              description: true,
              guidebookText: true,
              level: {
                select: {
                  code: true,
                  name: true,
                  sortOrder: true,
                },
              },
            },
          },
        },
      },
      materials: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          expression: true,
          contentType: true,
          reading: true,
          meaning: true,
          wordId: true,
          sentenceId: true,
          isActive: true,
        },
      },
    },
  })

  if (!topic) return null

  const detectedChapter = detectMnnChapter([
    topic.id,
    topic.section.id,
    topic.section.unit.id,
    topic.section.unit.title,
    topic.section.title,
    topic.title,
  ])

  const levelRank = Math.max(1, topic.section.unit.level.sortOrder || 1)
  const wordSelect = {
    id: true,
    word: true,
    kanji: true,
    furigana: true,
    romaji: true,
    meaningId: true,
    category: true,
    script: true,
    level: true,
  } as const
  const sentenceSelect = {
    id: true,
    sentence: true,
    kanjiSentence: true,
    furigana: true,
    romaji: true,
    meaningId: true,
    script: true,
    level: true,
  } as const

  let bankWords: SegmentAiBankWordCandidate[] = []
  let bankSentences: SegmentAiBankSentenceCandidate[] = []

  if (detectedChapter) {
    const chPad = padChapter(detectedChapter.chapter)
    const wordPrefix = `hw-${topic.language.code}-mnn${detectedChapter.book}-b${chPad}-`
    const sentPrefix = `rs-${topic.language.code}-mnn${detectedChapter.book}-b${chPad}-`

    const [chapterWords, chapterSentences] = await Promise.all([
      prisma.hiraganaWord.findMany({
        where: {
          languageId: topic.languageId,
          OR: [
            { category: { startsWith: detectedChapter.categoryHint, mode: 'insensitive' } },
            { id: { startsWith: wordPrefix } },
          ],
        },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        take: 250,
        select: wordSelect,
      }),
      prisma.readingSentence.findMany({
        where: {
          languageId: topic.languageId,
          id: { startsWith: sentPrefix },
        },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        take: 150,
        select: sentenceSelect,
      }),
    ])

    bankWords = chapterWords
    bankSentences = chapterSentences
  }

  // Fallback / supplement from same language & level when chapter bank is empty
  if (bankWords.length === 0) {
    bankWords = await prisma.hiraganaWord.findMany({
      where: {
        languageId: topic.languageId,
        level: { lte: levelRank },
      },
      orderBy: [{ level: 'desc' }, { order: 'asc' }],
      take: 200,
      select: wordSelect,
    })
  }

  if (bankSentences.length === 0) {
    bankSentences = await prisma.readingSentence.findMany({
      where: {
        languageId: topic.languageId,
        level: { lte: levelRank },
      },
      orderBy: [{ level: 'desc' }, { order: 'asc' }],
      take: 120,
      select: sentenceSelect,
    })
  }

  return {
    language: {
      id: topic.language.id,
      code: topic.language.code,
      name: topic.language.name,
    },
    unit: {
      id: topic.section.unit.id,
      title: topic.section.unit.title,
      unitNumber: topic.section.unit.unitNumber,
      description: topic.section.unit.description,
      guidebookText: topic.section.unit.guidebookText,
      levelCode: topic.section.unit.level.code,
      levelName: topic.section.unit.level.name,
      levelSortOrder: levelRank,
    },
    section: {
      id: topic.section.id,
      title: topic.section.title,
      description: topic.section.description,
      nodeType: topic.section.nodeType,
    },
    topic: {
      id: topic.id,
      title: topic.title,
      subtitle: topic.subtitle,
      exerciseTypes: topic.exerciseTypes,
    },
    siblingTopics: topic.section.topics.map((t) => ({
      id: t.id,
      title: t.title,
      exerciseTypes: t.exerciseTypes,
      materialCount: t._count.materials,
    })),
    existingMaterials: topic.materials,
    detectedChapter,
    bankWords,
    bankSentences,
  }
}
