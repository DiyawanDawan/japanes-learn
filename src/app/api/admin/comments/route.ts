import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguageStrict } from '@/lib/language'
import { canResolveComment, forbiddenResponse } from '@/lib/rbac'
import prisma from '@/lib/prisma'

const ALLOWED_TARGET_TYPES = new Set(['language', 'unit', 'section', 'topic', 'material'])
const ALLOWED_COMMENT_TYPES = new Set(['saran', 'koreksi', 'kesalahan', 'umum'])

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const idParam = searchParams.get('id')?.trim() || ''
    const rawLang = extractLanguageParam(request) || searchParams.get('lang')?.trim() || ''
    const languageIdParam = searchParams.get('languageId')?.trim() || ''
    const targetType = searchParams.get('targetType')?.trim() || ''
    const targetId = searchParams.get('targetId')?.trim() || ''
    const status = searchParams.get('status')?.trim() || ''
    const commentType = searchParams.get('commentType')?.trim() || ''
    const search = searchParams.get('q')?.trim() || ''

    if (idParam) {
      const one = await prisma.curriculumComment.findUnique({
        where: { id: idParam },
        include: {
          language: { select: { id: true, code: true, name: true, createdBy: true } },
          author: { select: { id: true, name: true, email: true, role: true } },
          resolver: { select: { id: true, name: true } },
          replies: {
            orderBy: { createdAt: 'asc' },
            include: { author: { select: { id: true, name: true, email: true, role: true } } },
          },
        },
      })
      if (!one) {
        return NextResponse.json({ ok: false, message: 'Catatan tidak ditemukan.' }, { status: 404 })
      }
      const isSuperAdmin = auth.user.role === 'super_admin'
      const isOwner = Boolean(one.language.createdBy && one.language.createdBy === auth.user.id)
      const isAuthor = one.authorId === auth.user.id
      return NextResponse.json({
        ok: true,
        data: {
          ...one,
          canResolve: isSuperAdmin || isOwner,
          canEdit: isSuperAdmin || (isAuthor && one.status === 'open'),
          canDelete: isSuperAdmin || (isAuthor && one.status === 'open'),
          canReply: one.status === 'open',
          replies: one.replies.map((reply) => ({
            ...reply,
            canEdit: isSuperAdmin || reply.authorId === auth.user!.id,
            canDelete: isSuperAdmin || reply.authorId === auth.user!.id,
          })),
        },
      })
    }

    let resolvedLangId = languageIdParam || undefined
    if (!resolvedLangId && rawLang) {
      const lang = await resolveLanguageStrict(rawLang, { allowInactive: true })
      if (lang) resolvedLangId = lang.id
    }

    const comments = await prisma.curriculumComment.findMany({
      where: {
        ...(resolvedLangId ? { languageId: resolvedLangId } : {}),
        ...(targetType && ALLOWED_TARGET_TYPES.has(targetType) ? { targetType } : {}),
        ...(targetId ? { targetId } : {}),
        ...(status === 'open' || status === 'resolved' ? { status } : {}),
        ...(commentType && ALLOWED_COMMENT_TYPES.has(commentType) ? { commentType } : {}),
        ...(search
          ? {
              OR: [
                { content: { contains: search, mode: 'insensitive' as const } },
                { highlightedText: { contains: search, mode: 'insensitive' as const } },
                {
                  author: {
                    is: {
                      OR: [
                        { name: { contains: search, mode: 'insensitive' as const } },
                        { email: { contains: search, mode: 'insensitive' as const } },
                      ],
                    },
                  },
                },
                {
                  replies: {
                    some: {
                      OR: [
                        { content: { contains: search, mode: 'insensitive' as const } },
                        {
                          author: {
                            is: {
                              OR: [
                                { name: { contains: search, mode: 'insensitive' as const } },
                                { email: { contains: search, mode: 'insensitive' as const } },
                              ],
                            },
                          },
                        },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        language: { select: { id: true, code: true, name: true, createdBy: true } },
        author: { select: { id: true, name: true, email: true, role: true } },
        resolver: { select: { id: true, name: true } },
        replies: {
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { id: true, name: true, email: true, role: true } } },
        },
      },
    })

    // Resolve friendly target labels
    const unitIds = comments.filter((c) => c.targetType === 'unit').map((c) => c.targetId)
    const secIds = comments.filter((c) => c.targetType === 'section').map((c) => c.targetId)
    const topicIds = comments.filter((c) => c.targetType === 'topic').map((c) => c.targetId)
    const matIds = comments.filter((c) => c.targetType === 'material').map((c) => c.targetId)

    const [units, sections, topics, materials] = await Promise.all([
      unitIds.length
        ? prisma.curriculumUnit.findMany({ where: { id: { in: unitIds } }, select: { id: true, title: true } })
        : [],
      secIds.length
        ? prisma.unitSection.findMany({ where: { id: { in: secIds } }, select: { id: true, title: true } })
        : [],
      topicIds.length
        ? prisma.sectionTopic.findMany({ where: { id: { in: topicIds } }, select: { id: true, title: true } })
        : [],
      matIds.length
        ? prisma.topicMaterial.findMany({ where: { id: { in: matIds } }, select: { id: true, expression: true } })
        : [],
    ])

    const labelMap = new Map<string, string>()
    for (const u of units) labelMap.set(`unit:${u.id}`, u.title)
    for (const s of sections) labelMap.set(`section:${s.id}`, s.title)
    for (const t of topics) labelMap.set(`topic:${t.id}`, t.title)
    for (const m of materials) labelMap.set(`material:${m.id}`, m.expression)

    const enriched = comments.map((c) => {
      const isSuperAdmin = auth.user!.role === 'super_admin'
      const isOwner = Boolean(c.language.createdBy && c.language.createdBy === auth.user!.id)
      const isAuthor = c.authorId === auth.user!.id
      return {
        ...c,
        targetLabel:
          c.targetType === 'language'
            ? c.language.name
            : (labelMap.get(`${c.targetType}:${c.targetId}`) ?? c.targetId),
        canResolve: isSuperAdmin || isOwner,
        canEdit: isSuperAdmin || (isAuthor && c.status === 'open'),
        canDelete: isSuperAdmin || (isAuthor && c.status === 'open'),
        canReply: c.status === 'open',
        replies: c.replies.map((reply) => ({
          ...reply,
          canEdit: isSuperAdmin || reply.authorId === auth.user!.id,
          canDelete: isSuperAdmin || reply.authorId === auth.user!.id,
        })),
      }
    })

    return NextResponse.json({ ok: true, data: enriched })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar komentar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const body = (await request.json()) as Record<string, unknown>
    const parentCommentId = String(body.parentCommentId || '').trim()
    if (parentCommentId) {
      const content = String(body.content || '').trim().slice(0, 1500)
      if (content.length < 3) {
        return NextResponse.json({ ok: false, message: 'Balasan minimal 3 karakter.' }, { status: 400 })
      }
      const parent = await prisma.curriculumComment.findUnique({
        where: { id: parentCommentId },
        select: {
          id: true,
          authorId: true,
          status: true,
          targetType: true,
          targetId: true,
          language: { select: { code: true, name: true } },
        },
      })
      if (!parent) {
        return NextResponse.json({ ok: false, message: 'Catatan yang dibalas tidak ditemukan.' }, { status: 404 })
      }
      if (parent.status !== 'open') {
        return NextResponse.json({ ok: false, message: 'Catatan sudah selesai dan tidak menerima balasan baru.' }, { status: 409 })
      }
      const reply = await prisma.$transaction(async (tx) => {
        const createdReply = await tx.curriculumCommentReply.create({
          data: { commentId: parent.id, authorId: auth.user!.id, content },
          include: { author: { select: { id: true, name: true, email: true, role: true } } },
        })
        if (parent.authorId !== auth.user!.id) {
          await tx.notification.create({
            data: {
              recipientUserId: parent.authorId,
              actorUserId: auth.user!.id,
              type: 'comment_replied',
              title: 'Balasan baru untuk catatan Anda',
              message: `${auth.user!.name} membalas catatan pada ${parent.language.name}.`,
              targetType: parent.targetType,
              targetId: parent.targetId,
              actionHref: `/admin?tab=comments&lang=${encodeURIComponent(parent.language.code)}&commentId=${encodeURIComponent(parent.id)}`,
            },
          })
        }
        return createdReply
      })
      return NextResponse.json({
        ok: true,
        data: { ...reply, canEdit: true, canDelete: true },
      }, { status: 201 })
    }

    const targetType = String(body.targetType || 'language').trim().toLowerCase()
    const targetId = String(body.targetId || '').trim()
    const commentType = String(body.commentType || 'saran').trim().toLowerCase()
    const content = String(body.content || '').trim().slice(0, 1500)
    const highlightedText =
      typeof body.highlightedText === 'string' && body.highlightedText.trim()
        ? body.highlightedText.trim().slice(0, 400)
        : null
    const rawSourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : ''
    const sourceUrl =
      rawSourceUrl.startsWith('/admin') && rawSourceUrl.length <= 500
        ? rawSourceUrl
        : null
    const languageIdParam = String(body.languageId || '').trim()

    if (!ALLOWED_TARGET_TYPES.has(targetType)) {
      return NextResponse.json({ ok: false, message: 'Jenis target masukan tidak valid.' }, { status: 400 })
    }
    if (!ALLOWED_COMMENT_TYPES.has(commentType)) {
      return NextResponse.json({ ok: false, message: 'Kategori masukan tidak valid.' }, { status: 400 })
    }
    if (content.length < 3) {
      return NextResponse.json({ ok: false, message: 'Isi masukan minimal 3 karakter.' }, { status: 400 })
    }

    let languageId = languageIdParam
    if (!languageId) {
      const rawLang = extractLanguageParam(request, body)
      const lang = rawLang ? await resolveLanguageStrict(rawLang, { allowInactive: true }) : null
      if (lang) languageId = lang.id
    }
    if (!languageId) {
      return NextResponse.json({ ok: false, message: 'Bahasa terkait wajib dipilih.' }, { status: 400 })
    }

    const finalTargetId = targetId || languageId
    const created = await prisma.curriculumComment.create({
      data: {
        languageId,
        targetType,
        targetId: finalTargetId,
        authorId: auth.user.id,
        commentType,
        content,
        highlightedText,
        sourceUrl,
        status: 'open',
      },
      include: {
        language: { select: { id: true, code: true, name: true } },
        author: { select: { id: true, name: true, email: true, role: true } },
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengirim masukan.'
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
    const replyId = String(body.replyId || '').trim()
    if (replyId) {
      const existingReply = await prisma.curriculumCommentReply.findUnique({
        where: { id: replyId },
      })
      if (!existingReply) {
        return NextResponse.json({ ok: false, message: 'Balasan tidak ditemukan.' }, { status: 404 })
      }
      const isAuthor = existingReply.authorId === auth.user.id
      const isSuperAdmin = auth.user.role === 'super_admin'
      if (!isAuthor && !isSuperAdmin) {
        return forbiddenResponse('Anda hanya dapat mengedit balasan milik sendiri.')
      }
      const content = typeof body.content === 'string' ? body.content.trim().slice(0, 1500) : ''
      if (content.length < 3) {
        return NextResponse.json({ ok: false, message: 'Balasan minimal 3 karakter.' }, { status: 400 })
      }
      const updatedReply = await prisma.curriculumCommentReply.update({
        where: { id: replyId },
        data: { content },
        include: { author: { select: { id: true, name: true, email: true, role: true } } },
      })
      return NextResponse.json({
        ok: true,
        data: { ...updatedReply, canEdit: true, canDelete: true },
      })
    }

    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID komentar wajib diisi.' }, { status: 400 })
    }

    const existing = await prisma.curriculumComment.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Komentar tidak ditemukan.' }, { status: 404 })
    }

    // Resolve / reopen status -> Owner or Super Admin only
    if (body.status === 'resolved' || body.status === 'open') {
      if (!(await canResolveComment(auth.user, existing.languageId))) {
        return forbiddenResponse('Hanya pemilik bahasa atau Super Admin yang dapat menandai masukan selesai.')
      }
      const nextStatus = body.status
      const updated = await prisma.curriculumComment.update({
        where: { id },
        data: {
          status: nextStatus,
          resolvedBy: nextStatus === 'resolved' ? auth.user.id : null,
          resolvedAt: nextStatus === 'resolved' ? new Date() : null,
        },
      })
      return NextResponse.json({ ok: true, data: updated })
    }

    // Author editing own open comment
    const isAuthor = existing.authorId === auth.user.id
    const isSuperAdmin = auth.user.role === 'super_admin'
    if (!isSuperAdmin && (!isAuthor || existing.status !== 'open')) {
      return forbiddenResponse('Anda hanya dapat mengubah masukan milik sendiri yang belum selesai.')
    }

    if (typeof body.content === 'string' && body.content.trim().length < 3) {
      return NextResponse.json(
        { ok: false, message: 'Isi masukan minimal 3 karakter.' },
        { status: 400 },
      )
    }

    const content =
      typeof body.content === 'string' && body.content.trim().length >= 3
        ? body.content.trim().slice(0, 1500)
        : undefined
    const commentType =
      typeof body.commentType === 'string' && ALLOWED_COMMENT_TYPES.has(body.commentType)
        ? body.commentType
        : undefined

    const updated = await prisma.curriculumComment.update({
      where: { id },
      data: {
        ...(content !== undefined ? { content } : {}),
        ...(commentType !== undefined ? { commentType } : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui komentar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const replyId = searchParams.get('replyId')?.trim() || ''
    if (replyId) {
      const existingReply = await prisma.curriculumCommentReply.findUnique({
        where: { id: replyId },
      })
      if (!existingReply) {
        return NextResponse.json({ ok: false, message: 'Balasan tidak ditemukan.' }, { status: 404 })
      }
      const isAuthor = existingReply.authorId === auth.user.id
      const isSuperAdmin = auth.user.role === 'super_admin'
      if (!isAuthor && !isSuperAdmin) {
        return forbiddenResponse('Anda hanya dapat menghapus balasan milik sendiri.')
      }
      await prisma.curriculumCommentReply.delete({ where: { id: replyId } })
      return NextResponse.json({ ok: true })
    }

    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID komentar wajib diisi.' }, { status: 400 })
    }

    const existing = await prisma.curriculumComment.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Komentar tidak ditemukan.' }, { status: 404 })
    }

    const isSuperAdmin = auth.user.role === 'super_admin'
    const isAuthor = existing.authorId === auth.user.id
    if (!isSuperAdmin && (!isAuthor || existing.status !== 'open')) {
      return forbiddenResponse('Anda hanya dapat menghapus masukan milik sendiri yang belum selesai.')
    }

    await prisma.curriculumComment.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus komentar.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
