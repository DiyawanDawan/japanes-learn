import { Prisma, PrismaClient } from '@prisma/client'

function buildDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL
  if (!raw) return undefined
  try {
    const parsed = new URL(raw)
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '20')
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '30')
    }
    return parsed.toString()
  } catch {
    return raw
  }
}

/**
 * Computes a deterministic fingerprint of all generated Prisma model scalar fields.
 * In `next dev`, if `prisma generate` adds/changes a column (e.g. `qrImageUrl`),
 * this signature changes so stale `globalThis.prisma` instances are automatically replaced.
 */
function getSchemaSignature(): string {
  const entries: string[] = []
  for (const [key, val] of Object.entries(Prisma)) {
    if (key.endsWith('ScalarFieldEnum') && val && typeof val === 'object') {
      entries.push(`${key}:${Object.keys(val as Record<string, unknown>).join(',')}`)
    }
  }
  entries.sort()
  return entries.join('|')
}

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient
  __prismaSchemaSig?: string
}

function createPrismaClient(): PrismaClient {
  const url = buildDatabaseUrl()
  return new PrismaClient(url ? { datasources: { db: { url } } } : undefined)
}

const currentSig = getSchemaSignature()
if (globalForPrisma.prisma && globalForPrisma.__prismaSchemaSig !== currentSig) {
  void globalForPrisma.prisma.$disconnect().catch(() => {})
  globalForPrisma.prisma = undefined
}

const prisma = globalForPrisma.prisma || createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
  globalForPrisma.__prismaSchemaSig = currentSig
}

export default prisma
