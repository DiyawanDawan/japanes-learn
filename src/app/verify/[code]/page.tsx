import type { Metadata } from 'next'
import { BadgeCheck, Calendar, Globe, MapPin, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { hasValidDatabaseUrl, normalizeUserRole } from '@/lib/auth'
import { buildFallbackMemberCode, getMemberRoleLabel } from '@/lib/memberProfile'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Verifikasi Kartu Anggota',
  description: 'Halaman verifikasi keaslian kartu anggota digital AwanNippon.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
}

interface VerifyMemberRow {
  id: string
  name: string
  role: string
  isVerified: boolean
  avatar_url: string | null
  member_code: string | null
  country: string | null
  province: string | null
  city: string | null
  teaching_subjects: string[] | null
  active_languages: string[] | null
  createdAt: Date
  activeLanguageCode: string | null
  unlockedLevel: number | null
}

function formatLangCode(code: string) {
  const c = code.toLowerCase()
  if (c === 'en') return 'Bahasa Inggris'
  if (c === 'ko') return 'Bahasa Korea'
  if (c === 'zh') return 'Bahasa Mandarin'
  if (c === 'de') return 'Bahasa Jerman'
  if (c === 'id') return 'Bahasa Indonesia'
  return 'Bahasa Jepang'
}

async function lookupMember(rawCode: string): Promise<{
  name: string
  roleLabel: string
  role: 'student' | 'teacher' | 'super_admin'
  memberCode: string
  avatarUrl: string | null
  languageName: string
  unlockedLevel: number
  country: string | null
  province: string | null
  city: string | null
  activeLanguages: string[]
  teachingSubjects: string[]
  joinedAt: Date
} | null> {
  if (!hasValidDatabaseUrl()) return null
  const normalizedCode = decodeURIComponent(rawCode || '').trim().toUpperCase()
  if (!normalizedCode || normalizedCode.length < 4) return null

  const rows = await prisma.$queryRaw<VerifyMemberRow[]>`
    SELECT
      u.id,
      u.name,
      u.role::text AS role,
      u."isVerified",
      u.avatar_url,
      u.member_code,
      u.country,
      u.province,
      u.city,
      u.teaching_subjects,
      u.active_languages,
      u."createdAt",
      p."activeLanguageCode",
      p."unlockedLevel"
    FROM "User" u
    LEFT JOIN "PlayerProgress" p ON p."userId" = u.id
    WHERE UPPER(COALESCE(u.member_code, '')) = ${normalizedCode}
       OR UPPER(u.id) = ${normalizedCode}
    LIMIT 1
  `

  let row = rows[0]
  if (!row && /^AN-\d{4}-[A-F0-9]{6}$/.test(normalizedCode)) {
    const candidates = await prisma.$queryRaw<VerifyMemberRow[]>`
      SELECT
        u.id,
        u.name,
        u.role::text AS role,
        u."isVerified",
        u.avatar_url,
        u.member_code,
        u.country,
        u.province,
        u.city,
        u.teaching_subjects,
        u.active_languages,
        u."createdAt",
        p."activeLanguageCode",
        p."unlockedLevel"
      FROM "User" u
      LEFT JOIN "PlayerProgress" p ON p."userId" = u.id
      WHERE u."isVerified" = true
      LIMIT 500
    `
    row = candidates.find(
      (c) => buildFallbackMemberCode(c.id, c.createdAt).toUpperCase() === normalizedCode,
    )
  }

  if (!row || !row.isVerified) return null

  const role = normalizeUserRole(row.role)
  const langCode = (row.activeLanguageCode || 'ja').toLowerCase()
  const lang = await prisma.language
    .findUnique({ where: { code: langCode }, select: { name: true } })
    .catch(() => null)

  return {
    name: row.name,
    role,
    roleLabel: getMemberRoleLabel(role),
    memberCode: row.member_code || buildFallbackMemberCode(row.id, row.createdAt),
    avatarUrl: row.avatar_url,
    languageName: lang?.name ?? 'Bahasa Jepang',
    unlockedLevel: row.unlockedLevel ?? 1,
    country: row.country,
    province: row.province,
    city: row.city,
    activeLanguages: Array.isArray(row.active_languages) ? row.active_languages : [],
    teachingSubjects: Array.isArray(row.teaching_subjects) ? row.teaching_subjects : [],
    joinedAt: row.createdAt,
  }
}

export default async function VerifyMemberPage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const member = await lookupMember(code).catch(() => null)

  const initials = (member?.name || 'A')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  const joinedLabel = member
    ? member.joinedAt.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  const badgeClasses =
    member?.role === 'teacher'
      ? 'bg-[#ffe9e8] text-[#7d061d] border-[#dfbfbe]'
      : member?.role === 'super_admin'
        ? 'bg-[#7d061d] text-white border-[#7d061d]'
        : 'bg-[#ffe9e8] text-[#7d061d] border-[#dfbfbe]'

  return (
    <main className="min-h-screen bg-[#fff8f7] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#dfbfbe] bg-white shadow-[0_20px_50px_-24px_rgba(125,6,29,0.28)] overflow-hidden">
        <div className="bg-[#7d061d] px-6 py-5 text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
              AwanNippon • 会員証
            </p>
            <h1 className="text-lg font-bold">Verifikasi Kartu Anggota</h1>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo_awannippon.jpeg"
            alt="Logo AwanNippon"
            className="h-10 w-10 rounded-xl object-cover bg-white shrink-0"
          />
        </div>

        <div className="p-6">
          {member ? (
            <div className="space-y-5">
              <div className="flex items-center gap-2 rounded-2xl bg-[#e6f3f2] border border-[#b9ddd9] px-4 py-3 text-[#005e5a]">
                <BadgeCheck className="w-5 h-5 shrink-0" />
                <p className="text-xs font-bold">Anggota Resmi Terverifikasi</p>
              </div>

              <div className="flex items-center gap-4">
                {member.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={member.avatarUrl}
                    alt={member.name}
                    className="h-16 w-16 rounded-2xl object-cover border border-[#dfbfbe]"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-2xl bg-[#ffe9e8] text-[#7d061d] flex items-center justify-center text-xl font-bold border border-[#dfbfbe]">
                    {initials || 'A'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-lg font-bold text-[#251818] truncate">{member.name}</p>
                  <span
                    className={`mt-1 inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold ${badgeClasses}`}
                  >
                    {member.roleLabel}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#fff0ef] p-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#584141]">ID Anggota</span>
                  <span className="font-mono font-bold text-[#251818]">{member.memberCode}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#584141]">
                    <Globe className="w-3.5 h-3.5" /> Bahasa Aktif
                  </span>
                  <span className="font-semibold text-[#251818]">
                    {member.languageName} • Lv.{member.unlockedLevel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#584141]">
                    <Calendar className="w-3.5 h-3.5" /> Bergabung
                  </span>
                  <span className="font-semibold text-[#251818]">{joinedLabel}</span>
                </div>
                {(member.city || member.province || member.country) && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[#584141]">
                      <MapPin className="w-3.5 h-3.5" /> Domisili
                    </span>
                    <span className="font-semibold text-[#251818] text-right">
                      {[member.city, member.province, member.country].filter(Boolean).join(', ')}
                    </span>
                  </div>
                )}
                {member.activeLanguages.length > 0 && (
                  <div className="pt-2 border-t border-[#dfbfbe]/60 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#584141]">Bahasa Aktif</p>
                    <div className="flex flex-wrap gap-1.5">
                      {member.activeLanguages.map((code) => (
                        <span
                          key={code}
                          className="rounded-full bg-white border border-[#dfbfbe] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d]"
                        >
                          {formatLangCode(code)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {member.teachingSubjects.length > 0 && (
                  <div className="pt-2 border-t border-[#dfbfbe]/60 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#584141]">
                      {member.role === 'student' ? 'Fokus Belajar' : 'Materi yang Diajarkan'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {member.teachingSubjects.map((sub) => (
                        <span
                          key={sub}
                          className="rounded-full bg-[#ffe9e8] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d]"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-3">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#ffe9e8] text-[#9e2431] flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#251818]">
                Kartu Tidak Ditemukan
              </h2>
              <p className="text-xs leading-relaxed text-[#584141]">
                Kode anggota tidak terdaftar atau akun belum aktif. Pastikan Anda memindai kartu anggota digital resmi AwanNippon.
              </p>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-[#f0dce0] text-center">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full bg-[#7d061d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#9e2431] transition"
            >
              Kunjungi AwanNippon
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
