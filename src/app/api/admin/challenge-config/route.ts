import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canEditLanguage, forbiddenResponse, getLanguagePermissions } from '@/lib/rbac'
import prisma from '@/lib/prisma'

const DEFAULT_CONFIG = {
  id: 'default',
  enableChooseChar: true,
  enableMatchPairs: true,
  enableDrawChar: true,
  enableArrangeWord: true,
  enableTypeRomaji: true,
  enableArrangeSentence: true,
  focusQuestionCount: 10,
  lessonCharCount: 5,
  wordQuestionCount: 2,
  sentenceQuestionCount: 1,
  selectedWordIds: [] as string[],
  selectedSentenceIds: [] as string[],
}

function parseIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value.map((v) => String(v).trim()).filter(Boolean)))
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok) return auth.response

  try {
    const language = await resolveLanguage(extractLanguageParam(request), { allowInactive: true })
    const rows = await prisma.$queryRaw<
      Array<{
        id: string
        languageId: string | null
        enableChooseChar: boolean
        enableMatchPairs: boolean
        enableDrawChar: boolean
        enableArrangeWord: boolean
        enableTypeRomaji: boolean
        enableArrangeSentence: boolean
        focusQuestionCount: number
        lessonCharCount: number
        wordQuestionCount: number
        sentenceQuestionCount: number
        selectedWordIds: string[]
        selectedSentenceIds: string[]
      }>
    >`SELECT id, "languageId", "enableChooseChar", "enableMatchPairs", "enableDrawChar", "enableArrangeWord", "enableTypeRomaji", "enableArrangeSentence", "focusQuestionCount", "lessonCharCount", "wordQuestionCount", "sentenceQuestionCount", "selectedWordIds", "selectedSentenceIds" FROM "ChallengeConfig" WHERE "languageId" = ${language.id} OR (id = 'default' AND ${language.code} = 'ja') ORDER BY CASE WHEN "languageId" = ${language.id} THEN 0 ELSE 1 END LIMIT 1`

    const permissions = await getLanguagePermissions(auth.user!, language.id)
    return NextResponse.json({
      ok: true,
      language,
      permissions,
      data: rows[0] ?? { ...DEFAULT_CONFIG, id: `challenge-${language.code}`, languageId: language.id },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat pengaturan challenge.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const language = await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
    if (!(await canEditLanguage(auth.user, language.id))) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah pengaturan challenge bahasa ini.')
    }
    const configId = language.code === 'ja' ? 'default' : `challenge-${language.code}`
    const enableChooseChar = Boolean(body.enableChooseChar ?? true)
    const enableMatchPairs = Boolean(body.enableMatchPairs ?? true)
    const enableDrawChar = Boolean(body.enableDrawChar ?? true)
    const enableArrangeWord = Boolean(body.enableArrangeWord ?? true)
    const enableTypeRomaji = Boolean(body.enableTypeRomaji ?? true)
    const enableArrangeSentence = Boolean(body.enableArrangeSentence ?? true)
    const rawFocusCount = Number(body.focusQuestionCount ?? 10)
    const rawLessonCount = Number(body.lessonCharCount ?? 5)
    const focusQuestionCount = Number.isFinite(rawFocusCount)
      ? Math.max(1, Math.min(30, Math.round(rawFocusCount)))
      : 10
    const lessonCharCount = Number.isFinite(rawLessonCount)
      ? Math.max(1, Math.min(15, Math.round(rawLessonCount)))
      : 5
    const rawWordCount = Number(body.wordQuestionCount ?? 2)
    const rawSentenceCount = Number(body.sentenceQuestionCount ?? 1)
    const wordQuestionCount = Number.isFinite(rawWordCount)
      ? Math.max(0, Math.min(15, Math.round(rawWordCount)))
      : 2
    const sentenceQuestionCount = Number.isFinite(rawSentenceCount)
      ? Math.max(0, Math.min(10, Math.round(rawSentenceCount)))
      : 1
    const selectedWordIds = parseIdList(body.selectedWordIds)
    const selectedSentenceIds = parseIdList(body.selectedSentenceIds)

    if (
      !enableChooseChar &&
      !enableMatchPairs &&
      !enableDrawChar &&
      !enableArrangeWord &&
      !enableTypeRomaji &&
      !enableArrangeSentence
    ) {
      return NextResponse.json(
        { ok: false, message: 'Minimal satu jenis tantangan harus diaktifkan.' },
        { status: 400 },
      )
    }

    await prisma.$executeRaw`
      INSERT INTO "ChallengeConfig" (
        id, "languageId", "enableChooseChar", "enableMatchPairs", "enableDrawChar",
        "enableArrangeWord", "enableTypeRomaji", "enableArrangeSentence",
        "focusQuestionCount", "lessonCharCount", "wordQuestionCount", "sentenceQuestionCount",
        "selectedWordIds", "selectedSentenceIds", "updatedAt"
      ) VALUES (
        ${configId}, ${language.id}, ${enableChooseChar}, ${enableMatchPairs}, ${enableDrawChar},
        ${enableArrangeWord}, ${enableTypeRomaji}, ${enableArrangeSentence},
        ${focusQuestionCount}, ${lessonCharCount}, ${wordQuestionCount}, ${sentenceQuestionCount},
        ${selectedWordIds}, ${selectedSentenceIds}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        "languageId" = EXCLUDED."languageId",
        "enableChooseChar" = EXCLUDED."enableChooseChar",
        "enableMatchPairs" = EXCLUDED."enableMatchPairs",
        "enableDrawChar" = EXCLUDED."enableDrawChar",
        "enableArrangeWord" = EXCLUDED."enableArrangeWord",
        "enableTypeRomaji" = EXCLUDED."enableTypeRomaji",
        "enableArrangeSentence" = EXCLUDED."enableArrangeSentence",
        "focusQuestionCount" = EXCLUDED."focusQuestionCount",
        "lessonCharCount" = EXCLUDED."lessonCharCount",
        "wordQuestionCount" = EXCLUDED."wordQuestionCount",
        "sentenceQuestionCount" = EXCLUDED."sentenceQuestionCount",
        "selectedWordIds" = EXCLUDED."selectedWordIds",
        "selectedSentenceIds" = EXCLUDED."selectedSentenceIds",
        "updatedAt" = NOW()
    `

    return NextResponse.json({
      ok: true,
      language,
      data: {
        id: configId,
        languageId: language.id,
        enableChooseChar,
        enableMatchPairs,
        enableDrawChar,
        enableArrangeWord,
        enableTypeRomaji,
        enableArrangeSentence,
        focusQuestionCount,
        lessonCharCount,
        wordQuestionCount,
        sentenceQuestionCount,
        selectedWordIds,
        selectedSentenceIds,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan pengaturan challenge.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
