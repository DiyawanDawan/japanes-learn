import { NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const [unverifiedUsers, activeOtps, recentUsers, recentLogs] = await Promise.all([
      prisma.user.count({ where: { isVerified: false } }),
      prisma.emailOtp.count({ where: { usedAt: null, expiresAt: { gt: new Date() } } }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 4,
        select: { id: true, name: true, email: true, isVerified: true, createdAt: true },
      }),
      prisma.studyLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 4,
        select: {
          id: true,
          mode: true,
          score: true,
          accuracy: true,
          createdAt: true,
          user: { select: { name: true } },
          playerKey: true,
        },
      }),
    ])

    const items: Array<{
      id: string
      type: 'warning' | 'user' | 'activity'
      title: string
      desc: string
      href: string
      time?: string
    }> = []

    if (unverifiedUsers > 0) {
      items.push({
        id: 'unverified-users',
        type: 'warning',
        title: `${unverifiedUsers} akun belum terverifikasi`,
        desc: 'Periksa status verifikasi di menu Pengguna & Progres.',
        href: '/admin?tab=users',
      })
    }

    if (activeOtps > 0) {
      items.push({
        id: 'active-otps',
        type: 'warning',
        title: `${activeOtps} OTP email sedang aktif`,
        desc: 'Pantau atau bersihkan OTP lama di menu Log & OTP.',
        href: '/admin?tab=logs',
      })
    }

    for (const u of recentUsers) {
      items.push({
        id: `user-${u.id}`,
        type: 'user',
        title: `Pengguna: ${u.name}`,
        desc: `${u.email} • ${u.isVerified ? 'Aktif' : 'Belum verifikasi'}`,
        href: '/admin?tab=users',
        time: u.createdAt.toISOString(),
      })
    }

    for (const l of recentLogs) {
      items.push({
        id: `log-${l.id}`,
        type: 'activity',
        title: `Sesi ${l.mode}`,
        desc: `${l.user?.name ?? l.playerKey} • ${l.accuracy}% • ${l.score} pts`,
        href: '/admin?tab=logs',
        time: l.createdAt.toISOString(),
      })
    }

    return NextResponse.json({
      ok: true,
      badgeCount: unverifiedUsers + activeOtps,
      items: items.slice(0, 8),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat notifikasi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
