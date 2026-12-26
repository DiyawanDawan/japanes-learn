import { NextResponse } from 'next/server'
import { getSessionUser, hasValidDatabaseUrl, normalizeUserRole } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json({ ok: true, user: null })
  }

  if (hasValidDatabaseUrl()) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, name: true, email: true, role: true, isVerified: true },
      })
      if (!dbUser || !dbUser.isVerified) {
        return NextResponse.json({ ok: true, user: null })
      }
      return NextResponse.json({
        ok: true,
        user: {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          role: normalizeUserRole(dbUser.role),
        },
      })
    } catch {
      // Fallback to verified session claims if DB temporarily unreachable
    }
  }

  return NextResponse.json({
    ok: true,
    user: {
      id: session.userId,
      name: session.name,
      email: session.email,
      role: normalizeUserRole(session.role),
    },
  })
}
