import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function pickNodeType(iconKey) {
  const k = (iconKey || '').toLowerCase()
  if (k === 'headphones' || k === 'listening') return 'headphone'
  if (k === 'book' || k === 'style' || k === 'grid' || k === 'pen') return 'book'
  return 'star'
}

function pickExerciseTypes(contentTypes, contentType) {
  const set = new Set([...(contentTypes || []), contentType].map((v) => String(v || '').toLowerCase()))
  if (set.has('sentences') || set.has('arrange')) {
    return ['word_bank', 'multiple_choice', 'match_pairs']
  }
  if (set.has('words')) {
    return ['word_bank', 'multiple_choice', 'match_pairs']
  }
  return ['multiple_choice', 'match_pairs', 'listening']
}

async function main() {
  const units = await prisma.curriculumUnit.findMany({
    where: { sections: { none: {} } },
    include: {
      items: {
        orderBy: [{ order: 'asc' }, { stepNumber: 'asc' }],
      },
    },
  })

  if (units.length === 0) {
    console.log('No empty curriculum units with legacy items found.')
    return
  }

  let sectionsCreated = 0
  let topicsCreated = 0
  let materialsCreated = 0

  for (const unit of units) {
    if (unit.items.length === 0) continue

    const [allChars, allWords, allSentences] = await Promise.all([
      prisma.hiraganaChar.findMany({
        where: { languageId: unit.languageId },
        orderBy: [{ isDakuten: 'asc' }, { order: 'asc' }],
      }),
      prisma.hiraganaWord.findMany({
        where: { languageId: unit.languageId },
        orderBy: [{ category: 'asc' }, { order: 'asc' }],
      }),
      prisma.readingSentence.findMany({
        where: { languageId: unit.languageId },
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
      }),
    ])

    for (let i = 0; i < unit.items.length; i++) {
      const item = unit.items[i]
      const secId = `sec-ja-${item.id}`
      const topId = `top-ja-${item.id}`

      const existingSec = await prisma.unitSection.findUnique({ where: { id: secId } })
      if (!existingSec) {
        await prisma.unitSection.create({
          data: {
            id: secId,
            unitId: unit.id,
            languageId: unit.languageId,
            title: item.title,
            description: item.subtitle || null,
            nodeType: pickNodeType(item.iconKey),
            xpReward: item.xpReward || 20,
            sortOrder: item.order || i + 1,
            isActive: item.isActive,
          },
        })
        sectionsCreated++
      }

      const existingTop = await prisma.sectionTopic.findUnique({ where: { id: topId } })
      if (!existingTop) {
        await prisma.sectionTopic.create({
          data: {
            id: topId,
            sectionId: secId,
            languageId: unit.languageId,
            title: item.title,
            subtitle: item.subtitle || null,
            exerciseTypes: pickExerciseTypes(item.contentTypes, item.contentType),
            xpReward: item.xpReward || 20,
            sortOrder: 1,
            isActive: item.isActive,
          },
        })
        topicsCreated++
      }

      const existingMatCount = await prisma.topicMaterial.count({ where: { topicId: topId } })
      if (existingMatCount > 0) continue

      // Gather matching registered sentences, words, and characters
      const matDrafts = []
      const seenExpr = new Set()
      const pushDraft = (draft) => {
        const key = draft.expression.trim()
        if (!key || seenExpr.has(key)) return
        seenExpr.add(key)
        matDrafts.push(draft)
      }

      if (item.sentenceIds.length > 0 || item.sentenceLevels.length > 0) {
        const matched = allSentences.filter(
          (s) =>
            (item.sentenceIds.length > 0 && item.sentenceIds.includes(s.id)) ||
            (item.sentenceLevels.length > 0 && item.sentenceLevels.includes(s.level)),
        )
        for (const s of matched.slice(0, 12)) {
          pushDraft({
            expression: s.sentence,
            reading: (s.romaji || s.phonetic || '').trim() || null,
            meaning: s.meaningId,
            exampleNote: `Kalimat Lv.${s.level}`,
            audioText: s.sentence,
          })
        }
      }

      if (item.wordIds.length > 0 || item.wordCategories.length > 0) {
        const matched = allWords.filter(
          (w) =>
            (item.wordIds.length > 0 && item.wordIds.includes(w.id)) ||
            (item.wordCategories.length > 0 && item.wordCategories.includes(w.category)),
        )
        for (const w of matched.slice(0, 12)) {
          pushDraft({
            expression: w.word,
            reading: (w.romaji || w.phonetic || '').trim() || null,
            meaning: w.meaningId,
            exampleNote: w.category ? `Kategori: ${w.category}` : null,
            audioText: w.word,
          })
        }
      }

      if (item.groups.length > 0 && matDrafts.length < 10) {
        const matchedChars = allChars.filter((c) => item.groups.includes(c.group))
        for (const c of matchedChars.slice(0, 15)) {
          pushDraft({
            expression: c.char,
            reading: c.romaji,
            meaning: `${c.romaji} (${c.group})`,
            exampleNote: c.mnemonic || null,
            audioText: c.char,
          })
        }
      }

      // If no explicit filters matched (e.g. SRS / Reading / Game items), attach a balanced starter slice
      if (matDrafts.length === 0) {
        const wantsWordsOrArrange =
          item.contentType === 'words' ||
          item.contentTypes.includes('words') ||
          item.contentTypes.includes('arrange')
        if (wantsWordsOrArrange && allWords.length > 0) {
          for (const w of allWords.slice(0, 8)) {
            pushDraft({
              expression: w.word,
              reading: (w.romaji || w.phonetic || '').trim() || null,
              meaning: w.meaningId,
              exampleNote: w.category ? `Kategori: ${w.category}` : null,
              audioText: w.word,
            })
          }
        } else {
          for (const c of allChars.slice(0, 10)) {
            pushDraft({
              expression: c.char,
              reading: c.romaji,
              meaning: `${c.romaji} (${c.group})`,
              exampleNote: c.mnemonic || null,
              audioText: c.char,
            })
          }
        }
      }

      for (let mIdx = 0; mIdx < matDrafts.length; mIdx++) {
        const d = matDrafts[mIdx]
        await prisma.topicMaterial.create({
          data: {
            id: `tm-ja-mig-${item.id}-${mIdx + 1}`,
            topicId: topId,
            languageId: unit.languageId,
            expression: d.expression,
            reading: d.reading,
            meaning: d.meaning,
            exampleNote: d.exampleNote,
            audioText: d.audioText,
            sortOrder: mIdx + 1,
            isActive: true,
          },
        })
        materialsCreated++
      }
    }
  }

  console.log(
    JSON.stringify({
      ok: true,
      unitsBackfilled: units.length,
      sectionsCreated,
      topicsCreated,
      materialsCreated,
    }),
  )
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
