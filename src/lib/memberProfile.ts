import crypto from 'node:crypto'
import type { UserRoleType } from './auth'
import prisma from './prisma'

export function buildFallbackMemberCode(userId: string, createdAt?: Date | null): string {
  const year = (createdAt ? createdAt.getFullYear() : new Date().getFullYear()).toString()
  const hash = crypto
    .createHash('sha256')
    .update(`awannippon-member:${userId}`)
    .digest('hex')
    .toUpperCase()
    .slice(0, 6)
  return `AN-${year}-${hash}`
}

export function getMemberRoleLabel(role: UserRoleType): string {
  if (role === 'super_admin') return 'Admin AwanNippon'
  if (role === 'teacher') return 'Guru / Pengajar'
  return 'Pelajar'
}

export interface UserCardMeta {
  avatarUrl: string | null
  memberCode: string
  createdAt: string
  country: string | null
  province: string | null
  city: string | null
  teachingSubjects: string[]
  activeLanguages: string[]
}

export function normalizeStringList(raw: unknown, maxItems = 20, maxLen = 48): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    const clean = String(item ?? '').trim().slice(0, maxLen)
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(clean)
    if (out.length >= maxItems) break
  }
  return out
}

/**
 * Safely ensures a memberCode exists and reads avatarUrl, memberCode, createdAt,
 * country, province, city, teachingSubjects, and activeLanguages using parameterized SQL.
 */
export async function getOrAssignUserCardMeta(
  userId: string,
  fallbackCreatedAt?: Date | null,
): Promise<UserCardMeta> {
  const rows = await prisma.$queryRaw<
    Array<{
      avatar_url: string | null
      member_code: string | null
      createdAt: Date | null
      country: string | null
      province: string | null
      city: string | null
      teaching_subjects: string[] | null
      active_languages: string[] | null
    }>
  >`
    SELECT avatar_url, member_code, "createdAt", country, province, city, teaching_subjects, active_languages
    FROM "User"
    WHERE id = ${userId}
    LIMIT 1
  `
  const row = rows[0]
  const createdAt = row?.createdAt ?? fallbackCreatedAt ?? new Date()
  let memberCode = row?.member_code?.trim() || ''

  if (!memberCode) {
    memberCode = buildFallbackMemberCode(userId, createdAt)
    try {
      await prisma.$executeRaw`
        UPDATE "User"
        SET member_code = ${memberCode}
        WHERE id = ${userId} AND (member_code IS NULL OR member_code = '')
      `
    } catch {
      // Non-fatal if column migration hasn't run yet or unique collision occurs
    }
  }

  return {
    avatarUrl: row?.avatar_url ?? null,
    memberCode,
    createdAt: createdAt.toISOString(),
    country: row?.country ?? null,
    province: row?.province ?? null,
    city: row?.city ?? null,
    teachingSubjects: Array.isArray(row?.teaching_subjects) ? row.teaching_subjects : [],
    activeLanguages: Array.isArray(row?.active_languages) ? row.active_languages : [],
  }
}

export async function updateUserAvatarUrl(
  userId: string,
  avatarUrl: string | null,
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE "User"
    SET avatar_url = ${avatarUrl}, "updatedAt" = NOW()
    WHERE id = ${userId}
  `
}

function cleanRegion(raw: string | undefined | null, fallback: string | null): string | null {
  if (raw === undefined) return fallback
  const clean = String(raw ?? '').trim().slice(0, 80)
  return clean.length > 0 ? clean : null
}

export async function updateUserProfileDetails(
  userId: string,
  data: {
    name?: string
    country?: string | null
    province?: string | null
    city?: string | null
    teachingSubjects?: string[]
    activeLanguages?: string[]
  },
): Promise<UserCardMeta & { name: string }> {
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, createdAt: true },
  })
  if (!current) {
    throw new Error('Akun tidak ditemukan.')
  }
  const meta = await getOrAssignUserCardMeta(userId, current.createdAt)
  const nextName =
    typeof data.name === 'string' && data.name.trim().length >= 2
      ? data.name.trim().slice(0, 80)
      : current.name
  const nextCountry = cleanRegion(data.country, meta.country)
  const nextProvince = cleanRegion(data.province, meta.province)
  const nextCity = cleanRegion(data.city, meta.city)
  const nextSubjects =
    data.teachingSubjects === undefined
      ? meta.teachingSubjects
      : normalizeStringList(data.teachingSubjects, 20, 48)
  const nextLanguages =
    data.activeLanguages === undefined
      ? meta.activeLanguages
      : normalizeStringList(data.activeLanguages, 15, 16).map((c) => c.toLowerCase())

  await prisma.$executeRaw`
    UPDATE "User"
    SET
      name = ${nextName},
      country = ${nextCountry},
      province = ${nextProvince},
      city = ${nextCity},
      teaching_subjects = ${nextSubjects}::text[],
      active_languages = ${nextLanguages}::text[],
      "updatedAt" = NOW()
    WHERE id = ${userId}
  `

  return {
    ...meta,
    name: nextName,
    country: nextCountry,
    province: nextProvince,
    city: nextCity,
    teachingSubjects: nextSubjects,
    activeLanguages: nextLanguages,
  }
}
