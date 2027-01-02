import type { SegmentAiRawOutput } from '../aiSegmentTypes'
import { AiFriendlyError } from '../geminiWordHints'
import {
  extractJsonObject,
  getOpenRouterApiKey,
  OPENROUTER_FREE_MODELS,
} from '../openRouterWordHints'

const ALLOWED_OPENROUTER_MODEL_IDS = new Set(OPENROUTER_FREE_MODELS.map((m) => m.id))

export interface OpenRouterSegmentCallParams {
  models?: readonly string[]
  systemPrompt: string
  userPayloadJson: string
  referer?: string
  timeoutMs?: number
  maxCandidates?: number
}

export interface OpenRouterSegmentCallResult {
  parsed: SegmentAiRawOutput | null
  modelUsed: string | null
  hitRateLimit: boolean
  hasApiKey: boolean
}

function resolveOpenRouterCandidateModels(models?: readonly string[]): string[] {
  const order: string[] = []
  if (models && models.length > 0) {
    for (const raw of models) {
      const clean = raw.trim()
      if (clean && ALLOWED_OPENROUTER_MODEL_IDS.has(clean) && !order.includes(clean)) {
        order.push(clean)
      }
    }
  }
  const envDefault = process.env.OPENROUTER_MODEL?.trim() || ''
  if (
    envDefault &&
    ALLOWED_OPENROUTER_MODEL_IDS.has(envDefault) &&
    !order.includes(envDefault)
  ) {
    order.push(envDefault)
  }
  for (const m of OPENROUTER_FREE_MODELS) {
    if (!order.includes(m.id)) order.push(m.id)
  }
  return order
}

/**
 * Calls OpenRouter chat completions using free allowlisted models to generate
 * a structured JSON segment material draft preview. Never writes to DB and
 * never leaks raw provider errors.
 */
export async function callOpenRouterForSegmentDraft(
  params: OpenRouterSegmentCallParams,
): Promise<OpenRouterSegmentCallResult> {
  const apiKey = getOpenRouterApiKey()
  if (!apiKey) {
    return {
      parsed: null,
      modelUsed: null,
      hitRateLimit: false,
      hasApiKey: false,
    }
  }

  const candidateModels = resolveOpenRouterCandidateModels(params.models)
  const maxCandidates = Math.max(1, Math.min(candidateModels.length, params.maxCandidates ?? 6))
  const timeoutMs = Math.max(5_000, Math.min(45_000, params.timeoutMs ?? 25_000))
  let hitRateLimit = false

  for (const model of candidateModels.slice(0, maxCandidates)) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': params.referer || 'https://awannippon.local',
          'X-Title': 'AwanNippon Admin Segment AI Editor',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 3200,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPayloadJson },
          ],
        }),
        signal: controller.signal,
      })

      if (!response.ok) {
        if (response.status === 429 || response.status === 503) {
          hitRateLimit = true
        }
        continue
      }

      const json = (await response.json()) as {
        choices?: Array<{
          message?: { content?: string | Array<{ text?: string }> }
        }>
      }
      const rawContent = json.choices?.[0]?.message?.content
      const textContent =
        typeof rawContent === 'string'
          ? rawContent
          : Array.isArray(rawContent)
            ? rawContent.map((part) => part.text ?? '').join('\n')
            : ''

      const parsedObj = extractJsonObject(textContent)
      if (
        !parsedObj ||
        !Array.isArray(parsedObj.materials) ||
        parsedObj.materials.length === 0
      ) {
        continue
      }

      return {
        parsed: parsedObj as SegmentAiRawOutput,
        modelUsed: `openrouter:${model}`,
        hitRateLimit,
        hasApiKey: true,
      }
    } catch {
      // Timeout or network issue — try next free model cleanly
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return {
    parsed: null,
    modelUsed: null,
    hitRateLimit,
    hasApiKey: true,
  }
}

export function buildOpenRouterSegmentFriendlyError(hitRateLimit: boolean): AiFriendlyError {
  if (hitRateLimit) {
    return new AiFriendlyError(
      'Layanan bantuan alternatif sedang ramai digunakan. Silakan coba lagi sebentar lagi atau pilih Google.',
      429,
      true,
    )
  }
  return new AiFriendlyError(
    'Layanan bantuan alternatif belum berhasil menyusun draf materi saat ini. Silakan coba lagi sebentar lagi.',
    503,
    false,
  )
}
