import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import { buildFallbackMemberCode } from '@/lib/memberProfile'
import prisma from '@/lib/prisma'

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('q')?.trim() || ''
    const roleFilter = searchParams.get('role')?.trim().toLowerCase() || ''
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const normalizedFilter =
      roleFilter === 'user' ? 'student' : roleFilter

    const where = {
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
            ],
          }
        : {}),
      ...(normalizedFilter === 'student' ||
      normalizedFilter === 'teacher' ||
      normalizedFilter === 'super_admin'
        ? { role: normalizedFilter as 'student' | 'teacher' | 'super_admin' }
        : {}),
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isVerified: true,
          verifiedAt: true,
          createdAt: true,
          updatedAt: true,
          progress: {
            select: {
              id: true,
              playerKey: true,
              xp: true,
              totalScore: true,
              unlockedLevel: true,
              unlockedStage: true,
              completedLevels: true,
              completedStages: true,
              writtenChars: true,
              weakChars: true,
              charMastery: true,
            },
          },
          _count: {
            select: { studyLogs: true, otps: true },
          },
        },
      }),
    ])

    // Merge avatar_url, member_code, and activeLanguageCode cleanly via raw query
    const userIds = users.map((u) => u.id)
    const metaMap = new Map<
      string,
      {
        avatarUrl: string | null
        memberCode: string | null
        activeLanguageCode: string | null
        country: string | null
        province: string | null
        city: string | null
        teachingSubjects: string[]
        activeLanguages: string[]
      }
    >()
    if (userIds.length > 0) {
      const metaRows = await prisma.$queryRaw<
        Array<{
          id: string
          avatar_url: string | null
          member_code: string | null
          activeLanguageCode: string | null
          country: string | null
          province: string | null
          city: string | null
          teaching_subjects: string[] | null
          active_languages: string[] | null
        }>
      >`
        SELECT u.id, u.avatar_url, u.member_code, u.country, u.province, u.city, u.teaching_subjects, u.active_languages, p."activeLanguageCode"
        FROM "User" u
        LEFT JOIN "PlayerProgress" p ON p."userId" = u.id
        WHERE u.id = ANY(${userIds}::text[])
      `.catch(() => [])
      for (const r of metaRows) {
        metaMap.set(r.id, {
          avatarUrl: r.avatar_url ?? null,
          memberCode: r.member_code ?? null,
          activeLanguageCode: r.activeLanguageCode ?? 'ja',
          country: r.country ?? null,
          province: r.province ?? null,
          city: r.city ?? null,
          teachingSubjects: Array.isArray(r.teaching_subjects) ? r.teaching_subjects : [],
          activeLanguages: Array.isArray(r.active_languages) ? r.active_languages : [],
        })
      }
    }

    const enrichedUsers = users.map((u) => {
      const meta = metaMap.get(u.id)
      return {
        ...u,
        avatarUrl: meta?.avatarUrl ?? null,
        memberCode: meta?.memberCode || buildFallbackMemberCode(u.id, u.createdAt),
        activeLanguageCode: meta?.activeLanguageCode ?? 'ja',
        country: meta?.country ?? null,
        province: meta?.province ?? null,
        city: meta?.city ?? null,
        teachingSubjects: meta?.teachingSubjects ?? [],
        activeLanguages: meta?.activeLanguages ?? [],
      }
    })

    return NextResponse.json({
      ok: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: enrichedUsers,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat daftar pengguna.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const body = await request.json()
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID user wajib diisi.' }, { status: 400 })
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, isVerified: true, verifiedAt: true },
    })
    if (!target) {
      return NextResponse.json({ ok: false, message: 'User tidak ditemukan.' }, { status: 404 })
    }

    const rawRole = typeof body.role === 'string' ? body.role.trim().toLowerCase() : ''
    const nextRole =
      rawRole === 'super_admin'
        ? 'super_admin'
        : rawRole === 'teacher'
          ? 'teacher'
          : rawRole === 'student' || rawRole === 'user'
            ? 'student'
            : undefined

    if (nextRole && nextRole !== 'super_admin' && target.role === 'super_admin') {
      if (target.id === auth.user.id) {
        return NextResponse.json(
          { ok: false, message: 'Tidak dapat menurunkan role akun Anda sendiri.' },
          { status: 400 },
        )
      }
      const adminCount = await prisma.user.count({ where: { role: 'super_admin' } })
      if (adminCount <= 1) {
        return NextResponse.json(
          { ok: false, message: 'Minimal harus ada 1 Super Admin aktif.' },
          { status: 400 },
        )
      }
    }

    const name =
      typeof body.name === 'string' && body.name.trim().length >= 2
        ? body.name.trim().slice(0, 60)
        : undefined
    const isVerified = typeof body.isVerified === 'boolean' ? body.isVerified : undefined

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(nextRole !== undefined ? { role: nextRole } : {}),
        ...(isVerified !== undefined
          ? { isVerified, verifiedAt: isVerified ? (target.verifiedAt ?? new Date()) : null }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isVerified: true,
        verifiedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return NextResponse.json({ ok: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui user.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')?.trim() || ''
    if (!id) {
      return NextResponse.json({ ok: false, message: 'ID user wajib diisi.' }, { status: 400 })
    }

    if (id === auth.user.id) {
      return NextResponse.json(
        { ok: false, message: 'Tidak dapat menghapus akun Anda sendiri.' },
        { status: 400 },
      )
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    })
    if (!target) {
      return NextResponse.json({ ok: false, message: 'User tidak ditemukan.' }, { status: 404 })
    }

    if (target.role === 'super_admin') {
      const adminCount = await prisma.user.count({ where: { role: 'super_admin' } })
      if (adminCount <= 1) {
        return NextResponse.json(
          { ok: false, message: 'Tidak dapat menghapus Super Admin terakhir.' },
          { status: 400 },
        )
      }
    }

    await prisma.user.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus user.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
