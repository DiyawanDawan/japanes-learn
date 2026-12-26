import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

// Load .env and .env.local
const projectDir = process.cwd()
for (const envFile of ['.env', '.env.local']) {
  const full = path.join(projectDir, envFile)
  if (!fs.existsSync(full)) continue
  const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const k = trimmed.slice(0, eq).trim()
    let v = trimmed.slice(eq + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (!process.env[k]) process.env[k] = v
  }
}

const prisma = new PrismaClient()
const DEFAULT_PASSWORD = 'Guru1234!'

const DEMO_TEACHERS = [
  { name: 'Guru Hamdai', email: 'hamdai@awannippon.test' },
  { name: 'Guru Budi', email: 'gurub@awannippon.test' },
  { name: 'Guru Citra', email: 'guruc@awannippon.test' },
]

async function main() {
  const passwordHash = bcrypt.hashSync(DEFAULT_PASSWORD, 12)
  const now = new Date()

  for (const t of DEMO_TEACHERS) {
    const user = await prisma.user.upsert({
      where: { email: t.email },
      update: {
        name: t.name,
        role: 'teacher',
        isVerified: true,
        verifiedAt: now,
      },
      create: {
        name: t.name,
        email: t.email,
        passwordHash,
        role: 'teacher',
        isVerified: true,
        verifiedAt: now,
        progress: {
          create: {
            playerKey: `user-${t.email}`,
            playerName: t.name,
          },
        },
      },
      select: { id: true, name: true, email: true, role: true, isVerified: true },
    })
    console.log(`ACTIVE TEACHER: ${user.name} <${user.email}> role=${user.role} verified=${user.isVerified}`)
  }
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
