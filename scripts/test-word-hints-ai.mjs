import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

async function loadTsModule(relPath, extraReplacements = []) {
  const fullPath = path.join(ROOT, relPath)
  const raw = fs.readFileSync(fullPath, 'utf8')
  let js = stripTypeScriptTypes(raw, { mode: 'transform' })
  for (const [pattern, replacement] of extraReplacements) {
    js = js.replace(pattern, replacement)
  }
  const encoded = Buffer.from(js, 'utf8').toString('base64')
  return import(`data:text/javascript;base64,${encoded}`)
}

const schemaSource = fs.readFileSync(path.join(ROOT, 'src/lib/wordHintsSchema.ts'), 'utf8')
const schemaJs = stripTypeScriptTypes(schemaSource, { mode: 'transform' })
const schemaUrl = `data:text/javascript;base64,${Buffer.from(schemaJs, 'utf8').toString('base64')}`

const { readWordHints, sanitizeWordHints } = await import(schemaUrl)
const {
  OPENROUTER_FREE_MODELS,
  generateWordHintsWithOpenRouter,
  getOpenRouterApiKey,
  normalizeFuriganaOkurigana,
} = await loadTsModule('src/lib/openRouterWordHints.ts', [
  ["from './wordHintsSchema'", `from '${schemaUrl}'`],
])

function loadDotEnvIfNeeded() {
  for (const file of ['.env.local', '.env']) {
    const p = path.join(ROOT, file)
    if (!fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
      if (!m) continue
      const key = m[1]
      if (process.env[key]) continue
      let val = m[2].trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      process.env[key] = val
    }
  }
}

const SAMPLE_DB_WORDS = [
  {
    word: 'あさ',
    kanji: '朝',
    furigana: 'あさ',
    romaji: 'asa',
    meaningId: 'Pagi',
    wordType: 'Kata Benda',
    category: 'Waktu',
  },
  {
    word: 'ごはん',
    kanji: null,
    furigana: null,
    romaji: 'gohan',
    meaningId: 'Nasi / Makanan; Nasi, makanan',
    wordType: 'Kata Benda',
    category: 'Makanan',
  },
  {
    word: 'たべます',
    kanji: '食べます',
    furigana: '食[た]べます',
    romaji: 'tabemasu',
    meaningId: 'Makan',
    wordType: 'Kata Kerja',
    category: 'Aktivitas',
  },
]

test('normalizeFuriganaOkurigana strips trailing okurigana outside ruby brackets', () => {
  assert.equal(normalizeFuriganaOkurigana('良い[いい]'), '良[い]い')
  assert.equal(normalizeFuriganaOkurigana('食べます[たべます]'), '食[た]べます')
  assert.equal(normalizeFuriganaOkurigana('新しい[あたらしい]'), '新[あたら]しい')
  assert.equal(
    normalizeFuriganaOkurigana('今日[きょう] は 良い[いい] 天気[てんき] です'),
    '今日[きょう] は 良[い]い 天気[てんき] です',
  )
  assert.equal(normalizeFuriganaOkurigana('学生[がくせい]'), '学生[がくせい]')
})

test('sanitizeWordHints validates entries, strips JP fields for non-JA, and caps at 60', () => {
  assert.equal(sanitizeWordHints(null), null)
  assert.equal(sanitizeWordHints([]), null)
  assert.equal(sanitizeWordHints([{ token: '', meaning: 'kosong' }]), null)

  const ja = sanitizeWordHints(
    [
      {
        token: ' いしゃ ',
        kanji: ' 医者 ',
        furigana: ' いしゃ ',
        romaji: ' i sha ',
        meaning: ' dokter ',
        note: ' Kata benda ',
      },
    ],
    { isJapanese: true },
  )
  assert.deepEqual(ja, [
    {
      token: 'いしゃ',
      kanji: '医者',
      furigana: 'いしゃ',
      romaji: 'i sha',
      meaning: 'dokter',
      note: 'Kata benda',
    },
  ])

  const en = sanitizeWordHints(
    [{ token: 'doctor', kanji: '医者', furigana: 'いしゃ', romaji: 'dok-ter', meaning: 'dokter' }],
    { isJapanese: false },
  )
  assert.deepEqual(en, [{ token: 'doctor', romaji: 'dok-ter', meaning: 'dokter' }])

  const overflow = Array.from({ length: 75 }, (_, i) => ({
    token: `t${i}`,
    meaning: `m${i}`,
  }))
  assert.equal(readWordHints(overflow).length, 60)
})

test('getOpenRouterApiKey reads OPENROUTER_API_KEY cleanly', () => {
  const prevStd = process.env.OPENROUTER_API_KEY
  try {
    delete process.env.OPENROUTER_API_KEY
    assert.equal(getOpenRouterApiKey(), null)

    process.env.OPENROUTER_API_KEY = '  test-std-key  '
    assert.equal(getOpenRouterApiKey(), 'test-std-key')
  } finally {
    if (prevStd === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prevStd
  }
})

test('OPENROUTER_FREE_MODELS only contains free models and excludes decision/toolcall models', () => {
  assert.ok(OPENROUTER_FREE_MODELS.length >= 5)
  for (const m of OPENROUTER_FREE_MODELS) {
    assert.ok(m.id.endsWith(':free'), `Expected :free model, got ${m.id}`)
    assert.ok(!m.id.includes('decider'), `Unexpected decision model: ${m.id}`)
    assert.ok(!m.id.includes('toolcall'), `Unexpected toolcall model: ${m.id}`)
  }
})

test('generateWordHintsWithOpenRouter preserves order, parses fenced JSON, and grounds DB fields', async () => {
  const prevKey = process.env.OPENROUTER_API_KEY
  const prevFetch = globalThis.fetch
  process.env.OPENROUTER_API_KEY = 'mock-key-for-unit-test'
  const calledModels = []

  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    calledModels.push(body.model)
    assert.equal(body.temperature, 0.1)
    assert.ok(body.messages[1].content.includes('あさ ごはん を たべます'))
    assert.ok(body.messages[1].content.includes('Makan sarapan pagi'))

    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                'Analisis singkat selesai.\n```json\n' +
                JSON.stringify({
                  kanjiSentence: '朝 ごはん を 食べます',
                  furigana: '朝[あさ] ごはん を 食[た]べます',
                  hints: [
                    { token: 'あさ', kanji: null, romaji: '', meaning: 'Pagi', note: '' },
                    { token: 'ごはん', kanji: 'ご飯', romaji: 'gohan', meaning: 'nasi / makanan', note: 'Kata benda' },
                    { token: 'を', kanji: null, romaji: 'o', meaning: 'partikel objek', note: 'Partikel' },
                    { token: 'たべます', kanji: null, romaji: 'tabemasu', meaning: 'makan', note: '' },
                  ],
                }) +
                '\n```',
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  try {
    const res = await generateWordHintsWithOpenRouter({
      sourceText: 'あさ ごはん を たべます',
      meaningContext: 'Makan sarapan pagi',
      languageCode: 'ja',
      languageName: 'Bahasa Jepang',
      dbWords: SAMPLE_DB_WORDS,
      requestedModel: 'google/gemma-4-26b-a4b-it:free',
    })

    assert.equal(calledModels.length, 1)
    assert.equal(res.modelUsed, 'google/gemma-4-26b-a4b-it:free')
    assert.equal(res.kanjiSentence, '朝 ごはん を 食べます')
    assert.equal(res.furigana, '朝[あさ] ごはん を 食[た]べます')
    assert.equal(res.dbMatched, 3)
    assert.equal(res.aiGenerated, 1)
    assert.deepEqual(
      res.hints.map((h) => h.token),
      ['あさ', 'ごはん', 'を', 'たべます'],
    )
    // DB kanji & romaji fill blanks cleanly
    assert.equal(res.hints[0].kanji, '朝')
    assert.equal(res.hints[0].romaji, 'asa')
    assert.equal(res.hints[0].note, 'Kata Benda')
    // AI kanji kept when DB has null kanji
    assert.equal(res.hints[1].kanji, 'ご飯')
    // AI particle preserved
    assert.equal(res.hints[2].romaji, 'o')
    assert.equal(res.hints[2].meaning, 'partikel objek')
    // DB kanji & furigana preserved on conjugated verb
    assert.equal(res.hints[3].kanji, '食べます')
    assert.equal(res.hints[3].furigana, '食[た]べます')
  } finally {
    globalThis.fetch = prevFetch
    if (prevKey === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prevKey
  }
})

test('generateWordHintsWithOpenRouter falls back automatically on 429 and invalid JSON', async () => {
  const prevKey = process.env.OPENROUTER_API_KEY
  const prevFetch = globalThis.fetch
  process.env.OPENROUTER_API_KEY = 'mock-key-for-unit-test'
  const attempts = []

  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    attempts.push(body.model)
    if (attempts.length === 1) {
      return new Response('rate limited', { status: 429 })
    }
    if (attempts.length === 2) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'bukan json valid' } }] }),
        { status: 200 },
      )
    }
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                hints: [
                  { token: 'いしゃ', kanji: '医者', romaji: 'isha', meaning: 'dokter', note: 'Kata benda' },
                  { token: 'です', kanji: null, romaji: 'desu', meaning: 'adalah (sopan)', note: 'Kopula' },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    )
  }

  try {
    const res = await generateWordHintsWithOpenRouter({
      sourceText: 'いしゃ です',
      meaningContext: 'Dia dokter',
      languageCode: 'ja',
      languageName: 'Bahasa Jepang',
      dbWords: [],
    })

    assert.equal(attempts.length, 3)
    assert.equal(res.modelUsed, attempts[2])
    assert.equal(res.hints.length, 2)
    assert.equal(res.hints[0].kanji, '医者')
  } finally {
    globalThis.fetch = prevFetch
    if (prevKey === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prevKey
  }
})

test('generateWordHintsWithOpenRouter throws clear error when API key is missing', async () => {
  const prevStd = process.env.OPENROUTER_API_KEY
  try {
    delete process.env.OPENROUTER_API_KEY
    await assert.rejects(
      () =>
        generateWordHintsWithOpenRouter({
          sourceText: 'いしゃ です',
          languageCode: 'ja',
          languageName: 'Bahasa Jepang',
          dbWords: [],
        }),
      /API key OpenRouter belum terpasang/,
    )
  } finally {
    if (prevStd === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prevStd
  }
})

if (process.argv.includes('--live')) {
  test('LIVE smoke test against OpenRouter using .env.local', async () => {
    loadDotEnvIfNeeded()
    const key = getOpenRouterApiKey()
    assert.ok(key, 'OPENROUTER_API_KEY must be set for --live test')

    const res = await generateWordHintsWithOpenRouter({
      sourceText: 'あさ ごはん を たべます',
      meaningContext: 'Makan sarapan pagi',
      languageCode: 'ja',
      languageName: 'Bahasa Jepang',
      dbWords: SAMPLE_DB_WORDS,
    })

    console.log('\n[LIVE OpenRouter Smoke Test]')
    console.log('Model used:', res.modelUsed)
    console.log('Stats:', { total: res.hints.length, dbMatched: res.dbMatched, aiGenerated: res.aiGenerated })
    console.log('Hints:', JSON.stringify(res.hints, null, 2))

    assert.ok(res.hints.length >= 3)
    assert.equal(res.hints[0].token, 'あさ')
    assert.equal(res.hints[res.hints.length - 1].token, 'たべます')
  })
}
