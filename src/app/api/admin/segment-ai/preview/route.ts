import { NextResponse } from 'next/server'
import {
  SEGMENT_AI_DEFAULT_COUNT,
  SEGMENT_AI_MAX_COUNT,
  SEGMENT_AI_MAX_INSTRUCTION_LEN,
  SEGMENT_AI_MIN_COUNT,
  type SegmentAiMixPreference,
  type SegmentAiPreviewResponse,
} from '@/lib/aiSegmentTypes'
import {
  generateSegmentDraftAuto,
  listAvailableSegmentAiChoices,
} from '@/lib/ai/segmentAiOrchestrator'
import { loadSegmentAiContext } from '@/lib/ai/segmentContextLoader'
import { validateAndMatchSegmentDraft } from '@/lib/ai/segmentDraftValidator'
import { buildSegmentAiPrompt } from '@/lib/ai/segmentPromptBuilder'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { AiFriendlyError } from '@/lib/geminiWordHints'
import { canEditTopic, forbiddenResponse } from '@/lib/rbac'

const VALID_MIX_PREFERENCES = new Set<SegmentAiMixPreference>([
  'balanced',
  'vocab_focus',
  'sentence_focus',
  'with_characters',
])

function parseMixPreference(raw: unknown): SegmentAiMixPreference {
  if (typeof raw === 'string' && VALID_MIX_PREFERENCES.has(raw as SegmentAiMixPreference)) {
    return raw as SegmentAiMixPreference
  }
  return 'balanced'
}

function parseTargetCount(raw: unknown): number {
  const num = Number(raw)
  if (!Number.isFinite(num)) return SEGMENT_AI_DEFAULT_COUNT
  return Math.max(SEGMENT_AI_MIN_COUNT, Math.min(SEGMENT_AI_MAX_COUNT, Math.round(num)))
}

export async function GET() {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  return NextResponse.json({
    ok: true,
    choices: listAvailableSegmentAiChoices(),
  })
}

/**
 * Generates a validated, FK-matched JSON preview draft for a SectionTopic
 * (Segmen Ring). Strictly read-only — NEVER writes to Supabase/Prisma.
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

    if (!(await canEditTopic(auth.user, topicId))) {
      return forbiddenResponse(
        'Anda belum memiliki izin untuk menggunakan bantuan otomatis pada segmen ini.',
      )
    }

    const context = await loadSegmentAiContext(topicId)
    if (!context) {
      return NextResponse.json(
        { ok: false, message: 'Segmen pembahasan tidak ditemukan.' },
        { status: 404 },
      )
    }

    const providerChoiceId =
      typeof body.provider === 'string' && body.provider.trim()
        ? body.provider.trim()
        : 'auto'
    const targetCount = parseTargetCount(body.targetCount)
    const mixPreference = parseMixPreference(body.mixPreference)
    const customInstruction =
      typeof body.customInstruction === 'string'
        ? body.customInstruction.trim().slice(0, SEGMENT_AI_MAX_INSTRUCTION_LEN)
        : undefined

    const prompt = buildSegmentAiPrompt({
      context,
      targetCount,
      mixPreference,
      customInstruction,
    })

    const aiRes = await generateSegmentDraftAuto({
      providerChoiceId,
      systemPrompt: prompt.systemPrompt,
      userPayloadJson: prompt.userPayloadJson,
      referer: request.headers.get('origin') || undefined,
    })

    const validated = validateAndMatchSegmentDraft({
      rawOutput: aiRes.parsed,
      context,
      maxItems: targetCount,
    })

    if (validated.drafts.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          busy: false,
          message:
            'Draf materi yang dihasilkan belum lengkap. Silakan coba buat ulang atau tambahkan instruksi singkat.',
        },
        { status: 502 },
      )
    }

    const payload: SegmentAiPreviewResponse = {
      ok: true,
      topicId: context.topic.id,
      providerUsed: aiRes.providerUsed,
      usedFallback: aiRes.usedFallback,
      rationale: validated.rationale,
      exerciseRationale: validated.exerciseRationale,
      drafts: validated.drafts,
      exerciseTypes: validated.exerciseTypes,
      droppedExerciseTypes: validated.droppedExerciseTypes,
      existingExerciseTypes: context.topic.exerciseTypes,
      diff: validated.diff,
    }

    return NextResponse.json(payload)
  } catch (error: unknown) {
    if (error instanceof AiFriendlyError) {
      return NextResponse.json(
        {
          ok: false,
          busy: error.rateLimited,
          message: error.message,
        },
        { status: error.statusCode },
      )
    }
    return NextResponse.json(
      {
        ok: false,
        busy: false,
        message:
          'Layanan bantuan otomatis sedang tidak tersedia saat ini. Silakan coba lagi sebentar lagi.',
      },
      { status: 500 },
    )
  }
}
