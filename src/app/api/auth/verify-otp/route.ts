import { NextResponse } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyOtpHash,
  verifySameOrigin,
} from '@/lib/auth'
import { getOrAssignUserCardMeta } from '@/lib/memberProfile'
import prisma from '@/lib/prisma'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const email = String(body.email || '').trim().toLowerCase()
    const otp = String(body.otp || '').trim()

    if (!email || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { ok: false, message: 'Masukkan email dan kode OTP 6 digit yang valid.' },
        { status: 400 },
      )
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { progress: true },
    })

    if (!user) {
      return NextResponse.json({ ok: false, message: 'Akun tidak ditemukan.' }, { status: 404 })
    }

    if (user.isVerified) {
      return NextResponse.json(
        { ok: false, message: 'Akun sudah aktif. Silakan langsung masuk.' },
        { status: 400 },
      )
    }

    const latestOtp = await prisma.emailOtp.findFirst({
      where: { userId: user.id, purpose: 'ACTIVATION', usedAt: null },
      orderBy: { createdAt: 'desc' },
    })

    if (!latestOtp) {
      return NextResponse.json(
        { ok: false, message: 'Kode OTP tidak ditemukan. Silakan kirim ulang kode OTP.' },
        { status: 400 },
      )
    }

    if (latestOtp.expiresAt < new Date()) {
      return NextResponse.json(
        { ok: false, message: 'Kode OTP sudah kedaluwarsa. Silakan kirim ulang kode baru.' },
        { status: 400 },
      )
    }

    if (latestOtp.attempts >= latestOtp.maxAttempts) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Terlalu banyak percobaan gagal. Silakan kirim ulang kode OTP baru.',
        },
        { status: 429 },
      )
    }

    const isMatch = verifyOtpHash(otp, latestOtp.otpHash)
    if (!isMatch) {
      const updatedOtp = await prisma.emailOtp.update({
        where: { id: latestOtp.id },
        data: { attempts: { increment: 1 } },
      })
      const remaining = Math.max(0, updatedOtp.maxAttempts - updatedOtp.attempts)
      return NextResponse.json(
        {
          ok: false,
          message:
            remaining > 0
              ? `Kode OTP salah. Sisa percobaan: ${remaining} kali.`
              : 'Batas percobaan habis. Silakan kirim ulang kode OTP.',
        },
        { status: 400 },
      )
    }

    // Activate account and mark OTP as used atomically
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true, verifiedAt: new Date() },
      }),
      prisma.emailOtp.update({
        where: { id: latestOtp.id },
        data: { usedAt: new Date() },
      }),
    ])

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
      message: 'Akun berhasil diaktivasi!',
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
    const message = error instanceof Error ? error.message : 'Gagal memverifikasi OTP.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
