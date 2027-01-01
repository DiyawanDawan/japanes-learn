import type { WordHintEntry } from '@/types/curriculum'
import {
  buildSystemPrompt,
  cleanMeaningText,
  containsKanji,
  extractJsonObject,
  generateWordHintsWithOpenRouter,
  getOpenRouterApiKey,
  normalizeFuriganaOkurigana,
  stripRubyBrackets,
  type AiSplitResult,
  type DbWordCandidate,
} from './openRouterWordHints'
import { sanitizeWordHints } from './wordHintsSchema'

export interface AiModelChoice {
  id: string
  label: string
  provider: 'auto' | 'google' | 'openrouter'
  model?: string
}

export const AI_MODEL_CHOICES: AiModelChoice[] = [
  { id: 'auto', label: 'Otomatis (Disarankan)', provider: 'auto' },
  {
    id: 'google:gemini-3.5-flash-lite',
    label: 'Google • Gemini 3.5 Lite',
    provider: 'google',
    model: 'gemini-3.5-flash-lite',
  },
  {
    id: 'google:gemini-3.1-flash-lite',
    label: 'Google • Gemini 3.1 Lite (Cepat)',
    provider: 'google',
    model: 'gemini-3.1-flash-lite',
  },
  {
    id: 'google:gemini-flash-lite-latest',
    label: 'Google • Gemini Lite Terbaru',
    provider: 'google',
    model: 'gemini-flash-lite-latest',
  },
  {
    id: 'openrouter:nvidia/nemotron-3-ultra-550b-a55b:free',
    label: 'Alternatif • Nemotron 3 Ultra',
    provider: 'openrouter',
    model: 'nvidia/nemotron-3-ultra-550b-a55b:free',
  },
  {
    id: 'openrouter:google/gemma-4-26b-a4b-it:free',
    label: 'Alternatif • Gemma 4',
    provider: 'openrouter',
    model: 'google/gemma-4-26b-a4b-it:free',
  },
]

const GOOGLE_MODEL_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
]

export class AiFriendlyError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly rateLimited: boolean = false,
  ) {
    super(message)
    this.name = 'AiFriendlyError'
  }
}

export function getGoogleApiKey(): string | null {
  const raw =
    process.env.GOOGLE_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    ''
  return raw || null
}

function groundHintsWithDb(
  sanitized: WordHintEntry[],
  dbWords: DbWordCandidate[],
  isJapanese: boolean,
): { merged: WordHintEntry[]; dbMatched: number } {
  const dbLookup = new Map<string, DbWordCandidate>()
  for (const w of dbWords) {
    const wk = w.word.trim().toLowerCase()
    if (wk && !dbLookup.has(wk)) dbLookup.set(wk, w)
    const kk = w.kanji?.trim().toLowerCase()
    if (kk && !dbLookup.has(kk)) dbLookup.set(kk, w)
  }

  let dbMatched = 0
  const merged = sanitized.map((item) => {
    const tokKey = item.token.trim().toLowerCase()
    const kjKey = item.kanji?.trim().toLowerCase()
    const hit = dbLookup.get(tokKey) ?? (kjKey ? dbLookup.get(kjKey) : undefined)
    if (!hit) return item

    dbMatched += 1
    const next: WordHintEntry = {
      token: item.token.trim(),
      romaji: item.romaji?.trim() || hit.romaji.trim() || undefined,
      meaning: item.meaning.trim() || cleanMeaningText(hit.meaningId),
      note: item.note?.trim() || hit.wordType?.trim() || hit.category.trim() || undefined,
    }
    if (isJapanese) {
      const kanjiVal = hit.kanji?.trim() || item.kanji?.trim() || ''
      const rawFuriVal = hit.furigana?.trim() || item.furigana?.trim() || ''
      const furiVal = rawFuriVal ? normalizeFuriganaOkurigana(rawFuriVal) : ''
      if (kanjiVal) next.kanji = kanjiVal
      if (furiVal) next.furigana = furiVal
    }
    return next
  })

  return { merged, dbMatched }
}

async function callGoogleGemini(params: {
  models: string[]
  sourceText: string
  kanjiSourceText?: string
  meaningContext?: string
  languageCode: string
  languageName: string
  dbWords: DbWordCandidate[]
}): Promise<{ result: AiSplitResult; hitRateLimit: boolean }> {
  const apiKey = getGoogleApiKey()
  if (!apiKey) {
    return { result: null as unknown as AiSplitResult, hitRateLimit: false }
  }

  const isJapanese = params.languageCode.toLowerCase() === 'ja'
  const compactDbWords = params.dbWords.slice(0, 100).map((w) => ({
    word: w.word,
    ...(isJapanese && w.kanji ? { kanji: w.kanji } : {}),
    ...(isJapanese && w.furigana ? { furigana: w.furigana } : {}),
    romaji: w.romaji,
    meaning: cleanMeaningText(w.meaningId),
    type: w.wordType || w.category,
  }))

  const userPayload = JSON.stringify({
    sourceText: params.sourceText.trim(),
    ...(isJapanese && params.kanjiSourceText?.trim()
      ? { kanjiSourceText: params.kanjiSourceText.trim() }
      : {}),
    ...(params.meaningContext?.trim()
      ? { meaningContext: params.meaningContext.trim() }
      : {}),
    dbWords: compactDbWords,
  })

  let hitRateLimit = false
  const systemText = buildSystemPrompt(isJapanese, params.languageName)

  for (const model of params.models) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 16_000)

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents: [{ role: 'user', parts: [{ text: userPayload }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
          signal: controller.signal,
        },
      )

      if (!response.ok) {
        if (response.status === 429 || response.status === 503) {
          hitRateLimit = true
        }
        continue
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> }
        }>
      }
      const textContent =
        json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') || ''

      const parsedObj = extractJsonObject(textContent)
      const sanitized = sanitizeWordHints(parsedObj?.hints, { isJapanese })
      if (!sanitized || sanitized.length === 0) continue

      const { merged, dbMatched } = groundHintsWithDb(
        sanitized,
        params.dbWords,
        isJapanese,
      )

      const spacedSentence =
        typeof parsedObj?.spacedSentence === 'string' &&
        parsedObj.spacedSentence.trim()
          ? parsedObj.spacedSentence.trim().slice(0, 300)
          : merged.length >= 2
            ? merged.map((h) => h.token.trim()).join(' ')
            : null
      const rawKanjiSentence =
        isJapanese &&
        typeof parsedObj?.kanjiSentence === 'string' &&
        parsedObj.kanjiSentence.trim()
          ? stripRubyBrackets(parsedObj.kanjiSentence.trim()).slice(0, 300)
          : ''
      const kanjiSentence =
        rawKanjiSentence && containsKanji(rawKanjiSentence)
          ? rawKanjiSentence
          : null
      const rawFurigana =
        isJapanese &&
        kanjiSentence &&
        typeof parsedObj?.furigana === 'string' &&
        parsedObj.furigana.trim()
          ? normalizeFuriganaOkurigana(parsedObj.furigana.trim()).slice(0, 500)
          : ''
      const furigana =
        rawFurigana && containsKanji(rawFurigana) ? rawFurigana : null

      return {
        result: {
          hints: merged,
          spacedSentence,
          kanjiSentence,
          furigana,
          modelUsed: `google:${model}`,
          dbMatched,
          aiGenerated: Math.max(0, merged.length - dbMatched),
        },
        hitRateLimit,
      }
    } catch {
      // Try next candidate cleanly
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return { result: null as unknown as AiSplitResult, hitRateLimit }
}

/**
 * Generates word hints, spaced sentence, Kanji, and Furigana using either the
 * selected Google Gemini / OpenRouter choice or automatic fallback ordering.
 * Never exposes technical HTTP/limit errors directly to admins.
 */
export async function generateWordHintsAuto(params: {
  sourceText: string
  kanjiSourceText?: string
  meaningContext?: string
  languageCode: string
  languageName: string
  dbWords: DbWordCandidate[]
  selectedChoiceId?: string
  referer?: string
}): Promise<AiSplitResult & { usedFallback: boolean }> {
  const hasGoogle = Boolean(getGoogleApiKey())
  const hasOpenRouter = Boolean(getOpenRouterApiKey())

  if (!hasGoogle && !hasOpenRouter) {
    throw new AiFriendlyError(
      'Layanan bantuan otomatis belum diaktifkan. Silakan gunakan tombol "Isi dari Kamus Kosakata" atau isi secara manual.',
      503,
      false,
    )
  }

  const choice =
    AI_MODEL_CHOICES.find((c) => c.id === params.selectedChoiceId) ??
    AI_MODEL_CHOICES[0]

  let anyRateLimit = false

  // 1. Selected specific Google model first (or auto Google order)
  if (choice.provider === 'google' && choice.model && hasGoogle) {
    const primaryOrder = [
      choice.model,
      ...GOOGLE_MODEL_ORDER.filter((m) => m !== choice.model),
    ]
    const googleTry = await callGoogleGemini({
      models: primaryOrder,
      sourceText: params.sourceText,
      kanjiSourceText: params.kanjiSourceText,
      meaningContext: params.meaningContext,
      languageCode: params.languageCode,
      languageName: params.languageName,
      dbWords: params.dbWords,
    })
    if (googleTry.result) {
      return {
        ...googleTry.result,
        usedFallback: googleTry.result.modelUsed !== `google:${choice.model}`,
      }
    }
    anyRateLimit = anyRateLimit || googleTry.hitRateLimit
  } else if (choice.provider === 'auto' && hasGoogle) {
    const googleTry = await callGoogleGemini({
      models: GOOGLE_MODEL_ORDER,
      sourceText: params.sourceText,
      kanjiSourceText: params.kanjiSourceText,
      meaningContext: params.meaningContext,
      languageCode: params.languageCode,
      languageName: params.languageName,
      dbWords: params.dbWords,
    })
    if (googleTry.result) {
      return { ...googleTry.result, usedFallback: false }
    }
    anyRateLimit = anyRateLimit || googleTry.hitRateLimit
  }

  // 2. OpenRouter (either selected directly or fallback after Google)
  if (hasOpenRouter) {
    try {
      const orResult = await generateWordHintsWithOpenRouter({
        sourceText: params.sourceText,
        kanjiSourceText: params.kanjiSourceText,
        meaningContext: params.meaningContext,
        languageCode: params.languageCode,
        languageName: params.languageName,
        dbWords: params.dbWords,
        requestedModel: choice.provider === 'openrouter' ? choice.model : undefined,
        referer: params.referer,
      })
      const usedFallback =
        choice.provider === 'google' ||
        (choice.provider === 'openrouter' &&
          choice.model !== undefined &&
          orResult.modelUsed !== choice.model)
      return { ...orResult, usedFallback }
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : ''
      if (/\b(429|503|rate|quota|sibuk)\b/i.test(raw)) {
        anyRateLimit = true
      }
    }
  }

  // 3. Final fallback: if user selected OpenRouter and it failed, try Google!
  if (choice.provider === 'openrouter' && hasGoogle) {
    const googleTry = await callGoogleGemini({
      models: GOOGLE_MODEL_ORDER,
      sourceText: params.sourceText,
      kanjiSourceText: params.kanjiSourceText,
      meaningContext: params.meaningContext,
      languageCode: params.languageCode,
      languageName: params.languageName,
      dbWords: params.dbWords,
    })
    if (googleTry.result) {
      return { ...googleTry.result, usedFallback: true }
    }
    anyRateLimit = anyRateLimit || googleTry.hitRateLimit
  }

  throw new AiFriendlyError(
    anyRateLimit
      ? 'Layanan bantuan otomatis sedang ramai atau batas pemakaian sementara telah tercapai. Silakan tunggu sebentar, pilih pilihan lain di samping tombol, atau gunakan "Isi dari Kamus Kosakata".'
      : 'Layanan bantuan otomatis belum bisa menjawab saat ini. Silakan coba lagi sebentar lagi atau gunakan "Isi dari Kamus Kosakata".',
    anyRateLimit ? 429 : 503,
    anyRateLimit,
  )
}

export interface WordKanjiBatchInput {
  id: string
  word: string
  romaji?: string | null
  meaningId?: string | null
}

export interface WordKanjiSuggestion {
  id: string
  word: string
  kanji: string | null
  furigana: string | null
}

function buildWordKanjiSystemPrompt(): string {
  return [
    'Kamu adalah ahli Bahasa Jepang (JLPT N5–N1) untuk aplikasi belajar berbahasa Indonesia.',
    'Tugasmu: untuk setiap kosakata Jepang dalam array `items`, tentukan bentuk Kanji yang paling lazim dan format Furigana-nya.',
    'ATURAN WAJIB:',
    '1. Kembalikan item untuk SETIAP `id` yang diberikan dengan `id` sama persis.',
    '2. `kanji`: tulis bentuk kanji alami/lazim sesuai arti (`meaningId`). Jika kata berupa Katakana serapan (contoh: スマホ, パン, コーヒー) atau kata kana murni yang jarang ditulis kanji, WAJIB isi `null`.',
    '3. `furigana`: format bracket ruby HANYA pada bagian Kanji; JANGAN masukkan okurigana (hiragana ekor) ke dalam bracket!',
    '   - Contoh BENAR: ねこ → kanji "猫", furigana "猫[ねこ]"',
    '   - Contoh BENAR: みず → kanji "水", furigana "水[みず]"',
    '   - Contoh BENAR: たべる → kanji "食べる", furigana "食[た]べる"',
    '   - Contoh BENAR: あたらしい → kanji "新しい", furigana "新[あたら]しい"',
    '   - Contoh BENAR: いい → kanji "良い", furigana "良[い]い"',
    '   - Contoh BENAR: スマホ → kanji null, furigana null',
    '   - Contoh SALAH: "良い[いい]", "食べる[たべる]", "スマホ[すまほ]"',
    '4. Jika `kanji` null, WAJIB isi `furigana` null.',
    '5. Kembalikan HANYA JSON valid tanpa teks tambahan, dengan format:',
    '{"items":[{"id":"...","kanji":"..."|null,"furigana":"..."|null}]}',
  ].join('\n')
}

function parseKanjiSuggestions(
  textContent: string,
  inputs: WordKanjiBatchInput[],
): WordKanjiSuggestion[] | null {
  const parsed = extractJsonObject(textContent)
  const rawItems = parsed?.items
  if (!Array.isArray(rawItems) || rawItems.length === 0) return null

  const byId = new Map<string, { kanji: string | null; furigana: string | null }>()
  for (const row of rawItems) {
    if (!row || typeof row !== 'object') continue
    const rec = row as Record<string, unknown>
    const id = String(rec.id || '').trim()
    if (!id) continue

    const rawKanji =
      typeof rec.kanji === 'string' && rec.kanji.trim()
        ? stripRubyBrackets(rec.kanji.trim()).slice(0, 120)
        : ''
    const kanji = rawKanji && containsKanji(rawKanji) ? rawKanji : null

    const rawFuri =
      kanji && typeof rec.furigana === 'string' && rec.furigana.trim()
        ? normalizeFuriganaOkurigana(rec.furigana.trim()).slice(0, 200)
        : ''
    const furigana = rawFuri && containsKanji(rawFuri) ? rawFuri : null

    byId.set(id, { kanji, furigana })
  }

  if (byId.size === 0) return null
  return inputs.map((item) => {
    const hit = byId.get(item.id)
    return {
      id: item.id,
      word: item.word,
      kanji: hit?.kanji ?? null,
      furigana: hit?.furigana ?? null,
    }
  })
}

async function callGoogleKanjiBatch(
  models: string[],
  inputs: WordKanjiBatchInput[],
): Promise<{ result: WordKanjiSuggestion[] | null; modelUsed: string | null; hitRateLimit: boolean }> {
  const apiKey = getGoogleApiKey()
  if (!apiKey) return { result: null, modelUsed: null, hitRateLimit: false }

  const systemText = buildWordKanjiSystemPrompt()
  const userText = JSON.stringify({
    items: inputs.map((it) => ({
      id: it.id,
      word: it.word.trim(),
      ...(it.romaji?.trim() ? { romaji: it.romaji.trim() } : {}),
      ...(it.meaningId?.trim() ? { meaningId: it.meaningId.trim() } : {}),
    })),
  })

  let hitRateLimit = false
  for (const model of models) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 18_000)
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents: [{ role: 'user', parts: [{ text: userText }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
          signal: controller.signal,
        },
      )
      if (!response.ok) {
        if (response.status === 429 || response.status === 503) hitRateLimit = true
        continue
      }
      const json = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const textContent =
        json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') || ''
      const parsed = parseKanjiSuggestions(textContent, inputs)
      if (parsed) {
        return { result: parsed, modelUsed: `google:${model}`, hitRateLimit }
      }
    } catch {
      // try next model
    } finally {
      clearTimeout(timeoutId)
    }
  }
  return { result: null, modelUsed: null, hitRateLimit }
}

async function callOpenRouterKanjiBatch(
  models: string[],
  inputs: WordKanjiBatchInput[],
  referer?: string,
): Promise<{ result: WordKanjiSuggestion[] | null; modelUsed: string | null; hitRateLimit: boolean }> {
  const apiKey = getOpenRouterApiKey()
  if (!apiKey) return { result: null, modelUsed: null, hitRateLimit: false }

  const systemText = buildWordKanjiSystemPrompt()
  const userText = JSON.stringify({
    items: inputs.map((it) => ({
      id: it.id,
      word: it.word.trim(),
      ...(it.romaji?.trim() ? { romaji: it.romaji.trim() } : {}),
      ...(it.meaningId?.trim() ? { meaningId: it.meaningId.trim() } : {}),
    })),
  })

  let hitRateLimit = false
  for (const model of models.slice(0, 4)) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 25_000)
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': referer || 'https://awannippon.local',
          'X-Title': 'AwanNippon Admin Word Kanji',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 2400,
          messages: [
            { role: 'system', content: systemText },
            { role: 'user', content: userText },
          ],
        }),
        signal: controller.signal,
      })
      if (!response.ok) {
        if (response.status === 429 || response.status === 503) hitRateLimit = true
        continue
      }
      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>
      }
      const rawContent = json.choices?.[0]?.message?.content
      const textContent =
        typeof rawContent === 'string'
          ? rawContent
          : Array.isArray(rawContent)
            ? rawContent.map((part) => part.text ?? '').join('\n')
            : ''
      const parsed = parseKanjiSuggestions(textContent, inputs)
      if (parsed) {
        return { result: parsed, modelUsed: model, hitRateLimit }
      }
    } catch {
      // try next model
    } finally {
      clearTimeout(timeoutId)
    }
  }
  return { result: null, modelUsed: null, hitRateLimit }
}

/**
 * Generates Kanji & Furigana suggestions for a batch of Japanese vocabulary words
 * (1–25 words per call), with automatic provider fallback and friendly errors.
 */
export async function generateWordKanjiBatchAuto(params: {
  items: WordKanjiBatchInput[]
  selectedChoiceId?: string
  referer?: string
}): Promise<{
  items: WordKanjiSuggestion[]
  modelUsed: string
  usedFallback: boolean
}> {
  const hasGoogle = Boolean(getGoogleApiKey())
  const hasOpenRouter = Boolean(getOpenRouterApiKey())

  if (!hasGoogle && !hasOpenRouter) {
    throw new AiFriendlyError(
      'Layanan bantuan otomatis belum diaktifkan. Silakan isi Kanji dan Furigana secara manual.',
      503,
      false,
    )
  }

  const choice =
    AI_MODEL_CHOICES.find((c) => c.id === params.selectedChoiceId) ??
    AI_MODEL_CHOICES[0]

  const googleOrder =
    choice.provider === 'google' && choice.model
      ? [choice.model, ...GOOGLE_MODEL_ORDER.filter((m) => m !== choice.model)]
      : GOOGLE_MODEL_ORDER

  const openRouterDefault = [
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
  ]
  const orOrder =
    choice.provider === 'openrouter' && choice.model
      ? [choice.model, ...openRouterDefault.filter((m) => m !== choice.model)]
      : openRouterDefault

  let anyRateLimit = false

  if ((choice.provider === 'auto' || choice.provider === 'google') && hasGoogle) {
    const g = await callGoogleKanjiBatch(googleOrder, params.items)
    if (g.result && g.modelUsed) {
      return {
        items: g.result,
        modelUsed: g.modelUsed,
        usedFallback:
          choice.provider === 'google' && g.modelUsed !== `google:${choice.model}`,
      }
    }
    anyRateLimit = anyRateLimit || g.hitRateLimit
  }

  if (hasOpenRouter) {
    const o = await callOpenRouterKanjiBatch(orOrder, params.items, params.referer)
    if (o.result && o.modelUsed) {
      return {
        items: o.result,
        modelUsed: o.modelUsed,
        usedFallback:
          choice.provider === 'google' ||
          (choice.provider === 'openrouter' && o.modelUsed !== choice.model),
      }
    }
    anyRateLimit = anyRateLimit || o.hitRateLimit
  }

  if (choice.provider === 'openrouter' && hasGoogle) {
    const g = await callGoogleKanjiBatch(googleOrder, params.items)
    if (g.result && g.modelUsed) {
      return { items: g.result, modelUsed: g.modelUsed, usedFallback: true }
    }
    anyRateLimit = anyRateLimit || g.hitRateLimit
  }

  throw new AiFriendlyError(
    anyRateLimit
      ? 'Layanan bantuan otomatis sedang ramai atau batas pemakaian sementara telah tercapai. Silakan tunggu sebentar atau coba pilihan lain.'
      : 'Layanan bantuan otomatis belum bisa menjawab saat ini. Silakan coba lagi sebentar lagi.',
    anyRateLimit ? 429 : 503,
    anyRateLimit,
  )
}
