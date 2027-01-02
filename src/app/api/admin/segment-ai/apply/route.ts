import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import type {
  SegmentAiApplyResponse,
  SegmentAiSaveMode,
} from '@/lib/aiSegmentTypes'
import { sanitizeSegmentAudioText } from '@/lib/ai/segmentDraftValidator'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { normalizeExerciseTypes } from '@/lib/exerciseTypes'
import {
  containsKanji,
  normalizeFuriganaOkurigana,
  stripRubyBrackets,
} from '@/lib/openRouterWordHints'
import prisma from '@/lib/prisma'
import { runWithDeadlockRetry } from '@/lib/prismaRetry'
import { canEditTopic, forbiddenResponse } from '@/lib/rbac'
import { sanitizeWordHints } from '@/lib/wordHintsSchema'

const MAX_APPLY_MATERIALS = 50

function cleanOptional(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLen) : null
}

function cleanContentType(value: unknown): 'auto' | 'character' | 'word' | 'sentence' {
  return value === 'character' || value === 'word' || value === 'sentence'
    ? value
    : 'auto'
}

/**
 * Persists admin-reviewed AI draft materials (and optional exercise_types)
 * into existing `topic_materials` & `section_topics` tables inside a single
 * atomic Prisma transaction with deadlock retry.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, message: 'Permintaan tidak diizinkan.' },
      { status: 403 },
    )
  }

  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { ok: false, message: 'Format permintaan tidak valid.' },
        { status: 400 },
      )
    }

    const topicId = String(body.topicId ?? '').trim()
    if (!topicId) {
      return NextResponse.json(
        { ok: false, message: 'Segmen pembahasan wajib dipilih.' },
        { status: 400 },
      )
    }

    const mode: SegmentAiSaveMode | null =
      body.mode === 'append' || body.mode === 'replace' ? body.mode : null
    if (!mode) {
      return NextResponse.json(
        { ok: false, message: 'Mode simpan harus "append" atau "replace".' },
        { status: 400 },
      )
    }

    if (mode === 'replace' && body.confirmReplace !== true) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Konfirmasi penggantian isi segmen diperlukan sebelum menyimpan.',
        },
        { status: 400 },
      )
    }

    const parentTopic = await prisma.sectionTopic.findUnique({
      where: { id: topicId },
      select: {
        id: true,
        languageId: true,
        exerciseTypes: true,
        language: { select: { code: true } },
      },
    })
    if (!parentTopic) {
      return NextResponse.json(
        { ok: false, message: 'Segmen pembahasan tidak ditemukan.' },
        { status: 404 },
      )
    }

    if (!(await canEditTopic(auth.user, parentTopic.id))) {
      return forbiddenResponse(
        'Anda belum memiliki izin untuk menyimpan materi pada segmen ini.',
      )
    }

    const rawMaterials = Array.isArray(body.materials) ? body.materials : []
    if (rawMaterials.length === 0) {
      return NextResponse.json(
        { ok: false, message: 'Pilih minimal 1 materi yang layak disimpan.' },
        { status: 400 },
      )
    }

    const isJapanese = parentTopic.language.code.toLowerCase() === 'ja'

    // Collect candidate FK IDs and verify they belong to the same language
    const requestedWordIds = new Set<string>()
    const requestedSentenceIds = new Set<string>()
    for (const raw of rawMaterials.slice(0, MAX_APPLY_MATERIALS)) {
      if (!raw || typeof raw !== 'object') continue
      const rec = raw as Record<string, unknown>
      const wId = cleanOptional(rec.wordId, 120)
      const sId = cleanOptional(rec.sentenceId, 120)
      if (wId) requestedWordIds.add(wId)
      if (sId) requestedSentenceIds.add(sId)
    }

    const [validWords, validSentences] = await Promise.all([
      requestedWordIds.size > 0
        ? prisma.hiraganaWord.findMany({
            where: {
              id: { in: Array.from(requestedWordIds) },
              languageId: parentTopic.languageId,
            },
            select: { id: true },
          })
        : Promise.resolve([]),
      requestedSentenceIds.size > 0
        ? prisma.readingSentence.findMany({
            where: {
              id: { in: Array.from(requestedSentenceIds) },
              languageId: parentTopic.languageId,
            },
            select: { id: true },
          })
        : Promise.resolve([]),
    ])

    const validWordIdSet = new Set(validWords.map((w) => w.id))
    const validSentenceIdSet = new Set(validSentences.map((s) => s.id))

    const sanitizedRows: Array<{
      wordId: string | null
      sentenceId: string | null
      expression: string
      kanjiForm: string | null
      furigana: string | null
      wordHints?: Prisma.InputJsonValue
      contentType: 'auto' | 'character' | 'word' | 'sentence'
      reading: string | null
      meaning: string
      exampleNote: string | null
      audioUrl: string | null
      audioText: string
      isActive: boolean
    }> = []

    for (const raw of rawMaterials.slice(0, MAX_APPLY_MATERIALS)) {
      if (!raw || typeof raw !== 'object') continue
      const rec = raw as Record<string, unknown>
      const expression = String(rec.expression ?? '').trim().slice(0, 240)
      const meaning = String(rec.meaning ?? '').trim().slice(0, 400)
      if (!expression || !meaning) continue

      const rawWordId = cleanOptional(rec.wordId, 120)
      const rawSentenceId = cleanOptional(rec.sentenceId, 120)
      const wordId = rawWordId && validWordIdSet.has(rawWordId) ? rawWordId : null
      const sentenceId =
        !wordId && rawSentenceId && validSentenceIdSet.has(rawSentenceId)
          ? rawSentenceId
          : null

      let kanjiForm: string | null = null
      let furigana: string | null = null
      if (isJapanese) {
        const rawKanji = cleanOptional(rec.kanjiForm, 240)
        if (rawKanji) {
          const stripped = stripRubyBrackets(rawKanji)
          if (containsKanji(stripped)) kanjiForm = stripped
        }
        const rawFuri = cleanOptional(rec.furigana, 500)
        if (kanjiForm && rawFuri && containsKanji(rawFuri)) {
          furigana = normalizeFuriganaOkurigana(rawFuri)
        }
      }

      const cleanedHints = sanitizeWordHints(rec.wordHints, { isJapanese })
      const rawAudioText = cleanOptional(rec.audioText, 300)
      const audioSanitized = sanitizeSegmentAudioText(rawAudioText, expression)

      sanitizedRows.push({
        wordId,
        sentenceId,
        expression,
        kanjiForm,
        furigana,
        ...(cleanedHints
          ? { wordHints: cleanedHints as unknown as Prisma.InputJsonValue }
          : {}),
        contentType: cleanContentType(rec.contentType),
        reading: cleanOptional(rec.reading, 200),
        meaning,
        exampleNote: cleanOptional(rec.exampleNote, 800),
        audioUrl: cleanOptional(rec.audioUrl, 500),
        audioText: audioSanitized.cleaned || expression,
        isActive: typeof rec.isActive === 'boolean' ? rec.isActive : true,
      })
    }

    if (sanitizedRows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Setiap materi wajib memiliki ungkapan dan arti yang tidak kosong.',
        },
        { status: 400 },
      )
    }

    const updateExerciseTypes = body.updateExerciseTypes === true
    const nextExerciseTypes =
      updateExerciseTypes && Array.isArray(body.exerciseTypes)
        ? normalizeExerciseTypes(body.exerciseTypes)
        : parentTopic.exerciseTypes

    const txResult = await runWithDeadlockRetry(() =>
      prisma.$transaction(
        async (tx) => {
          let deletedCount = 0
          let skippedCount = 0
          let nextOrder = 1
          const seenExprs = new Set<string>()

          if (mode === 'replace') {
            const del = await tx.topicMaterial.deleteMany({
              where: { topicId: parentTopic.id },
            })
            deletedCount = del.count
          } else {
            const existing = await tx.topicMaterial.findMany({
              where: { topicId: parentTopic.id },
              select: { expression: true, sortOrder: true },
            })
            for (const row of existing) {
              seenExprs.add(row.expression.trim().toLowerCase())
            }
            nextOrder = existing.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 1
          }

          const stamp = Date.now().toString(36)
          const rowsToCreate: Prisma.TopicMaterialCreateManyInput[] = []

          for (let i = 0; i < sanitizedRows.length; i++) {
            const row = sanitizedRows[i]
            const key = row.expression.trim().toLowerCase()
            if (seenExprs.has(key)) {
              skippedCount++
              continue
            }
            seenExprs.add(key)

            rowsToCreate.push({
              id: `tm-${stamp}-${i}-${Math.random().toString(36).slice(2, 6)}`,
              topicId: parentTopic.id,
              languageId: parentTopic.languageId,
              wordId: row.wordId,
              sentenceId: row.sentenceId,
              expression: row.expression,
              kanjiForm: row.kanjiForm,
              furigana: row.furigana,
              ...(row.wordHints ? { wordHints: row.wordHints } : {}),
              contentType: row.contentType,
              reading: row.reading,
              meaning: row.meaning,
              exampleNote: row.exampleNote,
              audioUrl: row.audioUrl,
              audioText: row.audioText,
              sortOrder: nextOrder++,
              isActive: row.isActive,
              createdBy: auth.user.id,
            })
          }

          let createdCount = 0
          if (rowsToCreate.length > 0) {
            const inserted = await tx.topicMaterial.createMany({
              data: rowsToCreate,
            })
            createdCount = inserted.count
          }

          if (updateExerciseTypes && Array.isArray(body.exerciseTypes)) {
            await tx.sectionTopic.update({
              where: { id: parentTopic.id },
              data: { exerciseTypes: nextExerciseTypes },
            })
          }

          const totalMaterials = await tx.topicMaterial.count({
            where: { topicId: parentTopic.id },
          })

          return {
            createdCount,
            skippedCount,
            deletedCount,
            totalMaterials,
          }
        },
        { maxWait: 10_000, timeout: 25_000 },
      ),
    )

    const payload: SegmentAiApplyResponse = {
      ok: true,
      mode,
      createdCount: txResult.createdCount,
      skippedCount: txResult.skippedCount,
      deletedCount: txResult.deletedCount,
      totalMaterials: txResult.totalMaterials,
      exerciseTypes: nextExerciseTypes,
    }

    return NextResponse.json(payload)
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Gagal menyimpan perubahan materi segmen.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
