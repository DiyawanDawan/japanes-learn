import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function toModuleDataUrl(relPath, replacements = []) {
  const fullPath = path.join(ROOT, relPath)
  const raw = fs.readFileSync(fullPath, 'utf8')
  let js = stripTypeScriptTypes(raw, { mode: 'transform' })
  for (const [pattern, replacement] of replacements) {
    js = js.replaceAll(pattern, replacement)
  }
  return `data:text/javascript;base64,${Buffer.from(js, 'utf8').toString('base64')}`
}

// Build in-memory ESM dependency graph cleanly via stripTypeScriptTypes
const typesUrl = toModuleDataUrl('src/lib/aiSegmentTypes.ts')
const exerciseTypesUrl = toModuleDataUrl('src/lib/exerciseTypes.ts')
const schemaUrl = toModuleDataUrl('src/lib/wordHintsSchema.ts')
const openRouterWordHintsUrl = toModuleDataUrl('src/lib/openRouterWordHints.ts', [
  ["from './wordHintsSchema'", `from '${schemaUrl}'`],
])
const geminiWordHintsUrl = toModuleDataUrl('src/lib/geminiWordHints.ts', [
  ["from './openRouterWordHints'", `from '${openRouterWordHintsUrl}'`],
  ["from './wordHintsSchema'", `from '${schemaUrl}'`],
])
const geminiSegmentUrl = toModuleDataUrl('src/lib/ai/geminiSegmentClient.ts', [
  ["from '../aiSegmentTypes'", `from '${typesUrl}'`],
  ["from '../geminiWordHints'", `from '${geminiWordHintsUrl}'`],
  ["from '../openRouterWordHints'", `from '${openRouterWordHintsUrl}'`],
])
const openRouterSegmentUrl = toModuleDataUrl('src/lib/ai/openRouterSegmentClient.ts', [
  ["from '../aiSegmentTypes'", `from '${typesUrl}'`],
  ["from '../geminiWordHints'", `from '${geminiWordHintsUrl}'`],
  ["from '../openRouterWordHints'", `from '${openRouterWordHintsUrl}'`],
])
const orchestratorUrl = toModuleDataUrl('src/lib/ai/segmentAiOrchestrator.ts', [
  ["from '../aiSegmentTypes'", `from '${typesUrl}'`],
  ["from '../geminiWordHints'", `from '${geminiWordHintsUrl}'`],
  ["from '../openRouterWordHints'", `from '${openRouterWordHintsUrl}'`],
  ["from './geminiSegmentClient'", `from '${geminiSegmentUrl}'`],
  ["from './openRouterSegmentClient'", `from '${openRouterSegmentUrl}'`],
])
const promptBuilderUrl = toModuleDataUrl('src/lib/ai/segmentPromptBuilder.ts', [
  ["from '../aiSegmentTypes'", `from '${typesUrl}'`],
  ["from '../exerciseTypes'", `from '${exerciseTypesUrl}'`],
])
const validatorUrl = toModuleDataUrl('src/lib/ai/segmentDraftValidator.ts', [
  ["from '../aiSegmentTypes'", `from '${typesUrl}'`],
  ["from '../exerciseTypes'", `from '${exerciseTypesUrl}'`],
  ["from '../openRouterWordHints'", `from '${openRouterWordHintsUrl}'`],
  ["from '../wordHintsSchema'", `from '${schemaUrl}'`],
])
const contextLoaderUrl = toModuleDataUrl('src/lib/ai/segmentContextLoader.ts', [
  ["from '../aiSegmentTypes'", `from '${typesUrl}'`],
  ["import prisma from '../prisma'", 'const prisma = null'],
])

const { detectMnnChapter } = await import(contextLoaderUrl)
const { buildSegmentAiPrompt } = await import(promptBuilderUrl)
const {
  sanitizeSegmentAudioText,
  leaksAnswer,
  filterAndValidateExerciseTypes,
  validateAndMatchSegmentDraft,
} = await import(validatorUrl)
const { generateSegmentDraftAuto, listAvailableSegmentAiChoices } = await import(
  orchestratorUrl
)
const { AiFriendlyError } = await import(geminiWordHintsUrl)

function makeMockContext() {
  return {
    language: { id: 'lang-ja', code: 'ja', name: 'Bahasa Jepang' },
    unit: {
      id: 'cu-ja-mnn1-b01-2',
      title: 'MNN1 Pelajaran 1 (Bag. 2): Kalimat, Dialog, TB & Review',
      unitNumber: 10,
      description: 'Ulasan Bab 1 Minna no Nihongo 1',
      guidebookText: 'Pola Bab 1: N1 は N2 です, N1 は N2 じゃ ありません, ～ですか, ～も, ～の.',
      levelCode: 'N5',
      levelName: 'JLPT N5 - Pemula',
      levelSortOrder: 1,
    },
    section: {
      id: 'sec-ja-mnn1-b01-rev',
      title: 'Review & Remember Bab 1',
      description: 'Ringkasan Bab 1',
      nodeType: 'star',
    },
    topic: {
      id: 'top-ja-mnn1-b01-rev-1',
      title: 'Ulasan Kosakata & Ref Bab 1',
      subtitle: null,
      exerciseTypes: ['match_pairs', 'multiple_choice'],
    },
    siblingTopics: [
      {
        id: 'top-ja-mnn1-b01-rev-1',
        title: 'Ulasan Kosakata & Ref Bab 1',
        exerciseTypes: ['match_pairs', 'multiple_choice'],
        materialCount: 3,
      },
    ],
    existingMaterials: [
      {
        id: 'tm-1',
        expression: 'せんせい（先生）',
        contentType: 'word',
        reading: 'せんせい / sensei',
        meaning: 'Guru, dosen',
        wordId: 'hw-ja-mnn1-b01-08',
        sentenceId: null,
        isActive: true,
      },
    ],
    detectedChapter: { book: 1, chapter: 1, categoryHint: 'MNN1 Bab 01' },
    bankWords: [
      {
        id: 'hw-ja-mnn1-b01-01',
        word: 'わたし',
        kanji: '私',
        furigana: '私[わたし]',
        romaji: 'watashi',
        meaningId: 'Saya',
        category: 'MNN1 Bab 01',
        script: 'hiragana',
        level: 1,
      },
      {
        id: 'hw-ja-mnn1-b01-09',
        word: 'がくせい',
        kanji: '学生',
        furigana: '学生[がくせい]',
        romaji: 'gakusei',
        meaningId: 'Mahasiswa, pelajar',
        category: 'MNN1 Bab 01',
        script: 'hiragana',
        level: 1,
      },
    ],
    bankSentences: [
      {
        id: 'rs-ja-mnn1-b01-07',
        sentence: 'わたしは マイク・ミラーです。',
        kanjiSentence: '私は マイク・ミラーです。',
        furigana: '私[わたし]は マイク・ミラーです。',
        romaji: 'watashi wa Maiku Miraa desu',
        meaningId: 'Saya Mike Miller.',
        script: 'campuran',
        level: 1,
      },
    ],
  }
}

test('detectMnnChapter detects book & chapter from IDs and titles cleanly', () => {
  assert.deepEqual(detectMnnChapter(['top-ja-mnn1-b01-rev-1']), {
    book: 1,
    chapter: 1,
    categoryHint: 'MNN1 Bab 01',
  })
  assert.deepEqual(detectMnnChapter(['MNN 2 Pelajaran 26: Bentuk N desu']), {
    book: 2,
    chapter: 26,
    categoryHint: 'MNN2 Bab 26',
  })
  assert.equal(detectMnnChapter(['Pengenalan Hiragana Dasar']), null)
})

test('sanitizeSegmentAudioText strips brackets, waves, Roman numerals, circled numbers, and parentheticals', () => {
  const res = sanitizeSegmentAudioText(
    '① Ⅰ わたし[わたし]（私） ～は がくせい(pelajar) です〜',
    'わたし は がくせい です',
  )
  assert.equal(res.cleaned, 'わたし は がくせい です')
  assert.equal(res.wasModified, true)
  assert.equal(res.isEmpty, false)

  const cleanRes = sanitizeSegmentAudioText('がくせい', 'がくせい')
  assert.equal(cleanRes.cleaned, 'がくせい')
  assert.equal(cleanRes.wasModified, false)
})

test('leaksAnswer catches romaji/kana spoilers without false-positiving Indonesian prose', () => {
  assert.equal(leaksAnswer('Saya (watashi)', ['わたし', 'watashi']), true)
  assert.equal(leaksAnswer('Mahasiswa — がくせい', ['がくせい', 'gakusei']), true)
  assert.equal(leaksAnswer('Ya, saya mahasiswa di universitas', ['がくせい', 'gakusei']), false)
  // Short 2-char Japanese reading should not false-positive on normal Indonesian word "ya" for non-character
  assert.equal(leaksAnswer('Ya, benar sekali', ['はい', 'ya']), false)
  // Character item SHOULD catch single/short romaji leak
  assert.equal(leaksAnswer('Huruf ka', ['か', 'ka'], { isCharacter: true }), true)
})

test('filterAndValidateExerciseTypes drops unknown modes and incompatible writing_canvas', () => {
  const wordOnlyDrafts = [
    {
      tempId: 'draft-1',
      selected: true,
      status: 'bank_fk',
      wordId: 'hw-1',
      sentenceId: null,
      expression: 'がくせい',
      kanjiForm: '学生',
      furigana: '学生[がくせい]',
      contentType: 'word',
      reading: 'gakusei',
      meaning: 'Mahasiswa',
      exampleNote: 'Kata benda',
      audioUrl: null,
      audioText: 'がくせい',
      warnings: [],
    },
  ]

  const res = filterAndValidateExerciseTypes(
    ['multiple_choice', 'roleplay_invalid', 'writing_canvas', 'match_pairs', 'speaking_free'],
    wordOnlyDrafts,
    ['multiple_choice'],
  )
  assert.deepEqual(res.exerciseTypes, ['multiple_choice', 'match_pairs'])
  assert.ok(res.droppedExerciseTypes.includes('roleplay_invalid'))
  assert.ok(res.droppedExerciseTypes.includes('speaking_free'))
  assert.ok(res.droppedExerciseTypes.includes('writing_canvas'))
})

test('validateAndMatchSegmentDraft binds FK wordId/sentenceId, flags duplicates & spoilers, and computes diff', () => {
  const ctx = makeMockContext()
  const validated = validateAndMatchSegmentDraft({
    context: ctx,
    rawOutput: {
      rationale: 'Ulasan Bab 1 terstruktur.',
      exerciseTypes: ['match_pairs', 'word_bank', 'listening', 'bogus_mode'],
      materials: [
        {
          expression: 'わたし（私）',
          contentType: 'word',
          reading: 'watashi',
          meaning: 'Saya',
          exampleNote: 'Kata ganti orang pertama',
          audioText: 'わたし',
        },
        {
          expression: 'わたし は マイク・ミラー です。',
          contentType: 'sentence',
          reading: 'watashi wa Maiku Miraa desu',
          meaning: 'Saya Mike Miller.',
          exampleNote: 'Kalimat perkenalan',
          audioText: 'わたしは マイク・ミラーです。',
        },
        {
          // Duplicate of existing material `せんせい（先生）`
          expression: 'せんせい',
          contentType: 'word',
          reading: 'sensei',
          meaning: 'Guru',
          exampleNote: 'Profesi',
          audioText: 'せんせい',
        },
        {
          // Duplicate inside the same draft + spoiler in meaning
          expression: 'わたし',
          contentType: 'word',
          reading: 'watashi',
          meaning: 'Saya (watashi)',
          exampleNote: 'Kata ganti',
          audioText: 'わたし[watashi]',
        },
        {
          // Brand new clean material not in bank
          expression: 'かいしゃいん',
          kanjiForm: '会社員',
          furigana: '会社員[かいしゃいん]',
          contentType: 'word',
          reading: 'kaishain',
          meaning: 'Pegawai perusahaan',
          exampleNote: 'Kata benda profesi',
          audioText: 'かいしゃいん',
        },
      ],
    },
  })

  assert.equal(validated.drafts.length, 5)

  // 1. Matched HiraganaWord FK via parenthetical normalization + enriched Kanji/Furigana
  assert.equal(validated.drafts[0].wordId, 'hw-ja-mnn1-b01-01')
  assert.equal(validated.drafts[0].status, 'bank_fk')
  assert.equal(validated.drafts[0].kanjiForm, '私')
  assert.equal(validated.drafts[0].furigana, '私[わたし]')

  // 2. Matched ReadingSentence FK despite extra spaces
  assert.equal(validated.drafts[1].sentenceId, 'rs-ja-mnn1-b01-07')
  assert.equal(validated.drafts[1].status, 'bank_fk')

  // 3. Duplicate against existingMaterials flagged needs_check
  assert.equal(validated.drafts[2].status, 'needs_check')
  assert.ok(validated.drafts[2].warnings.some((w) => w.code === 'duplicate_existing'))

  // 4. Duplicate in draft + spoiler + cleaned audio -> unselected by default
  assert.equal(validated.drafts[3].selected, false)
  assert.equal(validated.drafts[3].status, 'needs_check')
  assert.equal(validated.drafts[3].audioText, 'わたし')
  assert.ok(validated.drafts[3].warnings.some((w) => w.code === 'duplicate_in_draft'))
  assert.ok(validated.drafts[3].warnings.some((w) => w.code === 'spoiler_in_meaning'))
  assert.ok(validated.drafts[3].warnings.some((w) => w.code === 'audio_cleaned'))

  // 5. Clean new item
  assert.equal(validated.drafts[4].status, 'new')
  assert.equal(validated.drafts[4].wordId, null)

  // Exercise filter & diff summary
  assert.deepEqual(validated.exerciseTypes, ['match_pairs', 'word_bank', 'listening'])
  assert.deepEqual(validated.droppedExerciseTypes, ['bogus_mode'])
  assert.equal(validated.diff.existingCount, 1)
  assert.equal(validated.diff.draftCount, 5)
  assert.equal(validated.diff.bankFkCount, 2)
  assert.equal(validated.diff.newCount, 1)
  assert.equal(validated.diff.needsCheckCount, 2)
  assert.deepEqual(validated.diff.addedExerciseTypes, ['word_bank', 'listening'])
  assert.deepEqual(validated.diff.removedExerciseTypes, ['multiple_choice'])
})

test('buildSegmentAiPrompt enforces chapter lock, clamps targetCount, and embeds official exercise keys', () => {
  const ctx = makeMockContext()
  const built = buildSegmentAiPrompt({
    context: ctx,
    targetCount: 99,
    mixPreference: 'vocab_focus',
    customInstruction: 'Fokus profesi & negara.',
  })
  assert.equal(built.targetCount, 20)
  assert.match(built.systemPrompt, /Minna no Nihongo Buku 1 Bab 1/)
  assert.match(built.systemPrompt, /"word_bank"/)
  assert.match(built.systemPrompt, /"match_pairs"/)
  assert.match(built.userPayloadJson, /Fokus profesi & negara\./)
})

test('generateSegmentDraftAuto falls back from Gemini 429 to OpenRouter 200 cleanly', async () => {
  const prevGoogle = process.env.GOOGLE_API_KEY
  const prevOpenRouter = process.env.OPENROUTER_API_KEY
  const prevFetch = globalThis.fetch

  process.env.GOOGLE_API_KEY = 'test-google-key'
  process.env.OPENROUTER_API_KEY = 'test-or-key'

  const calls = []
  globalThis.fetch = async (url) => {
    const urlStr = String(url)
    calls.push(urlStr)
    if (urlStr.includes('generativelanguage.googleapis.com')) {
      return new Response(JSON.stringify({ error: { code: 429 } }), { status: 429 })
    }
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                rationale: 'Dari OpenRouter fallback',
                exerciseTypes: ['multiple_choice'],
                materials: [
                  {
                    expression: 'がくせい',
                    contentType: 'word',
                    reading: 'gakusei',
                    meaning: 'Mahasiswa',
                    exampleNote: 'Kata benda',
                    audioText: 'がくせい',
                  },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  try {
    const choices = listAvailableSegmentAiChoices()
    assert.ok(choices.some((c) => c.id === 'auto'))
    assert.ok(choices.some((c) => c.provider === 'google'))
    assert.ok(choices.some((c) => c.provider === 'openrouter'))

    const res = await generateSegmentDraftAuto({
      providerChoiceId: 'auto',
      systemPrompt: 'sys',
      userPayloadJson: '{}',
    })
    assert.equal(res.usedFallback, true)
    assert.ok(res.providerUsed.startsWith('openrouter:'))
    assert.equal(res.parsed.materials.length, 1)
    assert.ok(calls.some((u) => u.includes('generativelanguage.googleapis.com')))
    assert.ok(calls.some((u) => u.includes('openrouter.ai')))
  } finally {
    globalThis.fetch = prevFetch
    if (prevGoogle === undefined) delete process.env.GOOGLE_API_KEY
    else process.env.GOOGLE_API_KEY = prevGoogle
    if (prevOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prevOpenRouter
  }
})

test('generateSegmentDraftAuto throws friendly AiFriendlyError without HTTP codes when all providers fail', async () => {
  const prevGoogle = process.env.GOOGLE_API_KEY
  const prevOpenRouter = process.env.OPENROUTER_API_KEY
  const prevFetch = globalThis.fetch

  process.env.GOOGLE_API_KEY = 'test-google-key'
  delete process.env.OPENROUTER_API_KEY

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: { code: 429 } }), { status: 429 })

  try {
    await assert.rejects(
      () =>
        generateSegmentDraftAuto({
          providerChoiceId: 'auto',
          systemPrompt: 'sys',
          userPayloadJson: '{}',
        }),
      (err) => {
        assert.ok(err instanceof AiFriendlyError)
        assert.equal(err.rateLimited, true)
        assert.equal(err.statusCode, 429)
        assert.ok(!/HTTP\s*429/i.test(err.message))
        return true
      },
    )
  } finally {
    globalThis.fetch = prevFetch
    if (prevGoogle === undefined) delete process.env.GOOGLE_API_KEY
    else process.env.GOOGLE_API_KEY = prevGoogle
    if (prevOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prevOpenRouter
  }
})
