import { NextResponse } from 'next/server'
import { getSessionUser, hasValidDatabaseUrl, normalizeUserRole, verifySameOrigin } from '@/lib/auth'
import {
  getOrAssignUserCardMeta,
  normalizeStringList,
  updateUserProfileDetails,
} from '@/lib/memberProfile'
import prisma from '@/lib/prisma'

export async function GET() {
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json({ ok: false, message: 'Database belum dikonfigurasi.' }, { status: 503 })
  }
  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json({ ok: false, message: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, role: true, isVerified: true, createdAt: true },
    })
    if (!dbUser || !dbUser.isVerified) {
      return NextResponse.json({ ok: false, message: 'Akun tidak ditemukan.' }, { status: 404 })
    }
    const meta = await getOrAssignUserCardMeta(dbUser.id, dbUser.createdAt)
    return NextResponse.json({
      ok: true,
      user: {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        role: normalizeUserRole(dbUser.role),
        avatarUrl: meta.avatarUrl,
        memberCode: meta.memberCode,
        createdAt: meta.createdAt,
        country: meta.country,
        province: meta.province,
        city: meta.city,
        teachingSubjects: meta.teachingSubjects,
        activeLanguages: meta.activeLanguages,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat profil.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  if (!hasValidDatabaseUrl()) {
    return NextResponse.json({ ok: false, message: 'Database belum dikonfigurasi.' }, { status: 503 })
  }
  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json({ ok: false, message: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const dbUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, email: true, role: true, isVerified: true },
    })
    if (!dbUser || !dbUser.isVerified) {
      return NextResponse.json({ ok: false, message: 'Akun tidak ditemukan atau belum aktif.' }, { status: 403 })
    }

    const updated = await updateUserProfileDetails(dbUser.id, {
      name: typeof body.name === 'string' ? body.name : undefined,
      country: body.country === undefined ? undefined : String(body.country ?? ''),
      province: body.province === undefined ? undefined : String(body.province ?? ''),
      city: body.city === undefined ? undefined : String(body.city ?? ''),
      teachingSubjects:
        body.teachingSubjects === undefined
          ? undefined
          : normalizeStringList(body.teachingSubjects, 20, 48),
      activeLanguages:
        body.activeLanguages === undefined
          ? undefined
          : normalizeStringList(body.activeLanguages, 15, 16),
    })

    return NextResponse.json({
      ok: true,
      message: 'Pengaturan profil berhasil disimpan.',
      user: {
        id: dbUser.id,
        name: updated.name,
        email: dbUser.email,
        role: normalizeUserRole(dbUser.role),
        avatarUrl: updated.avatarUrl,
        memberCode: updated.memberCode,
        createdAt: updated.createdAt,
        country: updated.country,
        province: updated.province,
        city: updated.city,
        teachingSubjects: updated.teachingSubjects,
        activeLanguages: updated.activeLanguages,
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan pengaturan profil.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
