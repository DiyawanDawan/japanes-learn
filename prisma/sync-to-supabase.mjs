import { PrismaClient } from '@prisma/client'
import fs from 'node:fs'
import path from 'node:path'

const prisma = new PrismaClient()

async function main() {
  const prismaMigrationsDir = path.resolve(process.cwd(), 'prisma', 'migrations')
  const supabaseMigrationsDir = path.resolve(process.cwd(), 'supabase', 'migrations')

  if (!fs.existsSync(prismaMigrationsDir)) {
    console.log('Folder prisma/migrations tidak ditemukan.')
    return
  }

  fs.mkdirSync(supabaseMigrationsDir, { recursive: true })

  // 1. Get all applied Prisma migrations from public._prisma_migrations
  const appliedPrisma = await prisma.$queryRawUnsafe(`
    SELECT migration_name, finished_at
    FROM public._prisma_migrations
    WHERE finished_at IS NOT NULL
    ORDER BY finished_at ASC
  `)

  // 2. Get existing Supabase migration names/versions
  const existingSupabase = await prisma.$queryRawUnsafe(`
    SELECT version, name
    FROM supabase_migrations.schema_migrations
  `)

  const existingNames = new Set(existingSupabase.map((r) => r.name))
  const existingFiles = fs.readdirSync(supabaseMigrationsDir)

  let syncedCount = 0

  for (const row of appliedPrisma) {
    const prismaName = row.migration_name // e.g. 0003_add_email_otp_verification
    const cleanName = prismaName.replace(/^\d+_/, '') // e.g. add_email_otp_verification

    // Skip if already recorded under either full or clean name
    if (existingNames.has(prismaName) || existingNames.has(cleanName)) {
      continue
    }

    const sqlPath = path.join(prismaMigrationsDir, prismaName, 'migration.sql')
    if (!fs.existsSync(sqlPath)) continue

    const sqlContent = fs.readFileSync(sqlPath, 'utf8')
    const finishedDate = row.finished_at ? new Date(row.finished_at) : new Date()
    const version = finishedDate
      .toISOString()
      .replace(/[-:T.Z]/g, '')
      .slice(0, 14)

    // Ensure unique filename in supabase/migrations/
    const alreadyFile = existingFiles.find(
      (f) => f.endsWith(`_${cleanName}.sql`) || f.endsWith(`_${prismaName}.sql`),
    )
    if (!alreadyFile) {
      const targetFile = path.join(supabaseMigrationsDir, `${version}_${cleanName}.sql`)
      fs.writeFileSync(targetFile, sqlContent, 'utf8')
    }

    await prisma.$executeRawUnsafe(
      `INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
       VALUES ($1, $2, $3)
       ON CONFLICT (version) DO NOTHING`,
      version,
      cleanName,
      [sqlContent],
    )

    console.log(`Tersinkron ke Dashboard Supabase: ${version} (${cleanName})`)
    syncedCount += 1
  }

  if (syncedCount === 0) {
    console.log('Semua migrasi Prisma sudah tercatat di Dashboard Supabase.')
  }
}

main()
  .catch((err) => {
    console.error('Gagal menyinkronkan ke Supabase Migrations:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
