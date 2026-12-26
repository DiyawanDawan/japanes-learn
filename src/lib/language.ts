import prisma from '@/lib/prisma'

export const DEFAULT_LANGUAGE_ID = 'lang-ja'
export const DEFAULT_LANGUAGE_CODE = 'ja'

export interface ResolvedLanguage {
  id: string
  code: string
  name: string
  nativeName: string
  flagEmoji: string
  iconUrl: string | null
  ttsLocale: string
  isActive: boolean
  sortOrder: number
  createdBy?: string | null
}

/**
 * Resolves a language by code (e.g. 'ja', 'en') or id (e.g. 'lang-ja').
 * Falls back to Bahasa Jepang ('ja') when no parameter is provided.
 */
export async function resolveLanguage(
  langParam?: string | null,
  options?: { allowInactive?: boolean },
): Promise<ResolvedLanguage> {
  const raw = (langParam || '').trim()
  const allowInactive = options?.allowInactive ?? false

  if (raw) {
    const found = await prisma.language.findFirst({
      where: {
        OR: [{ id: raw }, { code: raw.toLowerCase() }],
        ...(allowInactive ? {} : { isActive: true }),
      },
    })
    if (found) return found
  }

  const fallback = await prisma.language.findFirst({
    where: { OR: [{ code: DEFAULT_LANGUAGE_CODE }, { id: DEFAULT_LANGUAGE_ID }] },
    orderBy: { sortOrder: 'asc' },
  })
  if (fallback) return fallback

  return {
    id: DEFAULT_LANGUAGE_ID,
    code: DEFAULT_LANGUAGE_CODE,
    name: 'Bahasa Jepang',
    nativeName: '日本語',
    flagEmoji: '🇯🇵',
    iconUrl: null,
    ttsLocale: 'ja-JP',
    isActive: true,
    sortOrder: 1,
  }
}

/**
 * Strict lookup by code or id. Returns null instead of silently falling back
 * to Japanese when a caller explicitly specifies a language parameter.
 */
export async function resolveLanguageStrict(
  langParam: string | null | undefined,
  options?: { allowInactive?: boolean },
): Promise<ResolvedLanguage | null> {
  const raw = (langParam || '').trim()
  if (!raw) return null
  const allowInactive = options?.allowInactive ?? false
  return prisma.language.findFirst({
    where: {
      OR: [{ id: raw }, { code: raw.toLowerCase() }],
      ...(allowInactive ? {} : { isActive: true }),
    },
  })
}

export function extractLanguageParam(request: Request, body?: Record<string, unknown>): string | null {
  const { searchParams } = new URL(request.url)
  const fromQuery =
    searchParams.get('languageId')?.trim() || searchParams.get('lang')?.trim() || null
  if (fromQuery) return fromQuery
  if (body) {
    const fromBody =
      (typeof body.languageId === 'string' && body.languageId.trim()) ||
      (typeof body.lang === 'string' && body.lang.trim()) ||
      (typeof body.languageCode === 'string' && body.languageCode.trim()) ||
      null
    if (fromBody) return fromBody
  }
  return null
}
