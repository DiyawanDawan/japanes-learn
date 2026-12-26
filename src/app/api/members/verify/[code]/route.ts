import { NextResponse } from 'next/server'
import { hasValidDatabaseUrl, normalizeUserRole } from '@/lib/auth'
import { buildFallbackMemberCode, getMemberRoleLabel } from '@/lib/memberProfile'
import prisma from '@/lib/prisma'

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> },
) {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json({ ok: false, message: 'Database belum dikonfigurasi.' }, { status: 503 })
  }

  const { code } = await context.params
  const normalizedCode = decodeURIComponent(code || '').trim().toUpperCase()
  if (!normalizedCode || normalizedCode.length < 4) {
    return NextResponse.json({ ok: false, message: 'Kode anggota tidak valid.' }, { status: 400 })
  }

  try {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string
        name: string
        role: string
        isVerified: boolean
        avatar_url: string | null
        member_code: string | null
        country: string | null
        province: string | null
        city: string | null
        teaching_subjects: string[] | null
        active_languages: string[] | null
        createdAt: Date
        activeLanguageCode: string | null
        unlockedLevel: number | null
      }>
    >`
      SELECT
        u.id,
        u.name,
        u.role::text AS role,
        u."isVerified",
        u.avatar_url,
        u.member_code,
        u.country,
        u.province,
        u.city,
        u.teaching_subjects,
        u.active_languages,
        u."createdAt",
        p."activeLanguageCode",
        p."unlockedLevel"
      FROM "User" u
      LEFT JOIN "PlayerProgress" p ON p."userId" = u.id
      WHERE UPPER(COALESCE(u.member_code, '')) = ${normalizedCode}
         OR UPPER(u.id) = ${normalizedCode}
      LIMIT 1
    `

    let row = rows[0]

    // Support verifying fallback codes computed from user ID
    if (!row && /^AN-\d{4}-[A-F0-9]{6}$/.test(normalizedCode)) {
      const candidates = await prisma.$queryRaw<typeof rows>`
        SELECT
          u.id,
          u.name,
          u.role::text AS role,
          u."isVerified",
          u.avatar_url,
          u.member_code,
          u.country,
          u.province,
          u.city,
          u.teaching_subjects,
          u.active_languages,
          u."createdAt",
          p."activeLanguageCode",
          p."unlockedLevel"
        FROM "User" u
        LEFT JOIN "PlayerProgress" p ON p."userId" = u.id
        WHERE u."isVerified" = true
        LIMIT 500
      `
      row = candidates.find(
        (c) => buildFallbackMemberCode(c.id, c.createdAt).toUpperCase() === normalizedCode,
      )
    }

    if (!row || !row.isVerified) {
      return NextResponse.json(
        { ok: false, verified: false, message: 'Kartu anggota tidak ditemukan atau belum aktif.' },
        { status: 404 },
      )
    }

    const role = normalizeUserRole(row.role)
    const langCode = (row.activeLanguageCode || 'ja').toLowerCase()
    const lang = await prisma.language.findUnique({
      where: { code: langCode },
      select: { name: true, nativeName: true },
    }).catch(() => null)

    return NextResponse.json({
      ok: true,
      verified: true,
      member: {
        name: row.name,
        role,
        roleLabel: getMemberRoleLabel(role),
        memberCode: row.member_code || buildFallbackMemberCode(row.id, row.createdAt),
        avatarUrl: row.avatar_url,
        languageName: lang?.name ?? 'Bahasa Jepang',
        languageNativeName: lang?.nativeName ?? '日本語',
        unlockedLevel: row.unlockedLevel ?? 1,
        country: row.country,
        province: row.province,
        city: row.city,
        activeLanguages: Array.isArray(row.active_languages) ? row.active_languages : [],
        teachingSubjects: Array.isArray(row.teaching_subjects) ? row.teaching_subjects : [],
        joinedAt: row.createdAt.toISOString(),
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memverifikasi kartu anggota.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
