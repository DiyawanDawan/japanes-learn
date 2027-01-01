import type { WordHintEntry } from '@/types/curriculum'
import { sanitizeWordHints } from './wordHintsSchema'

export interface OpenRouterFreeModelOption {
  id: string
  label: string
}

/**
 * Curated allowlist of free OpenRouter text/multimodal models (excluding
 * decision-only models and toolcall-only constrained models).
 */
export const OPENROUTER_FREE_MODELS: OpenRouterFreeModelOption[] = [
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra 550B (Gratis)' },
  { id: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B A4B (Gratis)' },
  { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL (Gratis)' },
  { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3 (Gratis)' },
  { id: 'particle-ai/particle-1:free', label: 'Particle-1 (Gratis)' },
  { id: 'nvidia/nemotron-3.5-lightning:free', label: 'Nemotron 3.5 Lightning (Gratis)' },
  { id: 'recursive/flint-v1.1:free', label: 'Flint 1.1 (Gratis)' },
  { id: 'prime-intellect/intellect-4:free', label: 'INTELLECT-4 (Gratis)' },
  { id: 'liquid/lfm-3-1.7b:free', label: 'LFM3-1.7B (Gratis)' },
]

const ALLOWED_MODEL_IDS = new Set(OPENROUTER_FREE_MODELS.map((m) => m.id))

export interface DbWordCandidate {
  word: string
  kanji: string | null
  furigana: string | null
  romaji: string
  meaningId: string
  wordType: string | null
  category: string
}

export interface AiSplitResult {
  hints: WordHintEntry[]
  modelUsed: string
  dbMatched: number
  aiGenerated: number
}

export function getOpenRouterApiKey(): string | null {
  const raw = process.env.OPENROUTER_API_KEY?.trim() || ''
  return raw || null
}

function resolveModelOrder(requestedModel?: string): string[] {
  const order: string[] = []
  const req = requestedModel?.trim() || ''
  if (req && ALLOWED_MODEL_IDS.has(req)) {
    order.push(req)
  }
  const envDefault = process.env.OPENROUTER_MODEL?.trim() || ''
  if (envDefault && ALLOWED_MODEL_IDS.has(envDefault) && !order.includes(envDefault)) {
    order.push(envDefault)
  }
  for (const m of OPENROUTER_FREE_MODELS) {
    if (!order.includes(m.id)) order.push(m.id)
  }
  return order
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed

  try {
    const parsed = JSON.parse(candidate)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    if (Array.isArray(parsed)) {
      return { hints: parsed }
    }
  } catch {
    // Try slicing outermost JSON object/array below
  }

  const firstBrace = candidate.indexOf('{')
  const lastBrace = candidate.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      // continue
    }
  }

  const firstBracket = candidate.indexOf('[')
  const lastBracket = candidate.lastIndexOf(']')
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      const parsed = JSON.parse(candidate.slice(firstBracket, lastBracket + 1))
      if (Array.isArray(parsed)) return { hints: parsed }
    } catch {
      return null
    }
  }

  return null
}

function cleanMeaningText(raw: string): string {
  const parts = raw
    .split(/[;|]+/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length <= 1) return raw.trim()
  const unique: string[] = []
  for (const p of parts) {
    const norm = p.toLowerCase().replace(/[^a-z0-9]+/g, '')
    if (!unique.some((u) => u.toLowerCase().replace(/[^a-z0-9]+/g, '') === norm)) {
      unique.push(p)
    }
  }
  return unique.join(' / ')
}

function buildSystemPrompt(isJapanese: boolean, languageName: string): string {
  if (isJapanese) {
    return [
      'Kamu adalah ahli bahasa & pengajar Bahasa Jepang (JLPT N5–N1) untuk aplikasi belajar berbahasa Indonesia.',
      'Tugasmu: memecah kalimat/frasa Bahasa Jepang menjadi token kata per kata yang akurat untuk fitur Tap-to-Translate bergaya Duolingo.',
      'ATURAN WAJIB:',
      '1. URUTAN token WAJIB sama persis dengan urutan kemunculan di kalimat sumber (JANGAN pernah membalik ke urutan terjemahan Indonesia).',
      '2. Ikuti tata bahasa & kaidah penulisan Jepang yang benar:',
      '   - Pisahkan partikel secara jelas: は (dibaca "wa" sebagai partikel topik), を ("o"), が, に, で, へ ("e"), と, も, の, から, まで, よ, ね, か.',
      '   - Pertahankan kata yang berkonjugasi sebagai satu token belajar utuh yang alami (contoh: たべます, のみます, ではありません, きれい), bukan dipotong acak per huruf.',
      '   - Jika kalimat memakai spasi, utamakan batas spasi yang sudah ada kecuali ada gabungan partikel yang jelas salah.',
      '   - `token` WAJIB cocok persis dengan potongan teks di kalimat sumber (tanpa tanda baca tepi seperti 。、！？).',
      '3. Prioritaskan data dari tabel kosakata DB (`dbWords`) yang diberikan: jika token cocok dengan `word` atau `kanji` di `dbWords`, gunakan arti/romaji/kanji DB (rapikan duplikasi tanda titik koma bila ada).',
      '4. Untuk token yang belum ada di `dbWords` (seperti partikel, kopula `です`, atau bentuk konjugasi), isi secara akurat sesuai tata bahasa Jepang.',
      '5. Isi `kanji` hanya jika bentuk kanji memang lazim dipakai (boleh null untuk partikel atau kata kana murni). Isi `furigana` dengan bacaan kana kanji (opsional, null jika tidak perlu).',
      '6. Isi `romaji` memakai Hepburn standar (mis. "wa" untuk partikel は, "o" untuk を, "e" untuk へ, "shi/chi/tsu/fu").',
      '7. Isi `meaning` dalam Bahasa Indonesia yang ringkas & mudah dipahami pemula (maks 3–6 kata), sesuai konteks kalimat (`meaningContext`). DILARANG membuat `meaning` dan `note` berisi teks yang sama persis.',
      '8. Isi `note` dengan jenis kata & penjelasan fungsi praktis yang JELAS bagi pemula:',
      '   - Untuk kata biasa (benda/kerja/sifat): jenis kata singkat & nuansa jika perlu (contoh: "Kata benda", "Kata kerja sopan bentuk -masu", "Kata sifat-i").',
      '   - WAJIB untuk PARTIKEL & tata bahasa Jepang: jelaskan fungsi & aturan bacanya secara spesifik (1 kalimat pendek maks 140 karakter), contoh:',
      '     * は → meaning: "adapun / mengenai", note: "Partikel topik: menandai pokok bahasan utama kalimat (ditulis は, dibaca wa)."',
      '     * を → meaning: "penanda objek", note: "Partikel objek: menandai benda/hal yang dikenai tindakan kata kerja (dibaca o)."',
      '     * が → meaning: "penanda subjek", note: "Partikel subjek: menekankan siapa/apa yang melakukan aksi atau menjadi fokus baru."',
      '     * に → meaning: "ke / di / pada", note: "Partikel penunjuk tujuan arah, waktu spesifik, atau tempat keberadaan."',
      '     * で → meaning: "di / dengan", note: "Partikel penunjuk tempat berlangsungnya aksi atau alat/cara melakukan sesuatu."',
      '     * へ → meaning: "ke arah", note: "Partikel penunjuk arah tujuan perpindahan (ditulis へ, dibaca e)."',
      '     * の → meaning: "milik / dari", note: "Partikel penghubung kepemilikan atau keterangan antar kata benda."',
      '     * も → meaning: "juga", note: "Partikel penanda kesamaan, menggantikan は/が/を saat bermakna \'juga\'."',
      '     * と → meaning: "dan / bersama", note: "Partikel penghubung dua kata benda atau penanda teman melakukan aksi."',
      '     * か → meaning: "apakah?", note: "Partikel tanya di akhir kalimat; mengubah pernyataan menjadi pertanyaan."',
      '     * です → meaning: "adalah (sopan)", note: "Kopula sopan di akhir kalimat kata benda/sifat; membuat ucapan formal & halus."',
      '9. Kembalikan HANYA JSON valid tanpa teks tambahan, dengan format:',
      '{"hints":[{"token":"...","kanji":"..."|null,"furigana":"..."|null,"romaji":"...","meaning":"...","note":"..."}]}',
    ].join('\n')
  }

  return [
    `Kamu adalah pengajar bahasa ${languageName} untuk aplikasi belajar berbahasa Indonesia.`,
    `Pecah kalimat/frasa berikut menjadi token kata per kata sesuai urutan asli kalimat (JANGAN membalik urutan ke terjemahan Indonesia).`,
    'Prioritaskan data dari daftar kosakata DB (`dbWords`) bila tersedia.',
    'Kembalikan HANYA JSON valid tanpa teks tambahan, dengan format:',
    '{"hints":[{"token":"...","romaji":"...","meaning":"...","note":"..."}]}',
  ].join('\n')
}

export async function generateWordHintsWithOpenRouter(params: {
  sourceText: string
  kanjiSourceText?: string
  meaningContext?: string
  languageCode: string
  languageName: string
  dbWords: DbWordCandidate[]
  requestedModel?: string
  referer?: string
}): Promise<AiSplitResult> {
  const apiKey = getOpenRouterApiKey()
  if (!apiKey) {
    throw new Error(
      process.env.NODE_ENV === 'production'
        ? 'API key OpenRouter (OPENROUTER_API_KEY) belum aktif di environment server/Vercel. Pastikan nilainya terisi untuk Production, lalu lakukan Redeploy.'
        : 'API key OpenRouter belum terpasang. Isi OPENROUTER_API_KEY di .env.local lalu restart server.',
    )
  }

  const isJapanese = params.languageCode.toLowerCase() === 'ja'
  const dbLookup = new Map<string, DbWordCandidate>()
  for (const w of params.dbWords) {
    const wk = w.word.trim().toLowerCase()
    if (wk && !dbLookup.has(wk)) dbLookup.set(wk, w)
    const kk = w.kanji?.trim().toLowerCase()
    if (kk && !dbLookup.has(kk)) dbLookup.set(kk, w)
  }

  const compactDbWords = params.dbWords.slice(0, 100).map((w) => ({
    word: w.word,
    ...(isJapanese && w.kanji ? { kanji: w.kanji } : {}),
    ...(isJapanese && w.furigana ? { furigana: w.furigana } : {}),
    romaji: w.romaji,
    meaning: cleanMeaningText(w.meaningId),
    type: w.wordType || w.category,
  }))

  const userPayload = {
    sourceText: params.sourceText.trim(),
    ...(isJapanese && params.kanjiSourceText?.trim()
      ? { kanjiSourceText: params.kanjiSourceText.trim() }
      : {}),
    ...(params.meaningContext?.trim()
      ? { meaningContext: params.meaningContext.trim() }
      : {}),
    dbWords: compactDbWords,
  }

  const modelOrder = resolveModelOrder(params.requestedModel)
  const errors: string[] = []

  // Try up to 6 candidate free models before failing (handles 429 bursts cleanly)
  for (const model of modelOrder.slice(0, 6)) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 25_000)

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': params.referer || 'https://awannippon.local',
          'X-Title': 'AwanNippon Admin Word Hints',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          // Generous budget so reasoning models finish thinking AND emit JSON content
          max_tokens: 2400,
          messages: [
            { role: 'system', content: buildSystemPrompt(isJapanese, params.languageName) },
            { role: 'user', content: JSON.stringify(userPayload) },
          ],
        }),
        signal: controller.signal,
      })

      if (!response.ok) {
        const errBody = await response.text().catch(() => '')
        errors.push(`${model}: HTTP ${response.status} ${errBody.slice(0, 120)}`)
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

      const parsedObj = extractJsonObject(textContent)
      const rawHints = parsedObj?.hints
      const sanitized = sanitizeWordHints(rawHints, { isJapanese })
      if (!sanitized || sanitized.length === 0) {
        errors.push(`${model}: output JSON kosong atau tidak valid`)
        continue
      }

      // Ground & enrich every token against authoritative DB vocabulary
      let dbMatched = 0
      const merged: WordHintEntry[] = sanitized.map((item) => {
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
          const furiVal = hit.furigana?.trim() || item.furigana?.trim() || ''
          if (kanjiVal) next.kanji = kanjiVal
          if (furiVal) next.furigana = furiVal
        }
        return next
      })

      return {
        hints: merged,
        modelUsed: model,
        dbMatched,
        aiGenerated: Math.max(0, merged.length - dbMatched),
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'kesalahan jaringan'
      errors.push(`${model}: ${msg}`)
    } finally {
      clearTimeout(timeoutId)
    }
  }

  throw new Error(
    `Semua model OpenRouter gratis sedang sibuk atau gagal merespons. (${errors.slice(0, 2).join(' | ')})`,
  )
}
