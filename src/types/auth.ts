export type PublicUserRole = 'student' | 'teacher' | 'super_admin'

export interface PublicAuthUser {
  id: string
  name: string
  email: string
  role?: PublicUserRole
  avatarUrl?: string | null
  memberCode?: string | null
  createdAt?: string | null
  country?: string | null
  province?: string | null
  city?: string | null
  teachingSubjects?: string[]
  activeLanguages?: string[]
}

export function getPublicRoleLabel(role?: PublicUserRole): string {
  if (role === 'super_admin') return 'Admin AwanNippon'
  if (role === 'teacher') return 'Guru / Pengajar'
  return 'Pelajar'
}

export function getShortRoleLabel(role?: PublicUserRole): string {
  if (role === 'super_admin') return 'Super Admin'
  if (role === 'teacher') return 'Guru'
  return 'Pelajar'
}

export function isPortalRole(role?: PublicUserRole): boolean {
  return role === 'teacher' || role === 'super_admin'
}

export function getUserInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'A'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function getUserMemberCode(user: Pick<PublicAuthUser, 'id' | 'memberCode' | 'createdAt'>): string {
  const raw = user.memberCode?.trim()
  if (raw) return raw.toUpperCase()
  const year = user.createdAt ? new Date(user.createdAt).getFullYear() : new Date().getFullYear()
  const cleanId = user.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  const suffix = cleanId.length >= 6 ? cleanId.slice(-6) : cleanId.padStart(6, '0')
  return `AN-${year}-${suffix}`
}
