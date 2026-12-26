import { PrismaClient } from '@prisma/client'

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

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient
  __prismaPoolConfigured?: boolean
}

function createPrismaClient(): PrismaClient {
  const url = buildDatabaseUrl()
  return new PrismaClient(url ? { datasources: { db: { url } } } : undefined)
}

if (globalForPrisma.prisma && !globalForPrisma.__prismaPoolConfigured) {
  void globalForPrisma.prisma.$disconnect().catch(() => {})
  globalForPrisma.prisma = undefined
}

const prisma = globalForPrisma.prisma || createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
  globalForPrisma.__prismaPoolConfigured = true
}

export default prisma
