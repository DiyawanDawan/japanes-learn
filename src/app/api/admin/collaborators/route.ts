import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import { canManageCollaborators, forbiddenResponse } from '@/lib/rbac'
import prisma from '@/lib/prisma'

const ALLOWED_SCOPES = new Set(['full_language', 'level', 'unit', 'section', 'topic'])

function normalizeScope(raw: unknown): 'full_language' | 'level' | 'unit' | 'section' | 'topic' {
  const val = String(raw || '').trim().toLowerCase()
  return ALLOWED_SCOPES.has(val)
    ? (val as 'full_language' | 'level' | 'unit' | 'section' | 'topic')
    : 'unit'
}

function resolveCollaboratorTargetHref(
  scope: string,
  targetId: string | null | undefined,
  langCode: string,
  sectionUnitMap: Map<string, string>,
): string {
  const encLang = encodeURIComponent(langCode)
  if (scope === 'unit' && targetId) {
    return `/admin/materials/${encodeURIComponent(targetId)}`
  }
  if (scope === 'section' && targetId) {
    const unitId = sectionUnitMap.get(targetId)
    if (unitId) {
      return `/admin/materials/${encodeURIComponent(unitId)}?sectionId=${encodeURIComponent(targetId)}`
    }
  }
  if (scope === 'topic' && targetId) {
    return `/admin/topics/${encodeURIComponent(targetId)}`
  }
  if (scope === 'level' && targetId) {
    return `/admin?tab=units&lang=${encLang}&levelId=${encodeURIComponent(targetId)}`
  }
  return `/admin?tab=units&lang=${encLang}`
}

export async function GET(request: Request) {
  const auth = await requirePortalAccess()
  if (!auth.ok || !auth.user) return auth.response!

  try {
    const { searchParams } = new URL(request.url)
    const rawLang = extractLanguageParam(request) || searchParams.get('lang')?.trim() || ''

    // Always return incoming invitations for the current user
    const myInvitations = await prisma.curriculumCollaborator.findMany({
      where: { collaboratorUserId: auth.user.id },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        language: { select: { id: true, code: true, name: true, flagEmoji: true } },
        owner: { select: { id: true, name: true, email: true } },
        inviter: { select: { id: true, name: true, email: true } },
      },
    })

    // Resolve target labels for incoming invitations
    const targetIds = Array.from(
      new Set(myInvitations.map((i) => i.scopeTargetId).filter((x): x is string => Boolean(x))),
    )
    const [invLevels, invUnits, invSections, invTopics] = targetIds.length
      ? await Promise.all([
          prisma.languageLevel.findMany({
            where: { id: { in: targetIds } },
            select: { id: true, code: true, name: true },
          }),
          prisma.curriculumUnit.findMany({
            where: { id: { in: targetIds } },
            select: { id: true, title: true },
          }),
          prisma.unitSection.findMany({
            where: { id: { in: targetIds } },
            select: { id: true, title: true, unitId: true },
          }),
          prisma.sectionTopic.findMany({
            where: { id: { in: targetIds } },
            select: { id: true, title: true, sectionId: true, section: { select: { unitId: true } } },
          }),
        ])
      : [[], [], [], []]

    const labelMap = new Map<string, string>()
    const sectionUnitMap = new Map<string, string>()
    for (const lv of invLevels) labelMap.set(lv.id, `${lv.code} — ${lv.name}`)
    for (const u of invUnits) labelMap.set(u.id, u.title)
    for (const s of invSections) {
      labelMap.set(s.id, s.title)
      sectionUnitMap.set(s.id, s.unitId)
    }
    for (const t of invTopics) {
      labelMap.set(t.id, t.title)
      if (t.section?.unitId) sectionUnitMap.set(t.sectionId, t.section.unitId)
    }

    const enrichedMyInvitations = myInvitations.map((inv) => ({
      ...inv,
      targetLabel: inv.scopeTargetId ? (labelMap.get(inv.scopeTargetId) ?? inv.scopeTargetId) : null,
      targetHref: resolveCollaboratorTargetHref(
        inv.accessScope,
        inv.scopeTargetId,
        inv.language?.code ?? 'ja',
        sectionUnitMap,
      ),
    }))

    // Selected language collaborators (only if user is Owner or Super Admin)
    const language = await resolveLanguage(rawLang, { allowInactive: true })
    const canManage = await canManageCollaborators(auth.user, language.id)

    if (!canManage) {
      return NextResponse.json({
        ok: true,
        language,
        canManage: false,
        myInvitations: enrichedMyInvitations,
        collaborators: [],
        scopeOptions: { levels: [], units: [], sections: [], topics: [] },
      })
    }

    const langRecord = await prisma.language.findUnique({
      where: { id: language.id },
      select: { createdBy: true },
    })
    const excludedIds = Array.from(
      new Set([auth.user.id, ...(langRecord?.createdBy ? [langRecord.createdBy] : [])]),
    )

    const [collaborators, levels, units, sections, topics, teacherCandidates] = await Promise.all([
      prisma.curriculumCollaborator.findMany({
        where: { languageId: language.id },
        orderBy: [{ createdAt: 'desc' }],
        include: {
          collaborator: { select: { id: true, name: true, email: true, role: true } },
          inviter: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.languageLevel.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        select: { id: true, code: true, name: true },
      }),
      prisma.curriculumUnit.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }, { unitNumber: 'asc' }],
        select: {
          id: true,
          title: true,
          unitNumber: true,
          level: { select: { code: true } },
        },
      }),
      prisma.unitSection.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }],
        select: {
          id: true,
          title: true,
          unitId: true,
          unit: { select: { title: true } },
        },
      }),
      prisma.sectionTopic.findMany({
        where: { languageId: language.id },
        orderBy: [{ sortOrder: 'asc' }],
        select: {
          id: true,
          title: true,
          sectionId: true,
          section: { select: { title: true, unit: { select: { title: true } } } },
        },
      }),
      prisma.user.findMany({
        where: {
          isVerified: true,
          role: { in: ['teacher', 'super_admin'] },
          id: { notIn: excludedIds },
        },
        orderBy: [{ name: 'asc' }],
        take: 100,
        select: { id: true, name: true, email: true, role: true },
      }),
    ])

    for (const lv of levels) labelMap.set(lv.id, `${lv.code} — ${lv.name}`)
    for (const u of units) labelMap.set(u.id, u.title)
    for (const s of sections) {
      labelMap.set(s.id, `${s.unit.title} › ${s.title}`)
      sectionUnitMap.set(s.id, s.unitId)
    }
    for (const t of topics) labelMap.set(t.id, `${t.section.unit.title} › ${t.section.title} › ${t.title}`)

    const enrichedCollaborators = collaborators.map((c) => ({
      ...c,
      targetLabel: c.scopeTargetId ? (labelMap.get(c.scopeTargetId) ?? c.scopeTargetId) : null,
      targetHref: resolveCollaboratorTargetHref(
        c.accessScope,
        c.scopeTargetId,
        language.code,
        sectionUnitMap,
      ),
    }))

    return NextResponse.json({
      ok: true,
      language,
      canManage: true,
      myInvitations: enrichedMyInvitations,
      collaborators: enrichedCollaborators,
      scopeOptions: { levels, units, sections, topics },
      teacherCandidates,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar kolaborator.'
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
    const languageIdParam = String(body.languageId || '').trim()
    const accessScope = normalizeScope(body.accessScope)
    const scopeTargetId =
      accessScope === 'full_language'
        ? null
        : String(body.scopeTargetId || '').trim() || null
    const canEdit = typeof body.canEdit === 'boolean' ? body.canEdit : true

    // Flow A: Teacher requesting edit access from the Language Owner
    if (body.action === 'requestAccess') {
      const language = languageIdParam
        ? await prisma.language.findUnique({ where: { id: languageIdParam } })
        : await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })
      if (!language) {
        return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
      }
      if (accessScope !== 'full_language' && !scopeTargetId) {
        return NextResponse.json(
          { ok: false, message: 'Pilih target cakupan terlebih dahulu.' },
          { status: 400 },
        )
      }
      if (auth.user.role === 'super_admin' || language.createdBy === auth.user.id) {
        return NextResponse.json(
          { ok: false, message: 'Anda sudah memiliki akses penuh pada bahasa ini.' },
          { status: 400 },
        )
      }

      const ownerId = language.createdBy
      if (!ownerId) {
        return NextResponse.json(
          { ok: false, message: 'Bahasa ini belum memiliki pemilik yang dapat dihubungi.' },
          { status: 400 },
        )
      }

      const existingReq = await prisma.curriculumCollaborator.findFirst({
        where: {
          languageId: language.id,
          collaboratorUserId: auth.user.id,
          accessScope,
          scopeTargetId,
        },
      })

      const cleanRequestNote =
        typeof body.note === 'string' && body.note.trim()
          ? body.note.trim().slice(0, 300)
          : null

      let record
      if (existingReq) {
        if (existingReq.status === 'accepted') {
          return NextResponse.json(
            { ok: false, message: 'Anda sudah memiliki akses aktif pada cakupan ini.' },
            { status: 409 },
          )
        }
        if (existingReq.status === 'pending') {
          return NextResponse.json(
            { ok: false, message: 'Permintaan akses Anda sedang menunggu persetujuan pemilik bahasa.' },
            { status: 409 },
          )
        }
        record = await prisma.curriculumCollaborator.update({
          where: { id: existingReq.id },
          data: {
            status: 'pending',
            invitedBy: auth.user.id,
            canEdit: true,
            requestNote: cleanRequestNote,
          },
        })
      } else {
        record = await prisma.curriculumCollaborator.create({
          data: {
            languageId: language.id,
            ownerId,
            collaboratorUserId: auth.user.id,
            accessScope,
            scopeTargetId,
            canEdit: true,
            invitedBy: auth.user.id,
            status: 'pending',
            requestNote: cleanRequestNote,
          },
        })
      }

      const scopeLabel =
        accessScope === 'full_language'
          ? 'Semua Kurikulum Bahasa Ini'
          : accessScope === 'level'
            ? 'Level Tertentu'
            : accessScope === 'unit'
              ? 'Unit Tertentu'
              : accessScope === 'section'
                ? 'Bagian Tertentu'
                : 'Pembahasan Tertentu'
      const note =
        typeof body.note === 'string' && body.note.trim()
          ? ` Catatan: ${body.note.trim().slice(0, 200)}`
          : ''

      await prisma.notification.create({
        data: {
          recipientUserId: ownerId,
          actorUserId: auth.user.id,
          type: 'collaborator_invited',
          title: `Permintaan akses edit pada ${language.name}`,
          message: `${auth.user.name} meminta akses edit (${scopeLabel}).${note}`,
          targetType: 'collaborator',
          targetId: record.id,
          actionHref: `/admin?tab=collaborators&lang=${encodeURIComponent(language.code)}`,
        },
      })

      return NextResponse.json(
        {
          ok: true,
          data: record,
          message: 'Permintaan akses berhasil dikirim ke pemilik bahasa.',
        },
        { status: 201 },
      )
    }

    const email = String(body.email || '').trim().toLowerCase()

    if (!email) {
      return NextResponse.json({ ok: false, message: 'Email guru wajib diisi.' }, { status: 400 })
    }
    if (accessScope !== 'full_language' && !scopeTargetId) {
      return NextResponse.json(
        { ok: false, message: 'Pilih Unit, Bagian, atau Pembahasan target untuk cakupan terbatas.' },
        { status: 400 },
      )
    }

    const language = languageIdParam
      ? await prisma.language.findUnique({ where: { id: languageIdParam } })
      : await resolveLanguage(extractLanguageParam(request, body), { allowInactive: true })

    if (!language) {
      return NextResponse.json({ ok: false, message: 'Bahasa tidak ditemukan.' }, { status: 404 })
    }

    if (!(await canManageCollaborators(auth.user, language.id))) {
      return forbiddenResponse('Hanya pemilik bahasa atau Super Admin yang dapat mengundang kolaborator.')
    }

    const targetUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, isVerified: true },
    })
    if (!targetUser) {
      return NextResponse.json(
        { ok: false, message: `Akun dengan email "${email}" tidak ditemukan.` },
        { status: 404 },
      )
    }
    if (!targetUser.isVerified) {
      return NextResponse.json(
        { ok: false, message: 'Akun guru tersebut belum terverifikasi email.' },
        { status: 400 },
      )
    }
    if (targetUser.role === 'student') {
      return NextResponse.json(
        {
          ok: false,
          message:
            'Akun tersebut masih berperan sebagai Siswa. Minta Super Admin mengubah perannya menjadi Guru terlebih dahulu.',
        },
        { status: 400 },
      )
    }
    if (targetUser.id === auth.user.id || targetUser.id === language.createdBy) {
      return NextResponse.json(
        { ok: false, message: 'Pemilik bahasa sudah memiliki akses penuh secara otomatis.' },
        { status: 400 },
      )
    }

    // Validate scope target belongs to the same language
    if (scopeTargetId) {
      if (accessScope === 'level') {
        const lv = await prisma.languageLevel.findFirst({
          where: { id: scopeTargetId, languageId: language.id },
          select: { id: true },
        })
        if (!lv) {
          return NextResponse.json({ ok: false, message: 'Level target tidak ditemukan di bahasa ini.' }, { status: 400 })
        }
      } else if (accessScope === 'unit') {
        const u = await prisma.curriculumUnit.findFirst({
          where: { id: scopeTargetId, languageId: language.id },
          select: { id: true },
        })
        if (!u) {
          return NextResponse.json({ ok: false, message: 'Unit target tidak ditemukan di bahasa ini.' }, { status: 400 })
        }
      } else if (accessScope === 'section') {
        const s = await prisma.unitSection.findFirst({
          where: { id: scopeTargetId, languageId: language.id },
          select: { id: true },
        })
        if (!s) {
          return NextResponse.json({ ok: false, message: 'Bagian target tidak ditemukan di bahasa ini.' }, { status: 400 })
        }
      } else if (accessScope === 'topic') {
        const t = await prisma.sectionTopic.findFirst({
          where: { id: scopeTargetId, languageId: language.id },
          select: { id: true },
        })
        if (!t) {
          return NextResponse.json({ ok: false, message: 'Pembahasan target tidak ditemukan di bahasa ini.' }, { status: 400 })
        }
      }
    }

    const existing = await prisma.curriculumCollaborator.findFirst({
      where: {
        languageId: language.id,
        collaboratorUserId: targetUser.id,
        accessScope,
        scopeTargetId,
      },
    })

    if (existing) {
      if (existing.status === 'rejected') {
        const reInvited = await prisma.curriculumCollaborator.update({
          where: { id: existing.id },
          data: { status: 'pending', canEdit, invitedBy: auth.user.id },
        })
        return NextResponse.json({ ok: true, data: reInvited }, { status: 200 })
      }
      return NextResponse.json(
        { ok: false, message: 'Guru tersebut sudah diundang dengan cakupan akses yang sama.' },
        { status: 409 },
      )
    }

    const ownerId = language.createdBy ?? auth.user.id
    const created = await prisma.curriculumCollaborator.create({
      data: {
        languageId: language.id,
        ownerId,
        collaboratorUserId: targetUser.id,
        accessScope,
        scopeTargetId,
        canEdit,
        invitedBy: auth.user.id,
        status: 'pending',
      },
      include: {
        collaborator: { select: { id: true, name: true, email: true, role: true } },
      },
    })

    return NextResponse.json({ ok: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengundang kolaborator.'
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
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID kolaborator wajib diisi.' }, { status: 400 })
    }

    const existing = await prisma.curriculumCollaborator.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Undangan kolaborasi tidak ditemukan.' }, { status: 404 })
    }

    // Responding to a pending invitation or access request (accept / reject)
    if (body.action === 'respond') {
      const isAccessRequest = existing.invitedBy === existing.collaboratorUserId
      if (isAccessRequest) {
        if (!(await canManageCollaborators(auth.user, existing.languageId))) {
          return forbiddenResponse(
            'Hanya pemilik bahasa atau Super Admin yang dapat menyetujui atau menolak permintaan akses ini.',
          )
        }
      } else if (existing.collaboratorUserId !== auth.user.id) {
        return forbiddenResponse(
          'Hanya penerima undangan yang dapat menerima atau menolak undangan ini.',
        )
      }
      const nextStatus =
        body.status === 'accepted' ? 'accepted' : body.status === 'rejected' ? 'rejected' : null
      if (!nextStatus) {
        return NextResponse.json({ ok: false, message: 'Status respons tidak valid.' }, { status: 400 })
      }
      const updated = await prisma.curriculumCollaborator.update({
        where: { id },
        data: { status: nextStatus },
      })
      if (isAccessRequest) {
        const langInfo = await prisma.language.findUnique({
          where: { id: existing.languageId },
          select: { code: true, name: true },
        })
        await prisma.notification.create({
          data: {
            recipientUserId: existing.collaboratorUserId,
            actorUserId: auth.user.id,
            type: 'collaborator_updated',
            title:
              nextStatus === 'accepted'
                ? 'Permintaan akses Anda disetujui'
                : 'Permintaan akses Anda ditolak',
            message:
              nextStatus === 'accepted'
                ? `${auth.user.name} menyetujui permintaan akses edit Anda pada ${langInfo?.name ?? 'kurikulum'}.`
                : `${auth.user.name} menolak permintaan akses edit Anda pada ${langInfo?.name ?? 'kurikulum'}.`,
            targetType: 'collaborator',
            targetId: updated.id,
            actionHref: `/admin?tab=curriculum&lang=${encodeURIComponent(langInfo?.code ?? 'ja')}`,
          },
        })
      }
      return NextResponse.json({ ok: true, data: updated })
    }

    // Owner or Super Admin updating scope / edit permissions
    if (!(await canManageCollaborators(auth.user, existing.languageId))) {
      return forbiddenResponse('Hanya pemilik bahasa atau Super Admin yang dapat mengubah cakupan kolaborator.')
    }

    const nextScope = body.accessScope !== undefined ? normalizeScope(body.accessScope) : existing.accessScope
    const nextTargetId =
      nextScope === 'full_language'
        ? null
        : body.scopeTargetId !== undefined
          ? String(body.scopeTargetId || '').trim() || null
          : existing.scopeTargetId
    if (nextScope !== 'full_language' && !nextTargetId) {
      return NextResponse.json(
        { ok: false, message: 'Pilih Unit, Bagian, atau Pembahasan target untuk cakupan terbatas.' },
        { status: 400 },
      )
    }

    const updated = await prisma.curriculumCollaborator.update({
      where: { id },
      data: {
        accessScope: nextScope,
        scopeTargetId: nextTargetId,
        ...(typeof body.canEdit === 'boolean' ? { canEdit: body.canEdit } : {}),
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui kolaborator.'
    const status = message.includes('Unique constraint') ? 409 : 500
    return NextResponse.json({ ok: false, message }, { status })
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
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID kolaborator wajib diisi.' }, { status: 400 })
    }

    const existing = await prisma.curriculumCollaborator.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ ok: false, message: 'Data kolaborator tidak ditemukan.' }, { status: 404 })
    }

    const isSelf = existing.collaboratorUserId === auth.user.id
    const canManage = await canManageCollaborators(auth.user, existing.languageId)
    if (!isSelf && !canManage) {
      return forbiddenResponse('Anda belum memiliki izin untuk mencabut akses kolaborator ini.')
    }

    await prisma.curriculumCollaborator.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus kolaborator.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
