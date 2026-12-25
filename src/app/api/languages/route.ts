import { NextResponse } from 'next/server'
import { hasValidDatabaseUrl } from '@/lib/auth'
import prisma from '@/lib/prisma'

const FALLBACK_LANGUAGES = [
  {
    id: 'lang-ja',
    code: 'ja',
    name: 'Bahasa Jepang',
    nativeName: '日本語',
    flagEmoji: '🇯🇵',
    iconUrl: null,
    ttsLocale: 'ja-JP',
    isActive: true,
    sortOrder: 1,
    uiConfig: {
      enableWritingCanvas: true,
      enableGojuon: true,
      enableKotoBlade: true,
    },
    description: null,
  },
]

export async function GET() {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json({ ok: true, fallback: true, data: FALLBACK_LANGUAGES })
  }

  try {
    const data = await prisma.language.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        nativeName: true,
        flagEmoji: true,
        iconUrl: true,
        ttsLocale: true,
        isActive: true,
        sortOrder: true,
        uiConfig: true,
        description: true,
      },
    })

    return NextResponse.json({
      ok: true,
      data: data.length > 0 ? data : FALLBACK_LANGUAGES,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar bahasa.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
