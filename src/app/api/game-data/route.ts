import { NextResponse } from 'next/server'
import { hasValidDatabaseUrl } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage, resolveLanguageStrict } from '@/lib/language'
import { readWordHints } from '@/lib/wordHintsSchema'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, unconfigured: true, message: 'DATABASE_URL belum diisi password Supabase.' },
      { status: 503 },
    )
  }

  try {
    const requestedLang = extractLanguageParam(request)
    const language = requestedLang
      ? await resolveLanguageStrict(requestedLang)
      : await resolveLanguage(null)
    if (!language) {
      return NextResponse.json(
        { ok: false, message: `Bahasa "${requestedLang}" tidak ditemukan atau sedang nonaktif.` },
        { status: 404 },
      )
    }
    const languageId = language.id

    const [chars, words, stages, levels, sentences] = await Promise.all([
      prisma.hiraganaChar.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
      }),
      prisma.hiraganaWord.findMany({
        where: { languageId },
        orderBy: { order: 'asc' },
      }),
      prisma.gameStage.findMany({
        where: { languageId },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
      }),
      prisma.gameLevel.findMany({
        where: { languageId },
        orderBy: { level: 'asc' },
      }),
      prisma.readingSentence.findMany({
        where: { languageId },
        orderBy: [{ level: 'asc' }, { order: 'asc' }],
      }),
    ])

    const [donationConfig, sections, units, languageLevels, curriculumUnits] = await Promise.all([
      prisma.donationConfig.findUnique({ where: { id: 'default' } }),
      prisma.learningSection.findMany({
        where: { languageId, isActive: true },
        orderBy: [{ order: 'asc' }, { sectionNumber: 'asc' }],
      }),
      prisma.learningUnit.findMany({
        where: { languageId, isActive: true },
        orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
        include: {
          section: { select: { id: true, sectionNumber: true, title: true } },
          items: {
            where: { isActive: true },
            orderBy: [{ order: 'asc' }, { stepNumber: 'asc' }],
            include: {
              materialItems: {
                where: { isActive: true, languageId },
                orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
              },
            },
          },
        },
      }),
      prisma.languageLevel.findMany({
        where: { languageId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        include: { exam: true },
      }),
      prisma.curriculumUnit.findMany({
        where: { languageId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
        include: {
          sections: {
            where: { isActive: true },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            include: {
              topics: {
                where: { isActive: true },
                orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
                include: {
                  materials: {
                    where: { isActive: true },
                    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
                  },
                },
              },
            },
          },
        },
      }),
    ])

    const isJa = languageId === 'lang-ja'
    const hiraganaChars = chars
      .filter((c) => !c.isDakuten && (!isJa || c.script === 'hiragana' || !c.script))
      .map((c) => ({
        char: c.char,
        romaji: c.romaji,
        phonetic: c.phonetic ?? null,
        group: c.group,
        script: c.script || (isJa ? 'hiragana' : 'latin'),
      }))

    const dakutenChars = chars
      .filter((c) => c.isDakuten && (!isJa || c.script === 'hiragana' || !c.script))
      .map((c) => ({
        char: c.char,
        romaji: c.romaji,
        phonetic: c.phonetic ?? null,
        group: c.group,
        script: c.script || (isJa ? 'hiragana' : 'latin'),
      }))

    const katakanaChars = chars
      .filter((c) => c.script === 'katakana')
      .map((c) => ({
        char: c.char,
        romaji: c.romaji,
        group: c.group,
        script: c.script,
        isDakuten: c.isDakuten,
      }))

    const kanjiChars = chars
      .filter((c) => c.script === 'kanji')
      .map((c) => ({
        char: c.char,
        romaji: c.romaji,
        group: c.group,
        script: c.script,
        isDakuten: c.isDakuten,
      }))

    const mnemonics: Record<string, string> = {}
    const strokes: Record<string, number[][][]> = {}
    const romajiMap: Record<string, string> = {}
    const katakanaRomajiMap: Record<string, string> = {}
    const kanjiRomajiMap: Record<string, string[]> = {}

    chars.forEach((c) => {
      if (c.mnemonic) mnemonics[c.char] = c.mnemonic
      if (c.strokes) strokes[c.char] = c.strokes as number[][][]
      const key = c.romaji.toLowerCase().trim()
      if (!key) return
      const script = (c.script || (isJa ? 'hiragana' : 'latin')).toLowerCase()

      if (script === 'katakana') {
        if (!katakanaRomajiMap[key]) katakanaRomajiMap[key] = c.char
        return
      }
      if (script === 'kanji') {
        const list = kanjiRomajiMap[key] ?? []
        if (!list.includes(c.char)) list.push(c.char)
        kanjiRomajiMap[key] = list
        return
      }

      // Hiragana (default for Japanese): never overwritten by Katakana/Kanji
      if (key === 'n') {
        romajiMap.nn = c.char
      } else if (!romajiMap[key]) {
        romajiMap[key] = c.char
      }
    })

    // IME input aliases and full yoon combinations derived from DB Hiragana characters
    const hiraByKana = new Map(
      chars
        .filter((c) => {
          const s = (c.script || (isJa ? 'hiragana' : 'latin')).toLowerCase()
          return s === 'hiragana' || s === 'dakuten' || s === 'handakuten'
        })
        .map((c) => [c.char, c.char]),
    )
    const imeAliases: Array<[string, string]> = [
      ['si', 'し'],
      ['ti', 'ち'],
      ['tu', 'つ'],
      ['hu', 'ふ'],
      ['zi', 'じ'],
      ['di', 'ぢ'],
      ['du', 'づ'],
    ]
    imeAliases.forEach(([alias, kana]) => {
      if (hiraByKana.has(kana) && !romajiMap[alias]) romajiMap[alias] = kana
    })

    const yoonBases: Array<[string[], string]> = [
      [['ky'], 'き'],
      [['sh', 'sy'], 'し'],
      [['ch', 'ty', 'cy'], 'ち'],
      [['ny'], 'に'],
      [['hy'], 'ひ'],
      [['my'], 'み'],
      [['ry'], 'り'],
      [['gy'], 'ぎ'],
      [['j', 'jy', 'zy'], 'じ'],
      [['dy'], 'ぢ'],
      [['by'], 'び'],
      [['py'], 'ぴ'],
    ]
    const yoonVowels: Array<[string, string]> = [
      ['a', 'ゃ'],
      ['u', 'ゅ'],
      ['o', 'ょ'],
    ]
    yoonBases.forEach(([prefixes, baseKana]) => {
      if (!hiraByKana.has(baseKana)) return
      prefixes.forEach((prefix) => {
        yoonVowels.forEach(([vowel, smallKana]) => {
          const comboKey = `${prefix}${vowel}`
          if (!romajiMap[comboKey]) {
            romajiMap[comboKey] = `${baseKana}${smallKana}`
          }
        })
      })
    })

    const wordById = new Map(words.map((w) => [w.id, w]))
    const sentenceById = new Map(sentences.map((s) => [s.id, s]))

    const hiraganaWords = words.map((w) => ({
      id: w.id,
      word: w.word,
      kanji: w.kanji ?? null,
      furigana: w.furigana ?? null,
      chars: w.chars,
      romaji: w.romaji,
      phonetic: w.phonetic ?? null,
      wordType: w.wordType ?? null,
      meaningId: w.meaningId,
      category: w.category,
      script: w.script || 'hiragana',
      level: w.level ?? 1,
    }))

    const level1Stages = stages.map((s) => ({
      id: s.id,
      type: s.type,
      title: s.title,
      subtitle: s.subtitle,
      groups: s.groups,
      scripts: s.scripts ?? [],
      levelId: s.levelId ?? null,
      curriculumUnitId: s.curriculumUnitId ?? null,
      questionCount: s.questionCount,
      monsterName: s.monsterName ?? null,
      monsterIcon: s.monsterIcon ?? null,
      rewardCoins: s.rewardCoins ?? null,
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

    const readingSentences = sentences.map((s) => {
      const hints = readWordHints(s.wordHints)
      return {
        id: s.id,
        sentence: s.sentence,
        kanjiSentence: s.kanjiSentence ?? null,
        furigana: s.furigana ?? null,
        wordHints: hints.length > 0 ? hints : null,
        romaji: s.romaji,
        phonetic: s.phonetic ?? null,
        meaningId: s.meaningId,
        script: s.script || 'hiragana',
        level: s.level,
      }
    })

    const donationInfo = donationConfig
      ? {
          recipient: donationConfig.recipient,
          channel: donationConfig.channel,
          supportUrl: donationConfig.supportUrl,
          qrImageUrl: donationConfig.qrImageUrl ?? null,
          message: donationConfig.message,
          isActive: donationConfig.isActive,
        }
      : null

    const appDownload = {
      url:
        donationConfig?.appDownloadUrl?.trim() ||
        'https://drive.google.com/drive/folders/1azofdcqBQP00qiNWNwPfdUK_4wGHSH-Z?usp=sharing',
      label: donationConfig?.appDownloadLabel?.trim() || 'Download Aplikasi Android',
      note:
        donationConfig?.appDownloadNote?.trim() ||
        'Tersedia pilihan file APK sesuai perangkat (arm64-v8a / armeabi-v7a)',
      isActive: donationConfig ? donationConfig.appDownloadActive : true,
    }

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
        levelId: item.levelId ?? null,
        curriculumUnitId: item.curriculumUnitId ?? null,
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
        scripts: item.scripts ?? [],
        groups: item.groups,
        wordCategories: item.wordCategories ?? [],
        wordIds: item.wordIds ?? [],
        sentenceLevels: item.sentenceLevels ?? [],
        sentenceIds: item.sentenceIds ?? [],
        iconKey: item.iconKey,
        minUnlockedLevel: item.minUnlockedLevel,
        xpReward: item.xpReward ?? 20,
        totalParts: item.totalParts,
        partLabels: item.partLabels,
        order: item.order,
        materialItems: (item.materialItems ?? []).map((mi) => ({
          id: mi.id,
          materialId: mi.materialId,
          title: mi.title,
          reading: mi.reading ?? null,
          meaning: mi.meaning,
          exampleNote: mi.exampleNote ?? null,
          audioText: mi.audioText ?? null,
          sortOrder: mi.sortOrder,
          isActive: mi.isActive,
        })),
      })),
    }))

    let challengeConfig = {
      enableChooseChar: true,
      enableMatchPairs: true,
      enableDrawChar: true,
      enableArrangeWord: true,
      enableTypeRomaji: true,
      enableArrangeSentence: true,
      focusQuestionCount: 10,
      lessonCharCount: 5,
      wordQuestionCount: 2,
      sentenceQuestionCount: 1,
      selectedWordIds: [] as string[],
      selectedSentenceIds: [] as string[],
    }
    try {
      const cfgRows =
        languageId === 'lang-ja'
          ? await prisma.$queryRaw<
              Array<{
                enableChooseChar: boolean
                enableMatchPairs: boolean
                enableDrawChar: boolean
                enableArrangeWord: boolean
                enableTypeRomaji: boolean
                enableArrangeSentence: boolean
                focusQuestionCount: number
                lessonCharCount: number
                wordQuestionCount: number
                sentenceQuestionCount: number
                selectedWordIds: string[]
                selectedSentenceIds: string[]
              }>
            >`SELECT "enableChooseChar", "enableMatchPairs", "enableDrawChar", "enableArrangeWord", "enableTypeRomaji", "enableArrangeSentence", "focusQuestionCount", "lessonCharCount", "wordQuestionCount", "sentenceQuestionCount", "selectedWordIds", "selectedSentenceIds" FROM "ChallengeConfig" WHERE "languageId" = ${languageId} OR id = 'default' ORDER BY CASE WHEN "languageId" = ${languageId} THEN 0 ELSE 1 END LIMIT 1`
          : await prisma.$queryRaw<
              Array<{
                enableChooseChar: boolean
                enableMatchPairs: boolean
                enableDrawChar: boolean
                enableArrangeWord: boolean
                enableTypeRomaji: boolean
                enableArrangeSentence: boolean
                focusQuestionCount: number
                lessonCharCount: number
                wordQuestionCount: number
                sentenceQuestionCount: number
                selectedWordIds: string[]
                selectedSentenceIds: string[]
              }>
            >`SELECT "enableChooseChar", "enableMatchPairs", "enableDrawChar", "enableArrangeWord", "enableTypeRomaji", "enableArrangeSentence", "focusQuestionCount", "lessonCharCount", "wordQuestionCount", "sentenceQuestionCount", "selectedWordIds", "selectedSentenceIds" FROM "ChallengeConfig" WHERE "languageId" = ${languageId} LIMIT 1`
      if (cfgRows[0]) challengeConfig = cfgRows[0]
    } catch {
      // keep default config if table not yet available
    }

    return NextResponse.json({
      ok: true,
      language,
      seeded: hiraganaChars.length > 0 || hiraganaWords.length > 0 || learningUnits.length > 0,
      data: {
        hiraganaChars,
        dakutenChars,
        katakanaChars,
        kanjiChars,
        hiraganaWords,
        readingSentences,
        donationInfo,
        appDownload,
        challengeConfig,
        learningSections,
        learningUnits,
        languageLevels: languageLevels.map((lv) => ({
          id: lv.id,
          code: lv.code,
          name: lv.name,
          description: lv.description,
          standardLabel: lv.standardLabel,
          accentColor: lv.accentColor,
          sequentialLock: lv.sequentialLock,
          requireExam: lv.requireExam,
          sortOrder: lv.sortOrder,
          isActive: lv.isActive,
        })),
        curriculumUnits: curriculumUnits.map((cu) => ({
          id: cu.id,
          levelId: cu.levelId,
          legacyUnitId: cu.legacyUnitId,
          unitNumber: cu.unitNumber,
          title: cu.title,
          description: cu.description,
          guidebookText: cu.guidebookText,
          accentColor: cu.accentColor,
          themeColor: cu.themeColor ?? cu.accentColor,
          sequentialLock: cu.sequentialLock,
          sortOrder: cu.sortOrder,
          isActive: cu.isActive,
          sections: cu.sections.map((section) => ({
            id: section.id,
            unitId: section.unitId,
            title: section.title,
            description: section.description,
            nodeType: section.nodeType,
            xpReward: section.xpReward,
            sortOrder: section.sortOrder,
            isActive: section.isActive,
            topics: section.topics.map((topic) => ({
              id: topic.id,
              sectionId: topic.sectionId,
              title: topic.title,
              subtitle: topic.subtitle,
              description: topic.subtitle ?? '',
              exerciseTypes: topic.exerciseTypes,
              xpReward: topic.xpReward,
              sortOrder: topic.sortOrder,
              isActive: topic.isActive,
              materials: topic.materials.map((mat) => {
                const refWord = mat.wordId ? wordById.get(mat.wordId) : undefined
                const refSentence = mat.sentenceId ? sentenceById.get(mat.sentenceId) : undefined
                const hydratedExpression =
                  mat.expression?.trim() ||
                  refWord?.phonetic?.trim() ||
                  refWord?.word?.trim() ||
                  refSentence?.sentence?.trim() ||
                  ''
                const hydratedReading =
                  mat.reading?.trim() ||
                  (refWord
                    ? refWord.romaji?.trim() || refWord.word?.trim() || null
                    : refSentence?.romaji?.trim() || null)
                const hydratedMeaning =
                  mat.meaning?.trim() ||
                  refWord?.meaningId?.trim() ||
                  refSentence?.meaningId?.trim() ||
                  ''
                const hydratedAudioText =
                  mat.audioText?.trim() ||
                  refWord?.word?.trim() ||
                  refSentence?.sentence?.trim() ||
                  null
                const hydratedContentType =
                  mat.contentType && mat.contentType !== 'auto'
                    ? mat.contentType
                    : refSentence
                      ? 'sentence'
                      : refWord
                        ? 'word'
                        : 'auto'

                const hydratedKanjiForm =
                  mat.kanjiForm?.trim() ||
                  refWord?.kanji?.trim() ||
                  refSentence?.kanjiSentence?.trim() ||
                  null
                const hydratedFurigana =
                  mat.furigana?.trim() ||
                  refWord?.furigana?.trim() ||
                  refSentence?.furigana?.trim() ||
                  null
                const ownHints = readWordHints(mat.wordHints)
                const refHints = readWordHints(refSentence?.wordHints)
                const hydratedWordHints = ownHints.length > 0 ? ownHints : refHints

                return {
                  id: mat.id,
                  topicId: mat.topicId,
                  wordId: mat.wordId ?? null,
                  sentenceId: mat.sentenceId ?? null,
                  expression: hydratedExpression,
                  kanjiForm: hydratedKanjiForm,
                  furigana: hydratedFurigana,
                  wordHints: hydratedWordHints.length > 0 ? hydratedWordHints : null,
                  contentType: hydratedContentType,
                  reading: hydratedReading,
                  meaning: hydratedMeaning,
                  exampleNote: mat.exampleNote,
                  audioUrl: mat.audioUrl,
                  audioText: hydratedAudioText,
                  sortOrder: mat.sortOrder,
                  isActive: mat.isActive,
                }
              }),
            })),
          })),
        })),
        levelExams: languageLevels
          .map((lv) => lv.exam)
          .filter((ex): ex is NonNullable<typeof ex> => Boolean(ex && ex.isActive))
          .map((ex) => ({
            id: ex.id,
            levelId: ex.levelId,
            title: ex.title,
            description: ex.description,
            questionCount: ex.questionCount,
            minPassScore: ex.minPassScore,
            timeLimitSeconds: ex.timeLimitSeconds,
            maxAttemptsPerDay: ex.maxAttemptsPerDay,
            includeChars: ex.includeChars,
            includeWords: ex.includeWords,
            includeSentences: ex.includeSentences,
            includeListening: ex.includeListening,
            selectedWordIds: ex.selectedWordIds,
            selectedSentenceIds: ex.selectedSentenceIds,
            rewardXp: ex.rewardXp,
            isActive: ex.isActive,
          })),
        level1Stages,
        levelConfig,
        mnemonics,
        strokes,
        romajiMap,
        scriptRomajiMaps: {
          hiragana: romajiMap,
          katakana: katakanaRomajiMap,
          kanji: kanjiRomajiMap,
        },
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil data game dari Supabase.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
