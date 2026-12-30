#!/usr/bin/env node
/**
 * Validator Struktur Data Minna no Nihongo I (Edisi 2) — AwanNippon
 *
 * Aturan wajib yang divalidasi (Anti-Bosan & Ramah Daily Streak):
 * - Maks normal 8 Node (unit_sections) per Unit (ideal <= 7)
 * - Ideal 4-7 segmen ring (section_topics) per Node (maks normal 8, hard cap <= 16)
 * - Total topic_materials di dalam 1 Node: 10-16 materi (HARD CAP <= 16 materi/Node!)
 * - Jumlah topic_materials di dalam 1 segmen ring (section_topics): 2-4 materi (~1-2 menit/sesi)
 * - Single Source of Truth: word_id / sentence_id konsisten terhadap bank_words / bank_sentences
 * - CHECK constraint content_type IN ('auto', 'character', 'word', 'sentence')
 * - exercise_types valid sesuai src/lib/exerciseTypes.ts
 * - audio_text wajib bersih untuk TTS ja-JP (bebas [...], ～, angka lingkar, furigana sisipan)
 * - Anti-spoiler: meaning tidak membocorkan jawaban romaji untuk soal karakter/kata
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ALLOWED_CONTENT_TYPES = new Set(['auto', 'character', 'word', 'sentence'])

export const ALLOWED_NODE_TYPES = new Set(['star', 'book', 'headphone'])

export const ALLOWED_JAPANESE_STATUSES = new Set([
  'verified_from_pdf',
  'hondai_reference_needs_review',
  'indonesian_only_pending_hondai',
])

export const ALLOWED_STANDARD_EXERCISE_TYPES = new Set([
  'audio_card',
  'multiple_choice',
  'word_bank',
  'match_pairs',
  'fill_blank',
  'type_answer',
  'listening',
  'review_quiz',
  'gojuon_chart',
])

export const LIMITS = {
  IDEAL_MAX_NODES_PER_UNIT: 7,
  MAX_NODES_PER_UNIT: 8,
  IDEAL_MIN_TOPICS_PER_NODE: 4,
  IDEAL_MAX_TOPICS_PER_NODE: 7,
  MAX_TOPICS_PER_NODE: 8,
  HARD_CAP_TOPICS_PER_NODE: 16,
  MIN_MATERIALS_PER_NODE: 10,
  MAX_MATERIALS_PER_NODE: 16,
  MIN_MATERIALS_PER_TOPIC: 2,
  MAX_MATERIALS_PER_TOPIC: 4,
}

const AUDIO_ARTIFACT_PATTERNS = [
  { regex: /\uFFFD/, label: 'karakter rusak (U+FFFD)' },
  { regex: /\[[^\]]*\]/, label: 'kurung siku [...]' },
  { regex: /[～〜]/, label: 'tanda gelombang ～/〜' },
  { regex: /[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳]/, label: 'angka berlingkar ①-⑳' },
  { regex: /[ⅠⅡⅢ]/, label: 'penanda kelompok kata kerja Ⅰ/Ⅱ/Ⅲ' },
  { regex: /（[^）]*）|\([^)]*\)/, label: 'catatan dalam kurung (...)/（...）' },
  { regex: /Kata\s+Benda/i, label: 'placeholder "Kata Benda"' },
]

function isValidExerciseType(token) {
  if (typeof token !== 'string') return false
  const trimmed = token.trim()
  if (!trimmed) return false
  const lower = trimmed.toLowerCase()
  if (ALLOWED_STANDARD_EXERCISE_TYPES.has(lower)) return true
  if (lower.startsWith('custom:')) {
    const rest = trimmed.slice('custom:'.length)
    const sep = rest.indexOf(':')
    if (sep <= 0) return false
    const base = rest.slice(0, sep).trim().toLowerCase()
    const label = rest.slice(sep + 1).trim()
    return ALLOWED_STANDARD_EXERCISE_TYPES.has(base) && label.length > 0 && label.length <= 48
  }
  return false
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function hasRomajiSpoilerInMeaning(reading, meaning, contentType) {
  if (contentType !== 'character' && contentType !== 'word') return false
  if (typeof reading !== 'string' || typeof meaning !== 'string') return false
  // Extract Latin romaji tokens from reading (e.g. "せんせい / sensei" -> ["sensei"])
  const romajiPart = reading.includes('/') ? reading.split('/').pop() : reading
  const tokens = (romajiPart || '')
    .toLowerCase()
    .match(/[a-z]{2,}/g)
  if (!tokens || tokens.length === 0) return false

  const lowerMeaning = meaning.toLowerCase()
  // Flag explicit parenthetical romaji leaks like "(sensei)" or "(a)"
  for (const token of tokens) {
    if (token.length < 3) continue
    const parenRegex = new RegExp(`\\(\\s*${escapeRegExp(token)}\\s*\\)`, 'i')
    if (parenRegex.test(lowerMeaning)) return true
  }
  return false
}

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0
}

/**
 * Validate one or more Minna JSON payloads together (so cross-lesson Remember FKs resolve cleanly).
 * @param {Array<{ filePath: string, data: any }>} entries
 * @param {object} [options]
 * @param {boolean} [options.allowShortNode=false] - Do not warn when a node has < 4 topics (e.g. compact template)
 * @param {boolean} [options.allowExtendedTopics=false] - Allow 9-16 topics/node (still hard-capped at 16)
 * @param {Set<string>} [options.knownWordIds] - Optional pre-existing HiraganaWord IDs from earlier batches
 * @param {Set<string>} [options.knownSentenceIds] - Optional pre-existing ReadingSentence IDs from earlier batches
 */
export function validateMinnaPayloads(entries, options = {}) {
  const errors = []
  const warnings = []
  const stats = {
    files: entries.length,
    bankWords: 0,
    bankSentences: 0,
    units: 0,
    nodes: 0,
    topics: 0,
    materials: 0,
    rememberMaterials: 0,
    pendingHondaiMaterials: 0,
    needsReviewHondaiMaterials: 0,
  }

  const wordIds = new Set(options.knownWordIds ?? [])
  const sentenceIds = new Set(options.knownSentenceIds ?? [])
  const wordKeys = new Set()
  const sentenceKeys = new Set()
  const unitIds = new Set()
  const sectionIds = new Set()
  const topicIds = new Set()
  const materialIds = new Set()

  // Pass 1: Register and validate all bank_words & bank_sentences across files
  for (const { filePath, data } of entries) {
    const ctx = path.basename(filePath)
    if (!data || typeof data !== 'object') {
      errors.push(`[${ctx}] Root JSON harus berupa objek.`)
      continue
    }

    if (!isNonEmptyString(data.source_pdf)) {
      errors.push(`[${ctx}] Field wajib "source_pdf" kosong.`)
    }
    if (!isNonEmptyString(data.language_id)) {
      errors.push(`[${ctx}] Field wajib "language_id" kosong.`)
    }
    if (!isNonEmptyString(data.level_id)) {
      errors.push(`[${ctx}] Field wajib "level_id" kosong.`)
    }

    const langId = data.language_id || 'lang-ja'
    const bankWords = Array.isArray(data.bank_words) ? data.bank_words : []
    const bankSentences = Array.isArray(data.bank_sentences) ? data.bank_sentences : []

    for (let i = 0; i < bankWords.length; i++) {
      const w = bankWords[i]
      const loc = `[${ctx} -> bank_words[${i}] (${w?.id ?? 'no-id'})]`
      stats.bankWords++
      if (!isNonEmptyString(w?.id)) errors.push(`${loc} "id" wajib diisi.`)
      else if (wordIds.has(w.id)) errors.push(`${loc} Duplikat bank word id "${w.id}".`)
      else wordIds.add(w.id)

      if (!isNonEmptyString(w?.word)) errors.push(`${loc} "word" wajib diisi.`)
      else {
        if (/\uFFFD/.test(w.word)) errors.push(`${loc} "word" mengandung karakter rusak (U+FFFD).`)
        const key = `${langId}::${w.word.trim()}`
        if (wordKeys.has(key)) errors.push(`${loc} Duplikat kata "${w.word}" pada bahasa "${langId}".`)
        else wordKeys.add(key)
      }

      if (!Array.isArray(w?.chars) || w.chars.length === 0) {
        errors.push(`${loc} "chars" wajib berupa array string non-kosong.`)
      }
      if (!isNonEmptyString(w?.romaji)) errors.push(`${loc} "romaji" wajib diisi.`)
      if (!isNonEmptyString(w?.meaning_id)) errors.push(`${loc} "meaning_id" wajib diisi.`)
      if (!isNonEmptyString(w?.category)) errors.push(`${loc} "category" wajib diisi.`)
      if (!isNonEmptyString(w?.script)) errors.push(`${loc} "script" wajib diisi.`)
      if (!Number.isInteger(w?.level) || w.level < 1) errors.push(`${loc} "level" harus integer >= 1.`)
      if (!Number.isInteger(w?.order) || w.order < 1) errors.push(`${loc} "order" harus integer >= 1.`)
    }

    for (let i = 0; i < bankSentences.length; i++) {
      const s = bankSentences[i]
      const loc = `[${ctx} -> bank_sentences[${i}] (${s?.id ?? 'no-id'})]`
      stats.bankSentences++
      if (!isNonEmptyString(s?.id)) errors.push(`${loc} "id" wajib diisi.`)
      else if (sentenceIds.has(s.id)) errors.push(`${loc} Duplikat bank sentence id "${s.id}".`)
      else sentenceIds.add(s.id)

      if (!isNonEmptyString(s?.sentence)) errors.push(`${loc} "sentence" wajib diisi.`)
      else {
        if (/\uFFFD/.test(s.sentence)) errors.push(`${loc} "sentence" mengandung karakter rusak (U+FFFD).`)
        const key = `${langId}::${s.sentence.trim()}`
        if (sentenceKeys.has(key)) {
          errors.push(`${loc} Duplikat kalimat "${s.sentence}" pada bahasa "${langId}".`)
        } else {
          sentenceKeys.add(key)
        }
      }

      if (!isNonEmptyString(s?.romaji)) errors.push(`${loc} "romaji" wajib diisi.`)
      if (!isNonEmptyString(s?.meaning_id)) errors.push(`${loc} "meaning_id" wajib diisi.`)
      if (!isNonEmptyString(s?.script)) errors.push(`${loc} "script" wajib diisi.`)
      if (!Number.isInteger(s?.level) || s.level < 1) errors.push(`${loc} "level" harus integer >= 1.`)
      if (!Number.isInteger(s?.order) || s.order < 1) errors.push(`${loc} "order" harus integer >= 1.`)
    }
  }

  // Pass 2: Validate curriculum hierarchy (Units -> Sections/Nodes -> Topics/Segments -> Materials)
  for (const { filePath, data } of entries) {
    const ctx = path.basename(filePath)
    if (!data || typeof data !== 'object') continue

    const units = Array.isArray(data.units) ? data.units : []
    if (units.length === 0) {
      errors.push(`[${ctx}] Array "units" kosong (minimal 1 Unit).`)
      continue
    }

    for (let uIdx = 0; uIdx < units.length; uIdx++) {
      const unit = units[uIdx]
      const uLoc = `[${ctx} -> unit "${unit?.id ?? uIdx}"]`
      stats.units++

      if (!isNonEmptyString(unit?.id)) errors.push(`${uLoc} "id" Unit wajib diisi.`)
      else if (unitIds.has(unit.id)) errors.push(`${uLoc} Duplikat Unit id "${unit.id}".`)
      else unitIds.add(unit.id)

      if (!isNonEmptyString(unit?.title)) errors.push(`${uLoc} "title" Unit wajib diisi.`)
      if (!Number.isInteger(unit?.unit_number) || unit.unit_number < 1) {
        errors.push(`${uLoc} "unit_number" harus integer >= 1.`)
      }
      if (!Number.isInteger(unit?.sort_order) || unit.sort_order < 1) {
        errors.push(`${uLoc} "sort_order" harus integer >= 1.`)
      }

      const sections = Array.isArray(unit?.sections) ? unit.sections : []
      if (sections.length === 0) {
        errors.push(`${uLoc} Unit tidak memiliki Node ("sections" kosong).`)
        continue
      }
      if (sections.length > LIMITS.MAX_NODES_PER_UNIT) {
        errors.push(
          `${uLoc} Jumlah Node (${sections.length}) melebihi batas maksimal normal ${LIMITS.MAX_NODES_PER_UNIT} Node/Unit. Pecah ke Unit lanjutan.`,
        )
      } else if (sections.length > LIMITS.IDEAL_MAX_NODES_PER_UNIT) {
        warnings.push(
          `${uLoc} Jumlah Node (${sections.length}) di atas ideal <= ${LIMITS.IDEAL_MAX_NODES_PER_UNIT} (masih dalam batas maks normal ${LIMITS.MAX_NODES_PER_UNIT}).`,
        )
      }

      for (let sIdx = 0; sIdx < sections.length; sIdx++) {
        const sec = sections[sIdx]
        const sLoc = `[${ctx} -> node "${sec?.id ?? sIdx}"]`
        stats.nodes++

        if (!isNonEmptyString(sec?.id)) errors.push(`${sLoc} "id" Node wajib diisi.`)
        else if (sectionIds.has(sec.id)) errors.push(`${sLoc} Duplikat Node id "${sec.id}".`)
        else sectionIds.add(sec.id)

        if (!isNonEmptyString(sec?.title)) errors.push(`${sLoc} "title" Node wajib diisi.`)
        if (!ALLOWED_NODE_TYPES.has(sec?.node_type)) {
          errors.push(
            `${sLoc} "node_type" tidak valid ("${sec?.node_type}"). Harus salah satu: star, book, headphone.`,
          )
        }

        const topics = Array.isArray(sec?.topics) ? sec.topics : []
        if (topics.length === 0) {
          errors.push(`${sLoc} Node tidak memiliki segmen ring ("topics" kosong).`)
          continue
        }
        if (topics.length > LIMITS.HARD_CAP_TOPICS_PER_NODE) {
          errors.push(
            `${sLoc} Jumlah segmen ring (${topics.length}) melebihi hard cap ${LIMITS.HARD_CAP_TOPICS_PER_NODE} per Node.`,
          )
        } else if (topics.length > LIMITS.MAX_TOPICS_PER_NODE && !options.allowExtendedTopics) {
          errors.push(
            `${sLoc} Jumlah segmen ring (${topics.length}) melebihi batas normal ${LIMITS.MAX_TOPICS_PER_NODE} per Node.`,
          )
        } else if (
          topics.length < LIMITS.IDEAL_MIN_TOPICS_PER_NODE &&
          !options.allowShortNode &&
          !sec.allow_short_node
        ) {
          warnings.push(
            `${sLoc} Jumlah segmen ring (${topics.length}) di bawah ideal ${LIMITS.IDEAL_MIN_TOPICS_PER_NODE}-${LIMITS.IDEAL_MAX_TOPICS_PER_NODE} (pertimbangkan menambah segmen Remember).`,
          )
        }

        let nodeMaterialsCount = 0
        for (let tIdx = 0; tIdx < topics.length; tIdx++) {
          const topic = topics[tIdx]
          const tLoc = `[${ctx} -> topic "${topic?.id ?? tIdx}"]`
          stats.topics++

          if (!isNonEmptyString(topic?.id)) errors.push(`${tLoc} "id" segmen ring wajib diisi.`)
          else if (topicIds.has(topic.id)) errors.push(`${tLoc} Duplikat topic id "${topic.id}".`)
          else topicIds.add(topic.id)

          if (!isNonEmptyString(topic?.title)) errors.push(`${tLoc} "title" segmen ring wajib diisi.`)

          if (!Array.isArray(topic?.exercise_types) || topic.exercise_types.length === 0) {
            errors.push(`${tLoc} "exercise_types" wajib berisi minimal 1 mode latihan valid.`)
          } else {
            for (const et of topic.exercise_types) {
              if (!isValidExerciseType(et)) {
                errors.push(`${tLoc} exercise_type tidak valid: "${et}".`)
              }
            }
          }

          const materials = Array.isArray(topic?.materials) ? topic.materials : []
          nodeMaterialsCount += materials.length
          if (
            materials.length < LIMITS.MIN_MATERIALS_PER_TOPIC ||
            materials.length > LIMITS.MAX_MATERIALS_PER_TOPIC
          ) {
            errors.push(
              `${tLoc} Jumlah materi (${materials.length}) harus di rentang ${LIMITS.MIN_MATERIALS_PER_TOPIC}-${LIMITS.MAX_MATERIALS_PER_TOPIC} materi per segmen ring.`,
            )
          }

          for (let mIdx = 0; mIdx < materials.length; mIdx++) {
            const mat = materials[mIdx]
            const mLoc = `[${ctx} -> material "${mat?.id ?? mIdx}"]`
            stats.materials++

            if (!isNonEmptyString(mat?.id)) errors.push(`${mLoc} "id" materi wajib diisi.`)
            else if (materialIds.has(mat.id)) errors.push(`${mLoc} Duplikat material id "${mat.id}".`)
            else materialIds.add(mat.id)

            if (!isNonEmptyString(mat?.expression)) errors.push(`${mLoc} "expression" wajib diisi.`)
            else if (/\uFFFD/.test(mat.expression)) {
              errors.push(`${mLoc} "expression" mengandung karakter rusak (U+FFFD).`)
            }

            if (!ALLOWED_CONTENT_TYPES.has(mat?.content_type)) {
              errors.push(
                `${mLoc} "content_type" tidak valid ("${mat?.content_type}"). Wajib: auto | character | word | sentence.`,
              )
            }

            if (!isNonEmptyString(mat?.meaning)) errors.push(`${mLoc} "meaning" wajib diisi.`)

            if (!ALLOWED_JAPANESE_STATUSES.has(mat?.japanese_status)) {
              errors.push(
                `${mLoc} "japanese_status" tidak valid ("${mat?.japanese_status}").`,
              )
            } else if (mat.japanese_status === 'indonesian_only_pending_hondai') {
              stats.pendingHondaiMaterials++
            } else if (mat.japanese_status === 'hondai_reference_needs_review') {
              stats.needsReviewHondaiMaterials++
            }

            // Single Source of Truth FK checks
            const hasWordRef = isNonEmptyString(mat?.word_id)
            const hasSentenceRef = isNonEmptyString(mat?.sentence_id)
            if (hasWordRef && hasSentenceRef) {
              errors.push(`${mLoc} Tidak boleh mengisi "word_id" dan "sentence_id" sekaligus.`)
            }
            if (hasWordRef && !wordIds.has(mat.word_id)) {
              errors.push(
                `${mLoc} Referensi word_id "${mat.word_id}" tidak ditemukan di bank_words (sertakan file bab sebelumnya atau --known-bank).`,
              )
            }
            if (hasSentenceRef && !sentenceIds.has(mat.sentence_id)) {
              errors.push(
                `${mLoc} Referensi sentence_id "${mat.sentence_id}" tidak ditemukan di bank_sentences.`,
              )
            }
            if (mat?.is_remember === true) {
              stats.rememberMaterials++
              if (!hasWordRef && !hasSentenceRef) {
                errors.push(
                  `${mLoc} Materi Remember wajib merujuk "word_id" atau "sentence_id" agar hemat RAM & bebas duplikasi bank.`,
                )
              }
            }

            // TTS cleanliness check (skip audio_text check only if pending_hondai)
            if (mat?.japanese_status !== 'indonesian_only_pending_hondai') {
              if (!isNonEmptyString(mat?.audio_text)) {
                errors.push(`${mLoc} "audio_text" wajib diisi eksplisit untuk TTS ja-JP.`)
              } else {
                for (const { regex, label } of AUDIO_ARTIFACT_PATTERNS) {
                  if (regex.test(mat.audio_text)) {
                    errors.push(`${mLoc} "audio_text" masih mengandung artefak cetak (${label}): "${mat.audio_text}".`)
                  }
                }
              }
            }

            // Anti-spoiler check
            if (hasRomajiSpoilerInMeaning(mat?.reading, mat?.meaning, mat?.content_type)) {
              errors.push(
                `${mLoc} Anti-spoiler: "meaning" membocorkan romaji di dalam tanda kurung ("${mat.meaning}").`,
              )
            }
          }
        }

        if (
          nodeMaterialsCount < LIMITS.MIN_MATERIALS_PER_NODE ||
          nodeMaterialsCount > LIMITS.MAX_MATERIALS_PER_NODE
        ) {
          errors.push(
            `${sLoc} Total materi di dalam Node (${nodeMaterialsCount}) harus di rentang ${LIMITS.MIN_MATERIALS_PER_NODE}-${LIMITS.MAX_MATERIALS_PER_NODE} (hard cap <= ${LIMITS.MAX_MATERIALS_PER_NODE} agar tidak membosankan).`,
          )
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats,
  }
}

export function loadJsonEntries(filePaths) {
  return filePaths.map((fp) => {
    const abs = path.resolve(fp)
    const raw = fs.readFileSync(abs, 'utf8')
    return {
      filePath: abs,
      data: JSON.parse(raw),
    }
  })
}

function runCli() {
  const args = process.argv.slice(2)
  const filePaths = []
  const refBankPaths = []
  let allowShortNode = false
  let allowExtendedTopics = false

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--allow-short-node') allowShortNode = true
    else if (arg === '--allow-extended-topics') allowExtendedTopics = true
    else if (arg === '--ref-bank') {
      const next = args[++i]
      if (next) refBankPaths.push(next)
    } else if (arg === '-h' || arg === '--help') {
      console.log(
        'Usage: node prisma/minna/schema.validator.mjs [--ref-bank prev.json ...] [--allow-short-node] [--allow-extended-topics] <file1.json> [file2.json ...]',
      )
      process.exit(0)
    } else {
      filePaths.push(arg)
    }
  }

  if (filePaths.length === 0) {
    console.error('Error: sertakan minimal 1 file JSON untuk divalidasi.')
    process.exit(1)
  }

  const knownWordIds = new Set()
  const knownSentenceIds = new Set()
  for (const { data } of loadJsonEntries(refBankPaths)) {
    for (const w of data?.bank_words ?? []) {
      if (w?.id) knownWordIds.add(w.id)
    }
    for (const s of data?.bank_sentences ?? []) {
      if (s?.id) knownSentenceIds.add(s.id)
    }
  }

  const entries = loadJsonEntries(filePaths)
  const result = validateMinnaPayloads(entries, {
    allowShortNode,
    allowExtendedTopics,
    knownWordIds,
    knownSentenceIds,
  })

  console.log('=== Validasi Minna no Nihongo I (AwanNippon) ===')
  console.log(
    `Ringkasan: ${result.stats.files} file | ${result.stats.units} Unit | ${result.stats.nodes} Node | ${result.stats.topics} Segmen Ring | ${result.stats.materials} Materi (${result.stats.rememberMaterials} Remember) | Bank: ${result.stats.bankWords} kata, ${result.stats.bankSentences} kalimat`,
  )

  if (result.warnings.length > 0) {
    console.log(`\nPeringatan (${result.warnings.length}):`)
    for (const w of result.warnings) console.log(`  [WARN] ${w}`)
  }

  if (result.errors.length > 0) {
    console.error(`\nGagal validasi (${result.errors.length} error):`)
    for (const e of result.errors) console.error(`  [ERROR] ${e}`)
    process.exit(1)
  }

  console.log('\nStatus: VALID (0 error).')
}

const __filename = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  runCli()
}
