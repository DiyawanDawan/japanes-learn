#!/usr/bin/env node
/**
 * Generator SQL PostgreSQL Idempoten — Minna no Nihongo I (Edisi 2) ke Supabase AwanNippon
 *
 * Fitur:
 * - Menjalankan validasi penuh (schema.validator.mjs) sebelum menulis SQL
 * - Single Source of Truth: upsert ke "HiraganaWord" & "ReadingSentence" lebih dulu,
 *   lalu resolve FK word_id / sentence_id pada "topic_materials" berdasarkan unique key
 *   ("languageId", "word") / ("languageId", "sentence") agar aman walau baris sudah ada di DB!
 * - Mematuhi RBAC Default Deny (created_by = super_admin subquery) & updated_at = CURRENT_TIMESTAMP
 * - Transaksi atomik BEGIN ... COMMIT + ON CONFLICT DO UPDATE (100% idempoten)
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadJsonEntries, validateMinnaPayloads } from './schema.validator.mjs'

const SUPER_ADMIN_SUBQUERY = `(SELECT "id" FROM "User" WHERE "role"::TEXT = 'super_admin' ORDER BY "createdAt" ASC LIMIT 1)`

function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL'
  return `'${String(val).replace(/'/g, "''")}'`
}

function sqlBool(val, fallback = true) {
  return (typeof val === 'boolean' ? val : fallback) ? 'true' : 'false'
}

function sqlInt(val, fallback = 1) {
  const n = Number(val)
  return Number.isFinite(n) ? String(Math.round(n)) : String(fallback)
}

function sqlTextArray(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return `ARRAY[]::TEXT[]`
  return `ARRAY[${arr.map((x) => sqlStr(x)).join(', ')}]::TEXT[]`
}

export function generateMinnaSql(entries, refBankEntries = []) {
  const lines = []
  const wordById = new Map()
  const sentenceById = new Map()
  const refWordById = new Map()
  const refSentenceById = new Map()
  let skippedPendingCount = 0

  for (const { data } of refBankEntries) {
    const langId = data.language_id || 'lang-ja'
    for (const w of data.bank_words ?? []) {
      refWordById.set(w.id, { ...w, language_id: langId })
    }
    for (const s of data.bank_sentences ?? []) {
      refSentenceById.set(s.id, { ...s, language_id: langId })
    }
  }

  for (const { data } of entries) {
    const langId = data.language_id || 'lang-ja'
    for (const w of data.bank_words ?? []) {
      wordById.set(w.id, { ...w, language_id: langId })
      refWordById.set(w.id, { ...w, language_id: langId })
    }
    for (const s of data.bank_sentences ?? []) {
      sentenceById.set(s.id, { ...s, language_id: langId })
      refSentenceById.set(s.id, { ...s, language_id: langId })
    }
  }

  const sourceNames = entries.map((e) => path.basename(e.filePath)).join(', ')
  lines.push(`-- ============================================================================`)
  lines.push(`-- Seed SQL Idempoten: Minna no Nihongo I (Edisi 2) — AwanNippon`)
  lines.push(`-- Sumber JSON: ${sourceNames}`)
  lines.push(`-- Arsitektur: Single Source of Truth (HiraganaWord + ReadingSentence + FK)`)
  lines.push(`-- ============================================================================`)
  lines.push('')
  lines.push('BEGIN;')
  lines.push('')
  lines.push(`-- 0. Pastikan bahasa target ('lang-ja') tersedia`)
  lines.push(
    `INSERT INTO "languages" ("id", "code", "name", "native_name", "flag_emoji", "tts_locale", "is_active", "sort_order", "updated_at")`,
  )
  lines.push(
    `VALUES ('lang-ja', 'ja', 'Bahasa Jepang', '日本語', '🇯🇵', 'ja-JP', true, 1, CURRENT_TIMESTAMP)`,
  )
  lines.push(`ON CONFLICT ("id") DO NOTHING;`)
  lines.push('')

  // 1. Bank Words ("HiraganaWord")
  const allWords = Array.from(wordById.values())
  if (allWords.length > 0) {
    lines.push(`-- 1. Upsert Tabel Bank Kata ("HiraganaWord") — ${allWords.length} entri unik`)
    for (const w of allWords) {
      lines.push(
        `INSERT INTO "HiraganaWord" ("id", "languageId", "word", "chars", "romaji", "phonetic", "wordType", "meaningId", "category", "script", "level", "order")`,
      )
      lines.push(
        `VALUES (${sqlStr(w.id)}, ${sqlStr(w.language_id)}, ${sqlStr(w.word)}, ${sqlTextArray(w.chars)}, ${sqlStr(w.romaji)}, ${sqlStr(w.phonetic ?? null)}, ${sqlStr(w.word_type ?? null)}, ${sqlStr(w.meaning_id)}, ${sqlStr(w.category)}, ${sqlStr(w.script)}, ${sqlInt(w.level, 1)}, ${sqlInt(w.order, 1)})`,
      )
      lines.push(
        `ON CONFLICT ("languageId", "word") DO UPDATE SET "chars" = EXCLUDED."chars", "romaji" = EXCLUDED."romaji", "phonetic" = COALESCE(EXCLUDED."phonetic", "HiraganaWord"."phonetic"), "wordType" = COALESCE(EXCLUDED."wordType", "HiraganaWord"."wordType"), "meaningId" = CASE WHEN "HiraganaWord"."meaningId" IS NULL OR "HiraganaWord"."meaningId" = '' THEN EXCLUDED."meaningId" WHEN POSITION(LOWER(EXCLUDED."meaningId") IN LOWER("HiraganaWord"."meaningId")) > 0 THEN "HiraganaWord"."meaningId" WHEN POSITION(LOWER("HiraganaWord"."meaningId") IN LOWER(EXCLUDED."meaningId")) > 0 THEN EXCLUDED."meaningId" ELSE "HiraganaWord"."meaningId" || '; ' || EXCLUDED."meaningId" END, "category" = COALESCE(NULLIF("HiraganaWord"."category", ''), EXCLUDED."category"), "script" = EXCLUDED."script";`,
      )
    }
    lines.push('')
  }

  // 2. Bank Sentences ("ReadingSentence")
  const allSentences = Array.from(sentenceById.values())
  if (allSentences.length > 0) {
    lines.push(`-- 2. Upsert Tabel Bank Kalimat ("ReadingSentence") — ${allSentences.length} entri unik`)
    for (const s of allSentences) {
      lines.push(
        `INSERT INTO "ReadingSentence" ("id", "languageId", "sentence", "romaji", "phonetic", "meaningId", "script", "level", "order", "updatedAt")`,
      )
      lines.push(
        `VALUES (${sqlStr(s.id)}, ${sqlStr(s.language_id)}, ${sqlStr(s.sentence)}, ${sqlStr(s.romaji)}, ${sqlStr(s.phonetic ?? null)}, ${sqlStr(s.meaning_id)}, ${sqlStr(s.script)}, ${sqlInt(s.level, 1)}, ${sqlInt(s.order, 1)}, CURRENT_TIMESTAMP)`,
      )
      lines.push(
        `ON CONFLICT ("languageId", "sentence") DO UPDATE SET "romaji" = EXCLUDED."romaji", "phonetic" = COALESCE(EXCLUDED."phonetic", "ReadingSentence"."phonetic"), "meaningId" = EXCLUDED."meaningId", "script" = EXCLUDED."script", "level" = EXCLUDED."level", "updatedAt" = CURRENT_TIMESTAMP;`,
      )
    }
    lines.push('')
  }

  // 3-6. Units -> Sections (Nodes) -> Topics (Ring Segments) -> Materials
  for (const { data } of entries) {
    const langId = data.language_id || 'lang-ja'
    const levelId = data.level_id || 'level-ja-n5'

    for (const unit of data.units ?? []) {
      lines.push(`-- 3. Unit: ${unit.id} — ${unit.title}`)
      lines.push(
        `INSERT INTO "curriculum_units" ("id", "level_id", "language_id", "unit_number", "title", "description", "guidebook_text", "accent_color", "theme_color", "sequential_lock", "sort_order", "is_active", "created_by", "updated_at")`,
      )
      lines.push(
        `VALUES (${sqlStr(unit.id)}, ${sqlStr(levelId)}, ${sqlStr(langId)}, ${sqlInt(unit.unit_number, 1)}, ${sqlStr(unit.title)}, ${sqlStr(unit.description ?? null)}, ${sqlStr(unit.guidebook_text ?? null)}, ${sqlStr(unit.accent_color ?? '#7d061d')}, ${sqlStr(unit.theme_color ?? unit.accent_color ?? '#7d061d')}, ${sqlBool(unit.sequential_lock, true)}, ${sqlInt(unit.sort_order, unit.unit_number ?? 1)}, ${sqlBool(unit.is_active, true)}, ${SUPER_ADMIN_SUBQUERY}, CURRENT_TIMESTAMP)`,
      )
      lines.push(
        `ON CONFLICT ("id") DO UPDATE SET "level_id" = EXCLUDED."level_id", "unit_number" = EXCLUDED."unit_number", "title" = EXCLUDED."title", "description" = EXCLUDED."description", "guidebook_text" = EXCLUDED."guidebook_text", "accent_color" = EXCLUDED."accent_color", "theme_color" = EXCLUDED."theme_color", "sequential_lock" = EXCLUDED."sequential_lock", "sort_order" = EXCLUDED."sort_order", "is_active" = EXCLUDED."is_active", "updated_at" = CURRENT_TIMESTAMP;`,
      )
      lines.push('')

      for (const sec of unit.sections ?? []) {
        lines.push(`-- 4. Node (unit_sections): ${sec.id} — ${sec.title}`)
        lines.push(
          `INSERT INTO "unit_sections" ("id", "unit_id", "language_id", "title", "description", "node_type", "xp_reward", "sequential_lock", "sort_order", "is_active", "created_by", "updated_at")`,
        )
        lines.push(
          `VALUES (${sqlStr(sec.id)}, ${sqlStr(unit.id)}, ${sqlStr(langId)}, ${sqlStr(sec.title)}, ${sqlStr(sec.description ?? null)}, ${sqlStr(sec.node_type ?? 'star')}, ${sqlInt(sec.xp_reward, 25)}, ${sqlBool(sec.sequential_lock, true)}, ${sqlInt(sec.sort_order, 1)}, ${sqlBool(sec.is_active, true)}, ${SUPER_ADMIN_SUBQUERY}, CURRENT_TIMESTAMP)`,
        )
        lines.push(
          `ON CONFLICT ("id") DO UPDATE SET "unit_id" = EXCLUDED."unit_id", "title" = EXCLUDED."title", "description" = EXCLUDED."description", "node_type" = EXCLUDED."node_type", "xp_reward" = EXCLUDED."xp_reward", "sequential_lock" = EXCLUDED."sequential_lock", "sort_order" = EXCLUDED."sort_order", "is_active" = EXCLUDED."is_active", "updated_at" = CURRENT_TIMESTAMP;`,
        )

        for (const topic of sec.topics ?? []) {
          lines.push(`-- 5. Segmen Ring (section_topics): ${topic.id} — ${topic.title}`)
          lines.push(
            `INSERT INTO "section_topics" ("id", "section_id", "language_id", "title", "subtitle", "exercise_types", "xp_reward", "sort_order", "is_active", "created_by", "updated_at")`,
          )
          lines.push(
            `VALUES (${sqlStr(topic.id)}, ${sqlStr(sec.id)}, ${sqlStr(langId)}, ${sqlStr(topic.title)}, ${sqlStr(topic.subtitle ?? null)}, ${sqlTextArray(topic.exercise_types)}, ${sqlInt(topic.xp_reward, 20)}, ${sqlInt(topic.sort_order, 1)}, ${sqlBool(topic.is_active, true)}, ${SUPER_ADMIN_SUBQUERY}, CURRENT_TIMESTAMP)`,
          )
          lines.push(
            `ON CONFLICT ("id") DO UPDATE SET "section_id" = EXCLUDED."section_id", "title" = EXCLUDED."title", "subtitle" = EXCLUDED."subtitle", "exercise_types" = EXCLUDED."exercise_types", "xp_reward" = EXCLUDED."xp_reward", "sort_order" = EXCLUDED."sort_order", "is_active" = EXCLUDED."is_active", "updated_at" = CURRENT_TIMESTAMP;`,
          )

          for (const mat of topic.materials ?? []) {
            if (mat.japanese_status === 'indonesian_only_pending_hondai') {
              skippedPendingCount++
              lines.push(
                `-- [SKIP pending_hondai] ${mat.id}: menunggu teks Jepang Honsatsu`,
              )
              continue
            }

            let wordIdExpr = 'NULL'
            if (mat.word_id) {
              const bankWord = refWordById.get(mat.word_id)
              if (bankWord) {
                wordIdExpr = `(SELECT "id" FROM "HiraganaWord" WHERE "languageId" = ${sqlStr(langId)} AND "word" = ${sqlStr(bankWord.word)} LIMIT 1)`
              } else {
                wordIdExpr = `(SELECT "id" FROM "HiraganaWord" WHERE "id" = ${sqlStr(mat.word_id)} LIMIT 1)`
              }
            }

            let sentenceIdExpr = 'NULL'
            if (mat.sentence_id) {
              const bankSentence = refSentenceById.get(mat.sentence_id)
              if (bankSentence) {
                sentenceIdExpr = `(SELECT "id" FROM "ReadingSentence" WHERE "languageId" = ${sqlStr(langId)} AND "sentence" = ${sqlStr(bankSentence.sentence)} LIMIT 1)`
              } else {
                sentenceIdExpr = `(SELECT "id" FROM "ReadingSentence" WHERE "id" = ${sqlStr(mat.sentence_id)} LIMIT 1)`
              }
            }

            lines.push(
              `INSERT INTO "topic_materials" ("id", "topic_id", "language_id", "word_id", "sentence_id", "expression", "content_type", "reading", "meaning", "example_note", "audio_url", "audio_text", "sort_order", "is_active", "created_by", "updated_at")`,
            )
            lines.push(
              `VALUES (${sqlStr(mat.id)}, ${sqlStr(topic.id)}, ${sqlStr(langId)}, ${wordIdExpr}, ${sentenceIdExpr}, ${sqlStr(mat.expression)}, ${sqlStr(mat.content_type)}, ${sqlStr(mat.reading ?? null)}, ${sqlStr(mat.meaning)}, ${sqlStr(mat.example_note ?? null)}, ${sqlStr(mat.audio_url ?? null)}, ${sqlStr(mat.audio_text ?? null)}, ${sqlInt(mat.sort_order, 1)}, ${sqlBool(mat.is_active, true)}, ${SUPER_ADMIN_SUBQUERY}, CURRENT_TIMESTAMP)`,
            )
            lines.push(
              `ON CONFLICT ("id") DO UPDATE SET "topic_id" = EXCLUDED."topic_id", "word_id" = EXCLUDED."word_id", "sentence_id" = EXCLUDED."sentence_id", "expression" = EXCLUDED."expression", "content_type" = EXCLUDED."content_type", "reading" = EXCLUDED."reading", "meaning" = EXCLUDED."meaning", "example_note" = EXCLUDED."example_note", "audio_url" = EXCLUDED."audio_url", "audio_text" = EXCLUDED."audio_text", "sort_order" = EXCLUDED."sort_order", "is_active" = EXCLUDED."is_active", "updated_at" = CURRENT_TIMESTAMP;`,
            )
          }
          lines.push('')
        }
      }
    }
  }

  if (skippedPendingCount > 0) {
    lines.push(`-- Total materi dilewati (indonesian_only_pending_hondai): ${skippedPendingCount}`)
    lines.push('')
  }

  lines.push('COMMIT;')
  lines.push('')
  return lines.join('\n')
}

function runCli() {
  const args = process.argv.slice(2)
  const filePaths = []
  const refBankPaths = []
  let outPath = null
  let allowShortNode = false
  let allowExtendedTopics = false

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--out' || arg === '-o') {
      outPath = args[++i]
    } else if (arg === '--ref-bank') {
      const next = args[++i]
      if (next) refBankPaths.push(next)
    } else if (arg === '--allow-short-node') {
      allowShortNode = true
    } else if (arg === '--allow-extended-topics') {
      allowExtendedTopics = true
    } else if (arg === '-h' || arg === '--help') {
      console.log(
        'Usage: node prisma/minna/json_to_sql.mjs [--ref-bank prev.json ...] [--out output.sql] [--allow-short-node] <file1.json> [file2.json ...]',
      )
      process.exit(0)
    } else {
      filePaths.push(arg)
    }
  }

  if (filePaths.length === 0) {
    console.error('Error: sertakan minimal 1 file JSON input.')
    process.exit(1)
  }

  const refBankEntries = loadJsonEntries(refBankPaths)
  const knownWordIds = new Set()
  const knownSentenceIds = new Set()
  for (const { data } of refBankEntries) {
    for (const w of data?.bank_words ?? []) {
      if (w?.id) knownWordIds.add(w.id)
    }
    for (const s of data?.bank_sentences ?? []) {
      if (s?.id) knownSentenceIds.add(s.id)
    }
  }

  const entries = loadJsonEntries(filePaths)
  const validation = validateMinnaPayloads(entries, {
    allowShortNode,
    allowExtendedTopics,
    knownWordIds,
    knownSentenceIds,
  })
  if (!validation.ok) {
    console.error(`Gagal validasi (${validation.errors.length} error). SQL tidak dibuat:`)
    for (const err of validation.errors) console.error(`  [ERROR] ${err}`)
    process.exit(1)
  }

  const sql = generateMinnaSql(entries, refBankEntries)
  if (outPath) {
    const absOut = path.resolve(outPath)
    fs.mkdirSync(path.dirname(absOut), { recursive: true })
    fs.writeFileSync(absOut, sql, 'utf8')
    console.log(
      `Berhasil membuat ${absOut} (${validation.stats.units} Unit, ${validation.stats.nodes} Node, ${validation.stats.topics} Segmen, ${validation.stats.materials} Materi, ${validation.stats.bankWords} Bank Kata, ${validation.stats.bankSentences} Bank Kalimat).`,
    )
  } else {
    process.stdout.write(sql)
  }
}

const __filename = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  runCli()
}
