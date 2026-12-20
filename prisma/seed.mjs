import { PrismaClient } from '@prisma/client'
import {
  DAKUTEN_CHARS,
  HIRAGANA_CHARS,
  HIRAGANA_MNEMONICS,
  HIRAGANA_STROKES,
  HIRAGANA_WORDS,
  LEVEL1_STAGES,
  LEVEL_CONFIG,
} from './seed-data.mjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Memulai seeding database Hiragana Dojo ke Supabase...')

  let order = 1
  for (const item of HIRAGANA_CHARS) {
    await prisma.hiraganaChar.upsert({
      where: { char: item.char },
      update: {
        romaji: item.romaji,
        group: item.group,
        isDakuten: false,
        mnemonic: HIRAGANA_MNEMONICS[item.char] ?? null,
        strokes: HIRAGANA_STROKES[item.char] ?? null,
        order,
      },
      create: {
        char: item.char,
        romaji: item.romaji,
        group: item.group,
        isDakuten: false,
        mnemonic: HIRAGANA_MNEMONICS[item.char] ?? null,
        strokes: HIRAGANA_STROKES[item.char] ?? null,
        order,
      },
    })
    order += 1
  }

  for (const item of DAKUTEN_CHARS) {
    await prisma.hiraganaChar.upsert({
      where: { char: item.char },
      update: {
        romaji: item.romaji,
        group: item.group,
        isDakuten: true,
        mnemonic: null,
        strokes: null,
        order,
      },
      create: {
        char: item.char,
        romaji: item.romaji,
        group: item.group,
        isDakuten: true,
        mnemonic: null,
        strokes: null,
        order,
      },
    })
    order += 1
  }

  let wordOrder = 1
  for (const w of HIRAGANA_WORDS) {
    await prisma.hiraganaWord.upsert({
      where: { word: w.word },
      update: {
        chars: w.chars,
        romaji: w.romaji,
        meaningId: w.meaningId,
        category: w.category,
        order: wordOrder,
      },
      create: {
        word: w.word,
        chars: w.chars,
        romaji: w.romaji,
        meaningId: w.meaningId,
        category: w.category,
        order: wordOrder,
      },
    })
    wordOrder += 1
  }

  let stageOrder = 1
  for (const s of LEVEL1_STAGES) {
    await prisma.gameStage.upsert({
      where: { id: s.id },
      update: {
        type: s.type,
        title: s.title,
        subtitle: s.subtitle,
        groups: s.groups,
        questionCount: s.questionCount,
        order: stageOrder,
      },
      create: {
        id: s.id,
        type: s.type,
        title: s.title,
        subtitle: s.subtitle,
        groups: s.groups,
        questionCount: s.questionCount,
        order: stageOrder,
      },
    })
    stageOrder += 1
  }

  for (const lvlKey of Object.keys(LEVEL_CONFIG)) {
    const lvl = LEVEL_CONFIG[lvlKey]
    await prisma.gameLevel.upsert({
      where: { level: lvl.level },
      update: {
        jpTitle: lvl.jpTitle,
        title: lvl.title,
        subtitle: lvl.subtitle,
        questionCount: lvl.questionCount,
        timePerQuestion: lvl.timePerQuestion,
        minScore: lvl.minScore,
        requireZeroMistakes: Boolean(lvl.requireZeroMistakes),
      },
      create: {
        level: lvl.level,
        jpTitle: lvl.jpTitle,
        title: lvl.title,
        subtitle: lvl.subtitle,
        questionCount: lvl.questionCount,
        timePerQuestion: lvl.timePerQuestion,
        minScore: lvl.minScore,
        requireZeroMistakes: Boolean(lvl.requireZeroMistakes),
      },
    })
  }

  console.log(
    `Seeding selesai: ${HIRAGANA_CHARS.length} huruf dasar, ${DAKUTEN_CHARS.length} dakuten, ${HIRAGANA_WORDS.length} kata, ${LEVEL1_STAGES.length} tahap Level 1, dan ${Object.keys(LEVEL_CONFIG).length} level.`,
  )
}

main()
  .catch((err) => {
    console.error('Gagal seeding database:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
