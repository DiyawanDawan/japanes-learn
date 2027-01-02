import {
  SEGMENT_AI_DEFAULT_COUNT,
  SEGMENT_AI_MAX_COUNT,
  SEGMENT_AI_MAX_INSTRUCTION_LEN,
  SEGMENT_AI_MIN_COUNT,
  type SegmentAiContextSnapshot,
  type SegmentAiMixPreference,
} from '../aiSegmentTypes'
import { TREE_EXERCISE_OPTIONS } from '../exerciseTypes'

export interface SegmentPromptBuildParams {
  context: SegmentAiContextSnapshot
  targetCount?: number
  mixPreference?: SegmentAiMixPreference
  customInstruction?: string
}

export interface BuiltSegmentPrompt {
  systemPrompt: string
  userPayloadJson: string
  targetCount: number
  mixPreference: SegmentAiMixPreference
}

function clampTargetCount(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return SEGMENT_AI_DEFAULT_COUNT
  }
  return Math.max(SEGMENT_AI_MIN_COUNT, Math.min(SEGMENT_AI_MAX_COUNT, Math.round(raw)))
}

function describeMixGuidance(
  mix: SegmentAiMixPreference,
  targetCount: number,
  isJapanese: boolean,
): string {
  switch (mix) {
    case 'vocab_focus':
      return `Prioritaskan ~70% "word" (kosakata inti bab) dan ~30% "sentence" pendek yang langsung mempraktikkan kosakata tersebut (total tepat ${targetCount} materi).`
    case 'sentence_focus':
      return `Prioritaskan ~70% "sentence" (kalimat contoh / tanya-jawab pendek sesuai bab) dan ~30% "word" kunci dari kalimat tersebut (total tepat ${targetCount} materi).`
    case 'with_characters':
      return isJapanese
        ? `Sertakan campuran seimbang "character" (huruf/kana/kanji dasar bab, maks 20–30%), "word" (~40%), dan "sentence" (~30–40%) agar variasi latihan kaya (total tepat ${targetCount} materi).`
        : `Sertakan campuran seimbang "character", "word", dan "sentence" yang relevan dengan segmen (total tepat ${targetCount} materi).`
    case 'balanced':
    default:
      return isJapanese
        ? `Buat campuran seimbang yang sesuai judul segmen: kombinasikan "word", "sentence", dan (bila relevan dengan aksara/huruf pada bab ini) 1–2 "character" — total tepat ${targetCount} materi.`
        : `Buat campuran seimbang antara "word" dan "sentence" yang relevan dengan judul segmen — total tepat ${targetCount} materi.`
  }
}

function buildOfficialExerciseListText(): string {
  return TREE_EXERCISE_OPTIONS.map((o) => `"${o.key}" (${o.label})`).join(', ')
}

/**
 * Builds strict level-aware system & user prompts for the AI Segment Material
 * Editor using real curriculum context and DB bank samples.
 */
export function buildSegmentAiPrompt(
  params: SegmentPromptBuildParams,
): BuiltSegmentPrompt {
  const { context } = params
  const isJapanese = context.language.code.toLowerCase() === 'ja'
  const targetCount = clampTargetCount(params.targetCount)
  const mixPreference: SegmentAiMixPreference = params.mixPreference ?? 'balanced'
  const cleanInstruction = (params.customInstruction || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SEGMENT_AI_MAX_INSTRUCTION_LEN)

  const officialKeysText = buildOfficialExerciseListText()
  const chapterConstraint = context.detectedChapter
    ? `BATAS BAB KETAT: Segmen ini adalah bagian dari Minna no Nihongo Buku ${context.detectedChapter.book} Bab ${context.detectedChapter.chapter} (${context.detectedChapter.categoryHint}, level ${context.unit.levelCode}). DILARANG KERAS melompat ke tata bahasa, konjugasi, atau kosakata dari bab yang lebih tinggi dari Bab ${context.detectedChapter.chapter}!`
    : `BATAS LEVEL KETAT: Segmen ini berada pada level ${context.unit.levelCode} (${context.unit.levelName}), Unit "${context.unit.title}". Gunakan HANYA kosakata dan pola kalimat yang setara atau lebih mudah dari level tersebut.`

  const systemLines = isJapanese
    ? [
        'Kamu adalah perancang kurikulum & pengajar Bahasa Jepang (JLPT N5–N1, seri Minna no Nihongo) untuk aplikasi belajar AwanNippon berbahasa Indonesia.',
        'Tugasmu: menyusun draf materi belajar berkualitas tinggi dan rekomendasi jenis latihan untuk satu Segmen Ring tertentu.',
        '',
        'ATURAN WAJIB:',
        `1. ${chapterConstraint}`,
        `2. ${describeMixGuidance(mixPreference, targetCount, true)}`,
        '3. PRIORITASKAN BANK DATABASE (`bankWords` & `bankSentences`): Jika kata/kalimat yang dibutuhkan sudah ada di `bankWords` atau `bankSentences`, gunakan teks yang persis cocok dari bank agar sistem dapat menautkannya otomatis (Single Source of Truth). Boleh membuat materi baru yang relevan bila bank belum mencukupi, tetapi tetap sesuai batas bab.',
        '4. HINDARI DUPLIKAT: Jangan mengulang `expression` yang sama persis di dalam draf. Utamakan menambah/melengkapi variasi dari `existingMaterials` kecuali memang diperlukan untuk ulasan utuh.',
        '5. FORMAT KONTEN & SPASI:',
        '   - `contentType`: WAJIB salah satu dari `"character"`, `"word"`, atau `"sentence"`.',
        '   - Untuk `"sentence"`, pisahkan antar kata/frasa dengan spasi yang rapi (contoh: `"わたし は がくせい です。"`) agar siap dipakai di latihan Susun Kalimat (`word_bank`).',
        '   - `kanjiForm`: bentuk Kanji alami (null jika murni kana / tidak lazim memakai Kanji).',
        '   - `furigana`: format bracket ruby HANYA di atas Kanji tanpa memasukkan okurigana ke dalam bracket (contoh benar: `"食[た]べます"`, `"学生[がくせい]"`; null jika `kanjiForm` null).',
        '6. ANTI-SPOILER (SANGAT PENTING):',
        '   - `reading`: isi bacaan yang jelas (kana dan/atau romaji Hepburn standar, mis. `"がくせい / gakusei"` atau `"watashi wa gakusei desu"`).',
        '   - `meaning`: isi terjemahan Bahasa Indonesia yang alami & ringkas. DILARANG menyelipkan romaji, hiragana, katakana, atau kanji jawaban di dalam `meaning`!',
        '   - `exampleNote`: catatan singkat, sederhana, & jelas untuk pemula (maks 5–10 kata, mis. `"Kata benda profesi"` atau `"Pola ～は ～です"`). DILARANG membocorkan romaji atau jawaban langsung di `exampleNote`.',
        '7. `audioText` BERSIH SIAP TTS `ja-JP`:',
        '   - WAJIB hanya teks Jepang murni yang akan dibacakan TTS `ja-JP` (utamakan kana agar pelafalan 100% akurat).',
        '   - DILARANG keras berisi `[...]`, `～`, `〜`, angka Romawi `Ⅰ/Ⅱ/Ⅲ`, angka lingkaran `①–⑩`, catatan dalam kurung `（...）`/`(...)`, atau teks Bahasa Indonesia/romaji.',
        '8. `exerciseTypes[]` RESMI & BERVARIASI (WAJIB DIREKOMENDASIKAN SESUAI ISI MATERI):',
        `   - Pilih 3–5 mode latihan yang paling efektif sesuai komposisi materi yang kamu buat, HANYA dari daftar resmi berikut: ${officialKeysText}.`,
        '   - DILARANG mengarang key di luar daftar resmi tersebut.',
        '   - Aturan kecocokan: hanya masukkan `"writing_canvas"` jika ada materi `"character"`, masukkan `"writing_word"` jika ada kosakata kana/kanji untuk latihan menulis, masukkan `"word_bank"` / `"fill_blank"` jika ada kalimat atau kata multi-suku kata, dan masukkan `"listening"` / `"match_audio"` untuk melatih pendengaran.',
        '   - Isi juga `exerciseRationale` (1 kalimat pendek Bahasa Indonesia, maks 160 karakter) yang menjelaskan alasan rekomendasi mode latihan tersebut.',
        '9. Kembalikan HANYA JSON valid tanpa markdown atau teks tambahan di luar JSON, dengan format persis:',
        '{"rationale":"...","exerciseRationale":"...","exerciseTypes":["..."],"materials":[{"expression":"...","kanjiForm":"..."|null,"furigana":"..."|null,"contentType":"character|word|sentence","reading":"...","meaning":"...","exampleNote":"...","audioText":"..."}]}',
      ]
    : [
        `Kamu adalah perancang kurikulum & pengajar ${context.language.name} untuk aplikasi belajar AwanNippon berbahasa Indonesia.`,
        'Tugasmu: menyusun draf materi belajar berkualitas tinggi dan rekomendasi jenis latihan untuk satu Segmen Ring tertentu.',
        '',
        'ATURAN WAJIB:',
        `1. ${chapterConstraint}`,
        `2. ${describeMixGuidance(mixPreference, targetCount, false)}`,
        '3. Prioritaskan materi dari `bankWords` dan `bankSentences` bila cocok dengan tema segmen.',
        '4. `contentType`: WAJIB salah satu dari `"character"`, `"word"`, atau `"sentence"`.',
        '5. ANTI-SPOILER: `meaning` (Bahasa Indonesia) dan `exampleNote` (ringkas 5–10 kata) DILARANG membocorkan teks jawaban/pelafalan target.',
        '6. `audioText`: teks target bersih siap baca TTS tanpa `[...]`, `～`, `Ⅰ/Ⅱ/Ⅲ`, atau catatan dalam kurung.',
        `7. \`exerciseTypes[]\`: pilih 3–5 mode HANYA dari key resmi berikut: ${officialKeysText}, dan sertakan \`exerciseRationale\` (1 kalimat pendek alasan pemilihan mode latihan tersebut).`,
        '8. Kembalikan HANYA JSON valid tanpa teks tambahan, dengan format:',
        '{"rationale":"...","exerciseRationale":"...","exerciseTypes":["..."],"materials":[{"expression":"...","contentType":"character|word|sentence","reading":"...","meaning":"...","exampleNote":"...","audioText":"..."}]}',
      ]

  const compactBankWords = context.bankWords.slice(0, 60).map((w) => ({
    word: w.word,
    ...(isJapanese && w.kanji ? { kanji: w.kanji } : {}),
    romaji: w.romaji,
    meaning: w.meaningId,
    category: w.category,
  }))

  const compactBankSentences = context.bankSentences.slice(0, 40).map((s) => ({
    sentence: s.sentence,
    ...(isJapanese && s.kanjiSentence ? { kanji: s.kanjiSentence } : {}),
    romaji: s.romaji,
    meaning: s.meaningId,
  }))

  const guidebookExcerpt = context.unit.guidebookText
    ? context.unit.guidebookText.trim().slice(0, 1800)
    : null

  const userPayload = {
    language: context.language.name,
    level: `${context.unit.levelCode} — ${context.unit.levelName}`,
    unitTitle: context.unit.title,
    unitDescription: context.unit.description,
    ...(guidebookExcerpt ? { guidebookExcerpt } : {}),
    sectionTitle: context.section.title,
    sectionDescription: context.section.description,
    topicTitle: context.topic.title,
    topicSubtitle: context.topic.subtitle,
    currentExerciseTypes: context.topic.exerciseTypes,
    siblingTopics: context.siblingTopics.map((s) => ({
      title: s.title,
      materialCount: s.materialCount,
    })),
    existingMaterials: context.existingMaterials.map((m) => ({
      expression: m.expression,
      contentType: m.contentType,
      meaning: m.meaning,
    })),
    ...(context.detectedChapter ? { detectedChapter: context.detectedChapter } : {}),
    targetCount,
    mixPreference,
    ...(cleanInstruction ? { adminInstruction: cleanInstruction } : {}),
    bankWords: compactBankWords,
    bankSentences: compactBankSentences,
  }

  return {
    systemPrompt: systemLines.join('\n'),
    userPayloadJson: JSON.stringify(userPayload),
    targetCount,
    mixPreference,
  }
}
