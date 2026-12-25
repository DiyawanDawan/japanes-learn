import { NextResponse } from 'next/server'
import { getSessionUser, isReservedUserPlayerKey, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import prisma from '@/lib/prisma'
import { getPeriodKey } from '@/lib/quests'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  try {
    const session = await getSessionUser()
    const body = (await request.json()) as Record<string, unknown>
    const playerKey = session
      ? `user-${session.email}`
      : String(body.playerKey || '').trim().slice(0, 80)

    if (!playerKey) {
      return NextResponse.json({ ok: false, message: 'playerKey wajib diisi.' }, { status: 400 })
    }
    if (!session && isReservedUserPlayerKey(playerKey)) {
      return NextResponse.json(
        { ok: false, message: 'Silakan masuk untuk mengklaim hadiah misi akun ini.' },
        { status: 403 },
      )
    }

    const questId = String(body.questId || '').trim()
    if (!questId) {
      return NextResponse.json({ ok: false, message: 'questId wajib diisi.' }, { status: 400 })
    }

    const language = await resolveLanguage(extractLanguageParam(request, body))
    const quest = await prisma.questTemplate.findUnique({ where: { id: questId } })
    if (!quest || !quest.isActive) {
      return NextResponse.json({ ok: false, message: 'Misi tidak ditemukan atau tidak aktif.' }, { status: 404 })
    }

    const languageScope = quest.languageId ?? 'global'
    const periodKey =
      typeof body.periodKey === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(body.periodKey.trim())
        ? body.periodKey.trim()
        : getPeriodKey(quest.period)

    const result = await prisma.$transaction(async (tx) => {
      const progress = await tx.userQuestProgress.findUnique({
        where: {
          playerKey_questId_languageScope_periodKey: {
            playerKey,
            questId: quest.id,
            languageScope,
            periodKey,
          },
        },
      })

      if (!progress || progress.currentValue < quest.targetValue) {
        return { status: 'incomplete' as const }
      }
      if (progress.claimedAt) {
        return {
          status: 'already_claimed' as const,
          rewardXp: 0,
          rewardFreeze: 0,
          claimedAt: progress.claimedAt,
        }
      }

      const now = new Date()
      await tx.userQuestProgress.update({
        where: { id: progress.id },
        data: { claimedAt: now, completedAt: progress.completedAt ?? now },
      })

      // Apply global XP + Streak Freeze reward
      await tx.playerProgress.upsert({
        where: { playerKey },
        update: {
          xp: { increment: quest.rewardXp },
          streakFreezeCount: { increment: quest.rewardFreeze },
          ...(session ? { userId: session.userId } : {}),
        },
        create: {
          playerKey,
          userId: session ? session.userId : null,
          activeLanguageCode: language.code,
          xp: quest.rewardXp,
          streakFreezeCount: 1 + quest.rewardFreeze,
        },
      })

      // Also apply XP reward to active/target language progress
      const targetLangId = quest.languageId ?? language.id
      await tx.userLanguageProgress.upsert({
        where: {
          playerKey_languageId: {
            playerKey,
            languageId: targetLangId,
          },
        },
        update: {
          xp: { increment: quest.rewardXp },
          xpRewardBonus: { increment: quest.rewardXp },
          ...(session ? { userId: session.userId } : {}),
        },
        create: {
          playerKey,
          userId: session ? session.userId : null,
          languageId: targetLangId,
          xp: quest.rewardXp,
          xpRewardBonus: quest.rewardXp,
        },
      })

      return {
        status: 'claimed' as const,
        rewardXp: quest.rewardXp,
        rewardFreeze: quest.rewardFreeze,
        chestTier: quest.chestTier,
        claimedAt: now,
      }
    })

    if (result.status === 'incomplete') {
      return NextResponse.json(
        { ok: false, message: 'Misi ini belum selesai dikerjakan.' },
        { status: 400 },
      )
    }

    return NextResponse.json({
      ok: true,
      alreadyClaimed: result.status === 'already_claimed',
      rewardXp: result.rewardXp,
      rewardFreeze: result.rewardFreeze,
      claimedAt: result.claimedAt,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengklaim hadiah peti.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
