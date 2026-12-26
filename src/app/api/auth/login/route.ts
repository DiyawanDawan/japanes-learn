import { NextResponse } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/auth'
import { getOrAssignUserCardMeta } from '@/lib/memberProfile'
import prisma from '@/lib/prisma'

function hasValidDatabaseUrl() {
  const url = process.env.DATABASE_URL || ''
  return url.length > 0 && !url.includes('[YOUR-PASSWORD]')
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, message: 'DATABASE_URL belum diisi password Supabase di .env.local.' },
      { status: 503 },
    )
  }

  try {
    const body = await request.json()
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, message: 'Email dan password wajib diisi.' },
        { status: 400 },
      )
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { progress: true },
    })

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { ok: false, message: 'Email atau password salah.' },
        { status: 401 },
      )
    }

    if (!user.isVerified) {
      return NextResponse.json(
        {
          ok: false,
          requiresVerification: true,
          email: user.email,
          message: 'Akun belum diaktivasi. Masukkan kode OTP dari email kamu.',
        },
        { status: 403 },
      )
    }

    const token = signSessionToken({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })

    const meta = await getOrAssignUserCardMeta(user.id, user.createdAt).catch(() => ({
      avatarUrl: null,
      memberCode: '',
      createdAt: user.createdAt.toISOString(),
      country: null,
      province: null,
      city: null,
      teachingSubjects: [] as string[],
      activeLanguages: [] as string[],
    }))

    const response = NextResponse.json({
      ok: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: meta.avatarUrl,
        memberCode: meta.memberCode || null,
        createdAt: meta.createdAt,
        country: meta.country,
        province: meta.province,
        city: meta.city,
        teachingSubjects: meta.teachingSubjects,
        activeLanguages: meta.activeLanguages,
      },
      progress: user.progress,
    })

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    })

    return response
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal login.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
