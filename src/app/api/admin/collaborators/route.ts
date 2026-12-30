import { NextResponse } from 'next/server'
import { requirePortalAccess, verifySameOrigin } from '@/lib/auth'
import { extractLanguageParam, resolveLanguage } from '@/lib/language'
import {
  canInviteTarget,
  canManageCollaborators,
  forbiddenResponse,
  getLanguagePermissions,
} from '@/lib/rbac'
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

    // Selected language collaborators (Owner, Super Admin, Full 1 Bahasa, or Scoped Collaborator)
    const language = await resolveLanguage(rawLang, { allowInactive: true })
    const perm = await getLanguagePermissions(auth.user, language.id)
    const isOwnerOrSuperAdmin = perm.isSuperAdmin || perm.isOwner
    const canInvite = perm.canInviteCollaborators

    if (!canInvite) {
      return NextResponse.json({
        ok: true,
        language,
        canManage: false,
        accessRelation: perm.relation,
        allowedScopes: [],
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

    const [collaborators, allLevels, allUnits, allSections, allTopics, teacherCandidates] =
      await Promise.all([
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
            levelId: true,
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
            unit: { select: { title: true, levelId: true } },
          },
        }),
        prisma.sectionTopic.findMany({
          where: { languageId: language.id },
          orderBy: [{ sortOrder: 'asc' }],
          select: {
            id: true,
            title: true,
            sectionId: true,
            section: {
              select: {
                title: true,
                unitId: true,
                unit: { select: { title: true, levelId: true } },
              },
            },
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

    for (const lv of allLevels) labelMap.set(lv.id, `${lv.code} — ${lv.name}`)
    for (const u of allUnits) labelMap.set(u.id, u.title)
    for (const s of allSections) {
      labelMap.set(s.id, `${s.unit.title} › ${s.title}`)
      sectionUnitMap.set(s.id, s.unitId)
    }
    for (const t of allTopics) {
      labelMap.set(t.id, `${t.section.unit.title} › ${t.section.title} › ${t.title}`)
    }

    // Filter scope options strictly to what the current user is allowed to delegate
    const allowedLevelSet = new Set(
      perm.canEditLanguage ? allLevels.map((lv) => lv.id) : perm.editableLevelIds,
    )
    const allowedUnitSet = new Set(
      perm.canEditLanguage
        ? allUnits.map((u) => u.id)
        : allUnits
            .filter((u) => allowedLevelSet.has(u.levelId) || perm.editableUnitIds.includes(u.id))
            .map((u) => u.id),
    )
    const allowedSectionSet = new Set(
      perm.canEditLanguage
        ? allSections.map((s) => s.id)
        : allSections
            .filter(
              (s) =>
                allowedLevelSet.has(s.unit.levelId) ||
                allowedUnitSet.has(s.unitId) ||
                perm.editableSectionIds.includes(s.id),
            )
            .map((s) => s.id),
    )
    const allowedTopicSet = new Set(
      perm.canEditLanguage
        ? allTopics.map((t) => t.id)
        : allTopics
            .filter(
              (t) =>
                allowedLevelSet.has(t.section.unit.levelId) ||
                allowedUnitSet.has(t.section.unitId) ||
                allowedSectionSet.has(t.sectionId) ||
                perm.editableTopicIds.includes(t.id),
            )
            .map((t) => t.id),
    )

    const levels = allLevels.filter((lv) => allowedLevelSet.has(lv.id))
    const units = allUnits.filter((u) => allowedUnitSet.has(u.id))
    const sections = allSections.filter((s) => allowedSectionSet.has(s.id))
    const topics = allTopics.filter((t) => allowedTopicSet.has(t.id))

    const allowedScopes: Array<'full_language' | 'level' | 'unit' | 'section' | 'topic'> = []
    if (perm.canEditLanguage) allowedScopes.push('full_language')
    if (levels.length > 0) allowedScopes.push('level')
    if (units.length > 0) allowedScopes.push('unit')
    if (sections.length > 0) allowedScopes.push('section')
    if (topics.length > 0) allowedScopes.push('topic')

    const isRowWithinPerm = (c: { accessScope: string; scopeTargetId: string | null }) => {
      if (perm.canEditLanguage) return true
      if (!c.scopeTargetId) return false
      if (c.accessScope === 'level') return allowedLevelSet.has(c.scopeTargetId)
      if (c.accessScope === 'unit') return allowedUnitSet.has(c.scopeTargetId)
      if (c.accessScope === 'section') return allowedSectionSet.has(c.scopeTargetId)
      if (c.accessScope === 'topic') return allowedTopicSet.has(c.scopeTargetId)
      return false
    }

    const visibleCollaborators = perm.canEditLanguage
      ? collaborators
      : collaborators.filter(
          (c) =>
            c.collaboratorUserId !== auth.user.id &&
            (c.invitedBy === auth.user.id || isRowWithinPerm(c)),
        )

    const enrichedCollaborators = visibleCollaborators.map((c) => {
      const isSelf = c.collaboratorUserId === auth.user.id
      const isAccessRequest = c.invitedBy === c.collaboratorUserId
      const canModifyThisRow =
        isOwnerOrSuperAdmin ||
        (!isSelf &&
          ((perm.canEditLanguage &&
            (c.invitedBy === auth.user.id || c.accessScope !== 'full_language')) ||
            c.invitedBy === auth.user.id))
      const canApproveThisRow =
        c.status === 'pending' &&
        isAccessRequest &&
        !isSelf &&
        (isOwnerOrSuperAdmin || isRowWithinPerm(c))

      return {
        ...c,
        targetLabel: c.scopeTargetId ? (labelMap.get(c.scopeTargetId) ?? c.scopeTargetId) : null,
        targetHref: resolveCollaboratorTargetHref(
          c.accessScope,
          c.scopeTargetId,
          language.code,
          sectionUnitMap,
        ),
        canApprove: canApproveThisRow,
        canEditRow: canModifyThisRow,
        canRevokeRow: canModifyThisRow,
      }
    })

    return NextResponse.json({
      ok: true,
      language,
      canManage: true,
      accessRelation: perm.relation,
      allowedScopes,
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

    if (!(await canInviteTarget(auth.user, language.id, accessScope, scopeTargetId))) {
      return forbiddenResponse(
        'Anda hanya dapat mengundang kolaborator pada cakupan akses yang Anda miliki.',
      )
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
        if (existing.collaboratorUserId === auth.user.id) {
          return forbiddenResponse('Anda tidak dapat menyetujui permintaan akses milik sendiri.')
        }
        const canApprove =
          (await canManageCollaborators(auth.user, existing.languageId)) ||
          (await canInviteTarget(
            auth.user,
            existing.languageId,
            normalizeScope(existing.accessScope),
            existing.scopeTargetId,
          ))
        if (!canApprove) {
          return forbiddenResponse(
            'Anda belum memiliki izin untuk menyetujui atau menolak permintaan akses pada cakupan ini.',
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

    // Owner, Super Admin, Full 1 Bahasa collaborator, or Inviter updating scope within their allowed authority
    const perm = await getLanguagePermissions(auth.user, existing.languageId)
    const isOwnerOrSuperAdmin = perm.isSuperAdmin || perm.isOwner
    const isSelf = existing.collaboratorUserId === auth.user.id
    const canModifyExisting =
      isOwnerOrSuperAdmin ||
      (!isSelf &&
        ((perm.canEditLanguage &&
          (existing.invitedBy === auth.user.id || existing.accessScope !== 'full_language')) ||
          existing.invitedBy === auth.user.id))

    if (!canModifyExisting) {
      return forbiddenResponse('Anda belum memiliki izin untuk mengubah cakupan kolaborator ini.')
    }

    const nextScope = body.accessScope !== undefined ? normalizeScope(body.accessScope) : normalizeScope(existing.accessScope)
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

    if (!(await canInviteTarget(auth.user, existing.languageId, nextScope, nextTargetId))) {
      return forbiddenResponse(
        'Anda hanya dapat menetapkan cakupan yang berada di dalam batas akses Anda sendiri.',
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
    const perm = await getLanguagePermissions(auth.user, existing.languageId)
    const isOwnerOrSuperAdmin = perm.isSuperAdmin || perm.isOwner
    const canRevoke =
      isSelf ||
      isOwnerOrSuperAdmin ||
      (perm.canEditLanguage &&
        (existing.invitedBy === auth.user.id || existing.accessScope !== 'full_language')) ||
      existing.invitedBy === auth.user.id

    if (!canRevoke) {
      return forbiddenResponse('Anda belum memiliki izin untuk mencabut akses kolaborator ini.')
    }

    await prisma.curriculumCollaborator.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus kolaborator.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
