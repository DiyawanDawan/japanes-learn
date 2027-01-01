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
  spacedSentence: string | null
  kanjiSentence: string | null
  furigana: string | null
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

export function extractJsonObject(raw: string): Record<string, unknown> | null {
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

const KANA_CHAR_RE = /^[\u3040-\u309F\u30A0-\u30FFー]$/
const KANJI_CHAR_RE = /[\u4E00-\u9FFF々]/

export function containsKanji(raw: string): boolean {
  return KANJI_CHAR_RE.test(raw)
}

/**
 * Pure algorithmic normalizer that moves shared trailing okurigana outside
 * bracket ruby annotations (zero hardcoded word dictionary).
 * Examples:
 * - "良い[いい]"     -> "良[い]い"
 * - "食べます[たべます]" -> "食[た]べます"
 * - "新しい[あたらしい]" -> "新[あたら]しい"
 * - "学生[がくせい]" -> "学生[がくせい]" (unchanged)
 */
export function normalizeFuriganaOkurigana(raw: string): string {
  return raw.replace(/([^\s[\]]+)\[([^[\]]+)\]/g, (full, rawBase: string, rawRuby: string) => {
    const baseChars = Array.from(rawBase)
    const rubyChars = Array.from(rawRuby.trim())
    if (baseChars.length === 0 || rubyChars.length === 0) return full

    let tailLen = 0
    while (
      tailLen < baseChars.length - 1 &&
      tailLen < rubyChars.length - 1
    ) {
      const bCh = baseChars[baseChars.length - 1 - tailLen]
      const rCh = rubyChars[rubyChars.length - 1 - tailLen]
      if (bCh === rCh && KANA_CHAR_RE.test(bCh)) {
        tailLen += 1
      } else {
        break
      }
    }

    if (tailLen === 0) return `${rawBase}[${rubyChars.join('')}]`

    const headBase = baseChars.slice(0, baseChars.length - tailLen).join('')
    const headRuby = rubyChars.slice(0, rubyChars.length - tailLen).join('')
    const tailKana = baseChars.slice(baseChars.length - tailLen).join('')
    return `${headBase}[${headRuby}]${tailKana}`
  })
}

export function stripRubyBrackets(raw: string): string {
  return raw.replace(/\[[^[\]]+\]/g, '').replace(/\s+/g, ' ').trim()
}

export function cleanMeaningText(raw: string): string {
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

export function buildSystemPrompt(isJapanese: boolean, languageName: string): string {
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
      '8. Isi `note` secara SINGKAT, sederhana, & jelas untuk pemula (maks 3–8 kata / ±60 karakter). JANGAN bertele-tele, hindari kalimat panjang atau penjelasan teknis rumit dalam kurung:',
      '   - Kata biasa: tulis jenis kata beserta kategori singkat bila berguna (contoh: "Kata benda (makanan)", "Kata kerja bentuk sopan", "Kata sifat-i").',
      '   - Partikel & tata bahasa (singkat & langsung ke fungsi + cara baca bila perlu):',
      '     * は → meaning: "adapun / mengenai", note: "Partikel topik: [topik] (dibaca wa)"',
      '     * を → meaning: "penanda objek", note: "Partikel objek: [objek]; aksi: [aksi] (dibaca o)"',
      '     * が → meaning: "penanda subjek", note: "Partikel subjek: [subjek]"',
      '     * に → meaning: "ke / di / pada", note: "Partikel tujuan/waktu/tempat: [acuan]"',
      '     * で → meaning: "di / dengan", note: "Partikel tempat/alat: [acuan]"',
      '     * へ → meaning: "ke arah", note: "Partikel arah: ke [tujuan] (dibaca e)"',
      '     * の → meaning: "milik / dari", note: "Partikel kepemilikan: [benda] milik [orang]"',
      '     * も → meaning: "juga", note: "Partikel tambahan: [topik] juga"',
      '     * と → meaning: "dan / bersama", note: "Partikel penghubung: [A] dan [B]"',
      '     * か → meaning: "apakah?", note: "Partikel tanya: [pertanyaan]" atau "Partikel pilihan: [A] atau [B]"',
      '     * です → meaning: "adalah (sopan)", note: "Akhiran sopan"',
      '     * ございます → meaning: "penanda sopan / hormat", note: "Kata bantu sopan"',
      '   - Untuk salam/ungkapan baku, sesuaikan `meaning` dengan konteks dan jaga `note` tetap pendek; contoh note: "Kata bantu sopan".',
      '   - Berlaku untuk SEMUA partikel dan kata penyambung: note wajib menjelaskan fungsi token dalam konteks dan menyebut orang/benda/tempat/waktu yang terkait jika bisa diketahui. Jangan hanya menulis nama jenis seperti "Partikel topik" atau "Partikel penyambung".',
      '     * は: sebut topiknya; jika kalimat menanyakan predikatnya, sebut juga hal yang ditanyakan. Contoh それは辞書ですか: "Partikel topik: itu; ditanya soal kamus (dibaca wa)". を: sebut objek dan aksinya, mis. これを食べます: "Partikel objek: ini; aksi: makan (dibaca o)".',
      '     * が: jika menandai subjek, tulis "Partikel subjek: kucing"; jika bermakna tetapi/namun, tulis "Penyambung kontras: tetapi/namun". けど, けれど, けれども, しかし, dan でも juga dapat menyambung kontras.',
      '     * に, で, へ: sebut acuan beserta fungsi jelas, mis. "Partikel tujuan: ke sekolah", "Partikel tempat: di sekolah", "Partikel alat: dengan sumpit", atau "Partikel arah: ke Tokyo (dibaca e)".',
      '     * の, も, と, や, から, まで: gunakan bentuk seperti "Partikel kepemilikan: buku milik saya", "Partikel tambahan: saya juga", "Partikel penghubung: saya dan teman", "Partikel daftar: roti dan lainnya", "Partikel asal: dari sekolah", dan "Partikel batas: sampai pukul lima".',
      '     * か: untuk pertanyaan, sebut yang ditanyakan (contoh: "Partikel tanya: apakah itu kamus?"); untuk pilihan, sebut kedua pilihannya ("Partikel pilihan: teh atau air"). ね meminta persetujuan; よ memberi penegasan.',
      '9. Untuk Bahasa Jepang, isi juga versi kalimat yang sudah rapi spasinya, versi Kanji, dan Furigana:',
      '   - `spacedSentence`: versi kana dari `sourceText` dengan spasi tepat di antara tiap token (contoh: jika `sourceText` = "きょう は いいてんき です", kembalikan "きょう は いい てんき です" agar cocok dengan daftar `hints`).',
      '   - `kanjiSentence`: versi kanji alami dari kalimat dengan spasi sejajar tiap token (contoh: "私 は 学生 です" atau "今日 は 良い 天気 です"). Jika kalimat TIDAK memiliki kanji yang lazim (contoh salam kana murni "おはよう ございます"), WAJIB isi null.',
      '   - `furigana`: format bracket ruby HANYA pada bagian Kanji; JANGAN masukkan okurigana (hiragana ekor) ke dalam bracket! Contoh BENAR: "良[い]い", "食[た]べます", "新[あたら]しい", "今日[きょう] は 良[い]い 天気[てんき] です". Contoh SALAH: "良い[いい]", "食べます[たべます]". Jika `kanjiSentence` null, WAJIB isi null.',
      '   - Pastikan penjelasan kata sifat seperti いい akurat: akhiran -い tetap ada, bentuk konjugasinya berubah ke batang よ- (contoh: よくない).',
      '10. Kembalikan HANYA JSON valid tanpa teks tambahan, dengan format:',
      '{"spacedSentence":"...","kanjiSentence":"..."|null,"furigana":"..."|null,"hints":[{"token":"...","kanji":"..."|null,"furigana":"..."|null,"romaji":"...","meaning":"...","note":"..."}]}',
    ].join('\n')
  }

  return [
    `Kamu adalah pengajar bahasa ${languageName} untuk aplikasi belajar berbahasa Indonesia.`,
    `Pecah kalimat/frasa berikut menjadi token kata per kata sesuai urutan asli kalimat (JANGAN membalik urutan ke terjemahan Indonesia).`,
    'Prioritaskan data dari daftar kosakata DB (`dbWords`) bila tersedia.',
    'Isi `note` secara singkat, sederhana, dan jelas (maks 3–7 kata, mis. "Kata benda", "Kata kerja").',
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
          const rawFuriVal = hit.furigana?.trim() || item.furigana?.trim() || ''
          const furiVal = rawFuriVal ? normalizeFuriganaOkurigana(rawFuriVal) : ''
          if (kanjiVal) next.kanji = kanjiVal
          if (furiVal) next.furigana = furiVal
        }
        return next
      })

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
        hints: merged,
        spacedSentence,
        kanjiSentence,
        furigana,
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
