import { NextResponse } from 'next/server'
import { getSessionUser, hasValidDatabaseUrl, normalizeUserRole } from '@/lib/auth'
import { getOrAssignUserCardMeta } from '@/lib/memberProfile'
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
        select: { id: true, name: true, email: true, role: true, isVerified: true, createdAt: true },
      })
      if (!dbUser || !dbUser.isVerified) {
        return NextResponse.json({ ok: true, user: null })
      }
      const meta = await getOrAssignUserCardMeta(dbUser.id, dbUser.createdAt).catch(() => ({
        avatarUrl: null,
        memberCode: '',
        createdAt: dbUser.createdAt.toISOString(),
        country: null,
        province: null,
        city: null,
        teachingSubjects: [] as string[],
        activeLanguages: [] as string[],
      }))
      return NextResponse.json({
        ok: true,
        user: {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          role: normalizeUserRole(dbUser.role),
          avatarUrl: meta.avatarUrl,
          memberCode: meta.memberCode || null,
          createdAt: meta.createdAt,
          country: meta.country,
          province: meta.province,
          city: meta.city,
          teachingSubjects: meta.teachingSubjects,
          activeLanguages: meta.activeLanguages,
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
