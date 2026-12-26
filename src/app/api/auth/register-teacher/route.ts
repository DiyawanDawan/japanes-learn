import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import {
  hasValidDatabaseUrl,
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySameOrigin,
} from '@/lib/auth'
import prisma from '@/lib/prisma'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, message: 'DATABASE_URL belum dikonfigurasi.' },
      { status: 503 },
    )
  }

  try {
    const body = await request.json()

    // AUD-05: Production gate for teacher self-registration
    const allowOpenSignup =
      process.env.NODE_ENV !== 'production' || process.env.ALLOW_OPEN_TEACHER_SIGNUP === 'true'
    const requiredInviteCode = process.env.TEACHER_INVITE_CODE?.trim() || ''

    if (!allowOpenSignup) {
      if (!requiredInviteCode) {
        return NextResponse.json(
          {
            ok: false,
            message:
              'Pendaftaran akun Guru secara langsung dinonaktifkan di lingkungan produksi. Hubungi Super Admin untuk mendapatkan akses Guru.',
          },
          { status: 403 },
        )
      }
      const submittedCode = String(body.inviteCode || '').trim()
      if (!submittedCode || !safeStringEqual(submittedCode, requiredInviteCode)) {
        return NextResponse.json(
          {
            ok: false,
            requiresInviteCode: true,
            message: 'Kode undangan Guru wajib diisi dan valid.',
          },
          { status: 403 },
        )
      }
    }

    const name = String(body.name || '').trim()
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json(
        { ok: false, message: 'Nama lengkap harus antara 2–60 karakter.' },
        { status: 400 },
      )
    }
    if (!EMAIL_REGEX.test(email) || email.length > 120) {
      return NextResponse.json({ ok: false, message: 'Format email tidak valid.' }, { status: 400 })
    }
    if (password.length < 6 || password.length > 100) {
      return NextResponse.json(
        { ok: false, message: 'Password harus antara 6–100 karakter.' },
        { status: 400 },
      )
    }

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json(
        { ok: false, message: 'Email sudah terdaftar. Silakan masuk dengan akun Anda.' },
        { status: 409 },
      )
    }

    const passwordHash = hashPassword(password)
    const now = new Date()

    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'teacher',
        isVerified: true,
        verifiedAt: now,
        progress: {
          create: {
            playerKey: `user-${email}`,
            playerName: name,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    })

    const token = signSessionToken({
      userId: created.id,
      name: created.name,
      email: created.email,
      role: 'teacher',
    })

    const response = NextResponse.json(
      {
        ok: true,
        token,
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: 'teacher',
        },
        message: 'Akun Guru berhasil dibuat dan langsung aktif.',
      },
      { status: 201 },
    )

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    })

    return response
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mendaftarkan akun Guru.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
