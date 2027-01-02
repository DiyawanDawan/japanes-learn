import type {
  SegmentAiProviderChoice,
  SegmentAiRawOutput,
} from '../aiSegmentTypes'
import { AiFriendlyError, getGoogleApiKey } from '../geminiWordHints'
import { getOpenRouterApiKey } from '../openRouterWordHints'
import {
  callGeminiForSegmentDraft,
  GEMINI_SEGMENT_MODEL_ORDER,
} from './geminiSegmentClient'
import { callOpenRouterForSegmentDraft } from './openRouterSegmentClient'

export const SEGMENT_AI_MODEL_CATALOG: ReadonlyArray<
  Omit<SegmentAiProviderChoice, 'available'>
> = [
  { id: 'auto', label: 'Otomatis (Disarankan)', provider: 'auto' },
  {
    id: 'google',
    label: 'Google Gemini (Otomatis)',
    provider: 'google',
  },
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
    id: 'openrouter',
    label: 'OpenRouter (Otomatis)',
    provider: 'openrouter',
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

export function listAvailableSegmentAiChoices(): SegmentAiProviderChoice[] {
  const hasGoogle = Boolean(getGoogleApiKey())
  const hasOpenRouter = Boolean(getOpenRouterApiKey())

  return SEGMENT_AI_MODEL_CATALOG.map((item) => {
    const available =
      item.provider === 'auto'
        ? hasGoogle || hasOpenRouter
        : item.provider === 'google'
          ? hasGoogle
          : hasOpenRouter
    return { ...item, available }
  }).filter((item) => item.available)
}

export interface SegmentAiOrchestratorParams {
  providerChoiceId?: string
  systemPrompt: string
  userPayloadJson: string
  referer?: string
  allowCrossProviderFallback?: boolean
  timeoutMs?: number
}

export interface SegmentAiOrchestratorResult {
  parsed: SegmentAiRawOutput
  providerUsed: string
  usedFallback: boolean
}

function parseProviderSelection(rawChoiceId?: string): {
  provider: 'auto' | 'google' | 'openrouter'
  specificModel?: string
} {
  const raw = (rawChoiceId || 'auto').trim()
  if (!raw || raw === 'auto') {
    return { provider: 'auto' }
  }
  if (raw === 'google') {
    return { provider: 'google' }
  }
  if (raw === 'openrouter') {
    return { provider: 'openrouter' }
  }
  if (raw.startsWith('google:')) {
    const model = raw.slice('google:'.length).trim()
    return { provider: 'google', specificModel: model || undefined }
  }
  if (raw.startsWith('openrouter:')) {
    const model = raw.slice('openrouter:'.length).trim()
    return { provider: 'openrouter', specificModel: model || undefined }
  }
  return { provider: 'auto' }
}

/**
 * Generates a raw structured JSON segment material draft using the chosen
 * provider (Google Gemini or OpenRouter) with automatic cross-provider fallback
 * when the primary provider is busy or unreachable.
 */
export async function generateSegmentDraftAuto(
  params: SegmentAiOrchestratorParams,
): Promise<SegmentAiOrchestratorResult> {
  const hasGoogle = Boolean(getGoogleApiKey())
  const hasOpenRouter = Boolean(getOpenRouterApiKey())

  if (!hasGoogle && !hasOpenRouter) {
    throw new AiFriendlyError(
      'Layanan bantuan otomatis belum diaktifkan di server. Hubungi pengelola untuk menyiapkan kunci API.',
      503,
      false,
    )
  }

  const selection = parseProviderSelection(params.providerChoiceId)
  const allowFallback = params.allowCrossProviderFallback !== false
  let anyRateLimit = false

  const tryGoogle = async (specificModel?: string) => {
    if (!hasGoogle) return null
    const models = specificModel
      ? [specificModel, ...GEMINI_SEGMENT_MODEL_ORDER.filter((m) => m !== specificModel)]
      : GEMINI_SEGMENT_MODEL_ORDER
    const res = await callGeminiForSegmentDraft({
      models,
      systemPrompt: params.systemPrompt,
      userPayloadJson: params.userPayloadJson,
      timeoutMs: params.timeoutMs,
    })
    if (res.hitRateLimit) anyRateLimit = true
    if (res.parsed && res.modelUsed) {
      return { parsed: res.parsed, providerUsed: res.modelUsed }
    }
    return null
  }

  const tryOpenRouter = async (specificModel?: string) => {
    if (!hasOpenRouter) return null
    const res = await callOpenRouterForSegmentDraft({
      models: specificModel ? [specificModel] : undefined,
      systemPrompt: params.systemPrompt,
      userPayloadJson: params.userPayloadJson,
      referer: params.referer,
      timeoutMs: params.timeoutMs,
    })
    if (res.hitRateLimit) anyRateLimit = true
    if (res.parsed && res.modelUsed) {
      return { parsed: res.parsed, providerUsed: res.modelUsed }
    }
    return null
  }

  if (selection.provider === 'openrouter') {
    const primary = await tryOpenRouter(selection.specificModel)
    if (primary) {
      return { ...primary, usedFallback: false }
    }
    if (allowFallback && hasGoogle) {
      const fb = await tryGoogle()
      if (fb) {
        return { ...fb, usedFallback: true }
      }
    }
  } else {
    // 'auto' or 'google' — try Google Gemini first, then fall back to OpenRouter
    const primary = await tryGoogle(selection.specificModel)
    if (primary) {
      return { ...primary, usedFallback: false }
    }
    if ((selection.provider === 'auto' || allowFallback) && hasOpenRouter) {
      const fb = await tryOpenRouter()
      if (fb) {
        return {
          ...fb,
          usedFallback: hasGoogle,
        }
      }
    }
  }

  if (anyRateLimit) {
    throw new AiFriendlyError(
      'Layanan bantuan otomatis sedang ramai digunakan saat ini. Silakan tunggu sebentar lalu coba lagi.',
      429,
      true,
    )
  }

  throw new AiFriendlyError(
    'Layanan bantuan otomatis belum berhasil menyusun draf materi. Silakan coba lagi sebentar lagi.',
    503,
    false,
  )
}
