import { NextResponse } from 'next/server'
import type { VerifiedAdminUser } from '@/lib/auth'
import prisma from '@/lib/prisma'

/**
 * RBAC Default Deny / Read-Only Enforcement (aligned with Supabase RLS principles).
 *
 * - Every mutation endpoint under `/api/admin/*` denies access (`403`) by default unless
 *   the verified session user is `super_admin`, the `language.createdBy` Owner, or an
 *   accepted `CurriculumCollaborator` with `canEdit: true` covering the exact target scope
 *   (`full_language` > `level` > `unit` > `section` > `topic`).
 * - `student` and non-collaborator `teacher` accounts are automatically Read-Only and can
 *   never bypass checks through client-side UI manipulation.
 */
export type AccessRelation =
  | 'super_admin'
  | 'owner'
  | 'collaborator_full'
  | 'collaborator_scoped'
  | 'readonly_teacher'

export interface LanguagePermissions {
  relation: AccessRelation
  isSuperAdmin: boolean
  isOwner: boolean
  isCollaborator: boolean
  canEditLanguage: boolean
  canDeleteLanguage: boolean
  canManageCollaborators: boolean
  canInviteCollaborators: boolean
  canResolveComments: boolean
  canComment: boolean
  editableLevelIds: string[]
  editableUnitIds: string[]
  editableSectionIds: string[]
  editableTopicIds: string[]
}

export function forbiddenResponse(
  message = 'Anda belum memiliki izin untuk mengubah bagian ini.',
): NextResponse {
  return NextResponse.json({ ok: false, message }, { status: 403 })
}

function buildPermissions(
  user: VerifiedAdminUser,
  languageCreatedBy: string | null,
  collabs: Array<{ accessScope: string; scopeTargetId: string | null; canEdit: boolean }>,
): LanguagePermissions {
  const isSuperAdmin = user.role === 'super_admin'
  const isOwner = Boolean(languageCreatedBy && languageCreatedBy === user.id)
  const activeEdits = collabs.filter((c) => c.canEdit)
  const hasFullCollab = activeEdits.some((c) => c.accessScope === 'full_language')

  const editableLevelIds = Array.from(
    new Set(
      activeEdits
        .filter((c) => c.accessScope === 'level' && c.scopeTargetId)
        .map((c) => c.scopeTargetId as string),
    ),
  )
  const editableUnitIds = Array.from(
    new Set(
      activeEdits
        .filter((c) => c.accessScope === 'unit' && c.scopeTargetId)
        .map((c) => c.scopeTargetId as string),
    ),
  )
  const editableSectionIds = Array.from(
    new Set(
      activeEdits
        .filter((c) => c.accessScope === 'section' && c.scopeTargetId)
        .map((c) => c.scopeTargetId as string),
    ),
  )
  const editableTopicIds = Array.from(
    new Set(
      activeEdits
        .filter((c) => c.accessScope === 'topic' && c.scopeTargetId)
        .map((c) => c.scopeTargetId as string),
    ),
  )
  const hasScopedCollab =
    editableLevelIds.length > 0 ||
    editableUnitIds.length > 0 ||
    editableSectionIds.length > 0 ||
    editableTopicIds.length > 0

  const relation: AccessRelation = isSuperAdmin
    ? 'super_admin'
    : isOwner
      ? 'owner'
      : hasFullCollab
        ? 'collaborator_full'
        : hasScopedCollab
          ? 'collaborator_scoped'
          : 'readonly_teacher'

  return {
    relation,
    isSuperAdmin,
    isOwner,
    isCollaborator: hasFullCollab || hasScopedCollab,
    canEditLanguage: isSuperAdmin || isOwner || hasFullCollab,
    canDeleteLanguage: isSuperAdmin || isOwner,
    canManageCollaborators: isSuperAdmin || isOwner,
    canInviteCollaborators: isSuperAdmin || isOwner || hasFullCollab || hasScopedCollab,
    canResolveComments: isSuperAdmin || isOwner,
    canComment: user.role === 'teacher' || isSuperAdmin,
    editableLevelIds,
    editableUnitIds,
    editableSectionIds,
    editableTopicIds,
  }
}

export async function getLanguagePermissions(
  user: VerifiedAdminUser,
  languageId: string,
): Promise<LanguagePermissions> {
  const [lang, collabs] = await Promise.all([
    prisma.language.findUnique({
      where: { id: languageId },
      select: { id: true, createdBy: true },
    }),
    user.role === 'super_admin'
      ? Promise.resolve([])
      : prisma.curriculumCollaborator.findMany({
          where: {
            languageId,
            collaboratorUserId: user.id,
            status: 'accepted',
          },
          select: { accessScope: true, scopeTargetId: true, canEdit: true },
        }),
  ])

  return buildPermissions(user, lang?.createdBy ?? null, collabs)
}

export async function getLanguagesPermissionsMap(
  user: VerifiedAdminUser,
  languages: Array<{ id: string; createdBy: string | null }>,
): Promise<Map<string, LanguagePermissions>> {
  const result = new Map<string, LanguagePermissions>()
  if (languages.length === 0) return result

  const collabs =
    user.role === 'super_admin'
      ? []
      : await prisma.curriculumCollaborator.findMany({
          where: {
            languageId: { in: languages.map((l) => l.id) },
            collaboratorUserId: user.id,
            status: 'accepted',
          },
          select: {
            languageId: true,
            accessScope: true,
            scopeTargetId: true,
            canEdit: true,
          },
        })

  const byLang = new Map<
    string,
    Array<{ accessScope: string; scopeTargetId: string | null; canEdit: boolean }>
  >()
  for (const c of collabs) {
    const list = byLang.get(c.languageId) ?? []
    list.push(c)
    byLang.set(c.languageId, list)
  }

  for (const lang of languages) {
    result.set(lang.id, buildPermissions(user, lang.createdBy, byLang.get(lang.id) ?? []))
  }
  return result
}

export async function canEditLanguage(
  user: VerifiedAdminUser,
  languageId: string,
): Promise<boolean> {
  const perm = await getLanguagePermissions(user, languageId)
  return perm.canEditLanguage
}

export async function canDeleteLanguage(
  user: VerifiedAdminUser,
  languageId: string,
): Promise<boolean> {
  const perm = await getLanguagePermissions(user, languageId)
  return perm.canDeleteLanguage
}

export async function canManageCollaborators(
  user: VerifiedAdminUser,
  languageId: string,
): Promise<boolean> {
  const perm = await getLanguagePermissions(user, languageId)
  return perm.canManageCollaborators
}

/**
 * Checks whether `user` is permitted to invite / delegate edit access for a specific
 * scope (`full_language` | `level` | `unit` | `section` | `topic`) inside `languageId`.
 *
 * - Super Admin, Language Owner, and Full 1 Bahasa (`full_language`) collaborators can
 *   invite any scope inside that language.
 * - Scoped collaborators (`level` | `unit` | `section` | `topic`) can ONLY invite targets
 *   strictly equal to or nested inside their own accepted edit scope (no privilege escalation).
 */
export async function canInviteTarget(
  user: VerifiedAdminUser,
  languageId: string,
  accessScope: 'full_language' | 'level' | 'unit' | 'section' | 'topic',
  scopeTargetId: string | null,
): Promise<boolean> {
  const perm = await getLanguagePermissions(user, languageId)
  if (accessScope === 'full_language') {
    return perm.canEditLanguage
  }
  if (!scopeTargetId) return false

  if (accessScope === 'level') {
    const lv = await prisma.languageLevel.findFirst({
      where: { id: scopeTargetId, languageId },
      select: { id: true },
    })
    if (!lv) return false
    return perm.canEditLanguage || perm.editableLevelIds.includes(lv.id)
  }

  if (accessScope === 'unit') {
    const u = await prisma.curriculumUnit.findFirst({
      where: { id: scopeTargetId, languageId },
      select: { id: true, levelId: true },
    })
    if (!u) return false
    return (
      perm.canEditLanguage ||
      perm.editableLevelIds.includes(u.levelId) ||
      perm.editableUnitIds.includes(u.id)
    )
  }

  if (accessScope === 'section') {
    const s = await prisma.unitSection.findFirst({
      where: { id: scopeTargetId, languageId },
      select: { id: true, unitId: true, unit: { select: { levelId: true } } },
    })
    if (!s) return false
    return (
      perm.canEditLanguage ||
      perm.editableLevelIds.includes(s.unit.levelId) ||
      perm.editableUnitIds.includes(s.unitId) ||
      perm.editableSectionIds.includes(s.id)
    )
  }

  const t = await prisma.sectionTopic.findFirst({
    where: { id: scopeTargetId, languageId },
    select: {
      id: true,
      sectionId: true,
      section: { select: { unitId: true, unit: { select: { levelId: true } } } },
    },
  })
  if (!t) return false
  return (
    perm.canEditLanguage ||
    perm.editableLevelIds.includes(t.section.unit.levelId) ||
    perm.editableUnitIds.includes(t.section.unitId) ||
    perm.editableSectionIds.includes(t.sectionId) ||
    perm.editableTopicIds.includes(t.id)
  )
}

export async function canResolveComment(
  user: VerifiedAdminUser,
  languageId: string,
): Promise<boolean> {
  const perm = await getLanguagePermissions(user, languageId)
  return perm.canResolveComments
}

export async function canEditLevel(
  user: VerifiedAdminUser,
  levelId: string,
): Promise<boolean> {
  if (user.role === 'super_admin') return true
  const level = await prisma.languageLevel.findUnique({
    where: { id: levelId },
    select: { id: true, languageId: true },
  })
  if (!level) return false
  const perm = await getLanguagePermissions(user, level.languageId)
  return perm.canEditLanguage || perm.editableLevelIds.includes(level.id)
}

export async function canEditUnit(
  user: VerifiedAdminUser,
  unitId: string,
): Promise<boolean> {
  if (user.role === 'super_admin') return true
  const unit = await prisma.curriculumUnit.findUnique({
    where: { id: unitId },
    select: { id: true, levelId: true, languageId: true },
  })
  if (!unit) return false
  const perm = await getLanguagePermissions(user, unit.languageId)
  return (
    perm.canEditLanguage ||
    perm.editableLevelIds.includes(unit.levelId) ||
    perm.editableUnitIds.includes(unit.id)
  )
}

export async function canEditSection(
  user: VerifiedAdminUser,
  sectionId: string,
): Promise<boolean> {
  if (user.role === 'super_admin') return true
  const section = await prisma.unitSection.findUnique({
    where: { id: sectionId },
    select: {
      id: true,
      unitId: true,
      languageId: true,
      unit: { select: { levelId: true } },
    },
  })
  if (!section) return false
  const perm = await getLanguagePermissions(user, section.languageId)
  return (
    perm.canEditLanguage ||
    perm.editableLevelIds.includes(section.unit.levelId) ||
    perm.editableUnitIds.includes(section.unitId) ||
    perm.editableSectionIds.includes(section.id)
  )
}

export async function canEditTopic(
  user: VerifiedAdminUser,
  topicId: string,
): Promise<boolean> {
  if (user.role === 'super_admin') return true
  const topic = await prisma.sectionTopic.findUnique({
    where: { id: topicId },
    select: {
      id: true,
      sectionId: true,
      languageId: true,
      section: { select: { unitId: true, unit: { select: { levelId: true } } } },
    },
  })
  if (!topic) return false
  const perm = await getLanguagePermissions(user, topic.languageId)
  return (
    perm.canEditLanguage ||
    perm.editableLevelIds.includes(topic.section.unit.levelId) ||
    perm.editableUnitIds.includes(topic.section.unitId) ||
    perm.editableSectionIds.includes(topic.sectionId) ||
    perm.editableTopicIds.includes(topic.id)
  )
}

export async function canEditMaterial(
  user: VerifiedAdminUser,
  materialId: string,
): Promise<boolean> {
  if (user.role === 'super_admin') return true
  const mat = await prisma.topicMaterial.findUnique({
    where: { id: materialId },
    select: { topicId: true },
  })
  if (!mat) return false
  return canEditTopic(user, mat.topicId)
}

export async function canEditArenaItem(
  user: VerifiedAdminUser,
  item: {
    languageId: string
    levelId?: string | null
    curriculumUnitId?: string | null
  },
): Promise<boolean> {
  if (user.role === 'super_admin') return true
  const perm = await getLanguagePermissions(user, item.languageId)
  if (perm.canEditLanguage) return true
  if (item.levelId && perm.editableLevelIds.includes(item.levelId)) return true
  if (item.curriculumUnitId && perm.editableUnitIds.includes(item.curriculumUnitId)) return true
  return false
}
