import type { SegmentAiRawOutput } from '../aiSegmentTypes'
import { AiFriendlyError, getGoogleApiKey } from '../geminiWordHints'
import { extractJsonObject } from '../openRouterWordHints'

export const GEMINI_SEGMENT_MODEL_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
] as const

export interface GeminiSegmentCallParams {
  models?: readonly string[]
  systemPrompt: string
  userPayloadJson: string
  timeoutMs?: number
}

export interface GeminiSegmentCallResult {
  parsed: SegmentAiRawOutput | null
  modelUsed: string | null
  hitRateLimit: boolean
  hasApiKey: boolean
}

function resolveCandidateModels(models?: readonly string[]): string[] {
  const unique: string[] = []
  const source = models && models.length > 0 ? models : GEMINI_SEGMENT_MODEL_ORDER
  for (const raw of source) {
    const clean = raw.trim()
    if (clean && !unique.includes(clean)) {
      unique.push(clean)
    }
  }
  return unique.length > 0 ? unique : [...GEMINI_SEGMENT_MODEL_ORDER]
}

/**
 * Calls Google Gemini REST API in structured JSON mode to generate a segment
 * material draft preview. Never writes to the database and never leaks raw
 * HTTP/quota errors to end users.
 */
export async function callGeminiForSegmentDraft(
  params: GeminiSegmentCallParams,
): Promise<GeminiSegmentCallResult> {
  const apiKey = getGoogleApiKey()
  if (!apiKey) {
    return {
      parsed: null,
      modelUsed: null,
      hitRateLimit: false,
      hasApiKey: false,
    }
  }

  const candidateModels = resolveCandidateModels(params.models)
  const timeoutMs = Math.max(5_000, Math.min(45_000, params.timeoutMs ?? 25_000))
  let hitRateLimit = false

  for (const model of candidateModels) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent?key=${encodeURIComponent(apiKey)}`

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: params.userPayloadJson }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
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
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> }
        }>
      }

      const textContent =
        json.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? '')
          .join('') || ''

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
        modelUsed: `google:${model}`,
        hitRateLimit,
        hasApiKey: true,
      }
    } catch {
      // Timeout or transient network failure — try next model cleanly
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

export function buildGeminiSegmentFriendlyError(hitRateLimit: boolean): AiFriendlyError {
  if (hitRateLimit) {
    return new AiFriendlyError(
      'Layanan bantuan otomatis Google sedang ramai digunakan. Silakan tunggu sebentar atau pilih alternatif lain.',
      429,
      true,
    )
  }
  return new AiFriendlyError(
    'Layanan bantuan otomatis Google belum berhasil menyusun draf materi saat ini. Silakan coba lagi sebentar lagi.',
    503,
    false,
  )
}
