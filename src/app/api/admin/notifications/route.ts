import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const unreadOnly = searchParams.get('unreadOnly') === 'true'

    const [unreadCount, rows] = await Promise.all([
      prisma.notification.count({
        where: { recipientUserId: auth.user.id, isRead: false },
      }),
      prisma.notification.findMany({
        where: {
          recipientUserId: auth.user.id,
          ...(unreadOnly ? { isRead: false } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
      }),
    ])

    // Attach pending collaborator status so the bell dropdown can offer quick Accept/Reject
    // for BOTH invited teachers AND Language Owners receiving Access Requests (AUD-07)
    const collabTargetIds = rows
      .filter((r) => r.type === 'collaborator_invited' && r.targetId)
      .map((r) => r.targetId as string)

    const collabMetaMap = new Map<string, { status: string; isAccessRequest: boolean }>()
    if (collabTargetIds.length > 0) {
      const collabs = await prisma.curriculumCollaborator.findMany({
        where: {
          id: { in: collabTargetIds },
          OR: [
            { collaboratorUserId: auth.user.id },
            { ownerId: auth.user.id },
            ...(auth.user.role === 'super_admin' ? [{}] : []),
          ],
        },
        select: { id: true, status: true, invitedBy: true, collaboratorUserId: true },
      })
      for (const c of collabs) {
        collabMetaMap.set(c.id, {
          status: c.status,
          isAccessRequest: c.invitedBy === c.collaboratorUserId,
        })
      }
    }

    const items = rows.map((n) => {
      const meta =
        n.type === 'collaborator_invited' && n.targetId
          ? collabMetaMap.get(n.targetId)
          : undefined
      return {
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        targetType: n.targetType,
        targetId: n.targetId,
        href: n.actionHref || '/admin?tab=overview',
        isRead: n.isRead,
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
        actorName: n.actor?.name ?? null,
        collaboratorStatus: meta?.status ?? null,
        isAccessRequest: meta?.isAccessRequest ?? false,
      }
    })

    return NextResponse.json({
      ok: true,
      unreadCount,
      badgeCount: unreadCount,
      items,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat notifikasi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>

    if (body.action === 'markAllRead') {
      const updated = await prisma.notification.updateMany({
        where: { recipientUserId: auth.user.id, isRead: false },
        data: { isRead: true, readAt: new Date() },
      })
      return NextResponse.json({ ok: true, updatedCount: updated.count })
    }

    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID notifikasi wajib diisi.' }, { status: 400 })
    }

    const updated = await prisma.notification.updateMany({
      where: { id, recipientUserId: auth.user.id },
      data: { isRead: true, readAt: new Date() },
    })

    if (updated.count === 0) {
      return NextResponse.json({ ok: false, message: 'Notifikasi tidak ditemukan.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui notifikasi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
