import crypto from 'node:crypto'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function buildMemberCode(userId, createdAt, salt = 'awannippon-member') {
  const year = (createdAt ? new Date(createdAt).getFullYear() : new Date().getFullYear()).toString()
  const hash = crypto
    .createHash('sha256')
    .update(`${salt}:${userId}`)
    .digest('hex')
    .toUpperCase()
    .slice(0, 6)
  return `AN-${year}-${hash}`
}

function getArgValue(prefix) {
  const hit = process.argv.find((arg) => arg.startsWith(prefix))
  if (!hit) return null
  const val = hit.slice(prefix.length).trim()
  return val.length > 0 ? val : null
}

async function ensureColumns() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "User"
      ADD COLUMN IF NOT EXISTS "avatar_url" TEXT,
      ADD COLUMN IF NOT EXISTS "member_code" TEXT;
  `)
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "User_member_code_key"
      ON "User"("member_code")
      WHERE "member_code" IS NOT NULL;
  `)
}

async function main() {
  const defaultAvatarUrl =
    getArgValue('--default-avatar-url=') || process.env.DEFAULT_AVATAR_URL?.trim() || null
  const defaultStudentUrl =
    getArgValue('--student-avatar-url=') || defaultAvatarUrl
  const defaultTeacherUrl =
    getArgValue('--teacher-avatar-url=') || defaultAvatarUrl
  const defaultAdminUrl =
    getArgValue('--admin-avatar-url=') || defaultAvatarUrl

  const isDryRun = process.argv.includes('--dry-run')

  console.log(
    `Memulai backfill legacy User (member_code${defaultAvatarUrl || defaultStudentUrl ? ' + avatar_url' : ''})${isDryRun ? ' [DRY RUN]' : ''}...`,
  )

  if (!isDryRun) {
    await ensureColumns()
  }

  const users = await prisma.$queryRaw`
    SELECT id, name, email, role::text AS role, avatar_url, member_code, "createdAt"
    FROM "User"
    ORDER BY "createdAt" ASC, id ASC
  `

  const usedCodes = new Set(
    users
      .map((u) => (u.member_code || '').trim().toUpperCase())
      .filter((c) => c.length > 0),
  )

  let updatedCodes = 0
  let updatedAvatars = 0
  let skipped = 0

  for (const user of users) {
    const existingCode = (user.member_code || '').trim()
    const existingAvatar = (user.avatar_url || '').trim()

    let nextCode = null
    if (!existingCode) {
      let candidate = buildMemberCode(user.id, user.createdAt)
      let attempt = 1
      while (usedCodes.has(candidate)) {
        candidate = buildMemberCode(user.id, user.createdAt, `awannippon-member-alt-${attempt}`)
        attempt += 1
      }
      usedCodes.add(candidate)
      nextCode = candidate
    }

    let nextAvatar = null
    if (!existingAvatar) {
      const role = (user.role || 'student').toLowerCase()
      const pick =
        role === 'super_admin'
          ? defaultAdminUrl
          : role === 'teacher'
            ? defaultTeacherUrl
            : defaultStudentUrl
      if (pick) nextAvatar = pick
    }

    if (!nextCode && !nextAvatar) {
      skipped += 1
      continue
    }

    if (!isDryRun) {
      if (nextCode && nextAvatar) {
        await prisma.$executeRaw`
          UPDATE "User"
          SET member_code = ${nextCode}, avatar_url = ${nextAvatar}, "updatedAt" = NOW()
          WHERE id = ${user.id}
        `
      } else if (nextCode) {
        await prisma.$executeRaw`
          UPDATE "User"
          SET member_code = ${nextCode}, "updatedAt" = NOW()
          WHERE id = ${user.id}
        `
      } else if (nextAvatar) {
        await prisma.$executeRaw`
          UPDATE "User"
          SET avatar_url = ${nextAvatar}, "updatedAt" = NOW()
          WHERE id = ${user.id}
        `
      }
    }

    if (nextCode) updatedCodes += 1
    if (nextAvatar) updatedAvatars += 1
    console.log(
      ` - ${user.email}: ${nextCode ? `member_code=${nextCode}` : ''}${nextCode && nextAvatar ? ', ' : ''}${nextAvatar ? 'avatar_url=SET' : ''}`,
    )
  }

  console.log('\nRingkasan:')
  console.log(` - Total user       : ${users.length}`)
  console.log(` - member_code diisi: ${updatedCodes}`)
  console.log(` - avatar_url diisi : ${updatedAvatars}`)
  console.log(` - Dilewati (lengkap): ${skipped}`)
  if (!defaultAvatarUrl && !defaultStudentUrl) {
    console.log(
      ' - Catatan: avatar_url yang NULL dibiarkan agar aplikasi memakai fallback inisial nama.',
    )
    console.log(
      '   Untuk mengisi avatar default, jalankan dengan --default-avatar-url=https://...',
    )
  }
}

main()
  .catch((err) => {
    console.error('Gagal backfill legacy users:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
