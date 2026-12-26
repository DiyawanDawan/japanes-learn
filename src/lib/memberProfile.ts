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
}

/**
 * Safely ensures a memberCode exists and reads avatarUrl + memberCode + createdAt
 * using parameterized SQL so it works even before Prisma Client DLL regeneration.
 */
export async function getOrAssignUserCardMeta(
  userId: string,
  fallbackCreatedAt?: Date | null,
): Promise<UserCardMeta> {
  const rows = await prisma.$queryRaw<
    Array<{ avatar_url: string | null; member_code: string | null; createdAt: Date | null }>
  >`
    SELECT avatar_url, member_code, "createdAt"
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
