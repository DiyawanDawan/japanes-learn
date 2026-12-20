import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function GET() {
  try {
    const topPlayers = await prisma.playerProgress.findMany({
      orderBy: [{ totalScore: 'desc' }, { updatedAt: 'desc' }],
      take: 10,
      select: {
        playerKey: true,
        playerName: true,
        totalScore: true,
        xp: true,
        unlockedLevel: true,
        completedLevels: true,
        writtenChars: true,
      },
    })

    return NextResponse.json({
      ok: true,
      leaders: topPlayers.map((p, idx) => ({
        rank: idx + 1,
        playerKey: p.playerKey,
        playerName: p.playerName,
        totalScore: p.totalScore,
        xp: p.xp,
        unlockedLevel: p.unlockedLevel,
        completedCount: p.completedLevels.length,
        writtenCount: p.writtenChars.length,
      })),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat papan peringkat.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
