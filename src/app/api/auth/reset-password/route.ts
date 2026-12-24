import { NextResponse } from 'next/server'
import { hashPassword, verifyOtpHash, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const email = String(body.email || '').trim().toLowerCase()
    const otp = String(body.otp || '').trim()
    const newPassword = String(body.newPassword || '')

    if (!email || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { ok: false, message: 'Masukkan email dan kode OTP 6 digit yang valid.' },
        { status: 400 },
      )
    }

    if (newPassword.length < 6 || newPassword.length > 100) {
      return NextResponse.json(
        { ok: false, message: 'Password baru harus antara 6–100 karakter.' },
        { status: 400 },
      )
    }

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Akun tidak ditemukan.' }, { status: 404 })
    }

    const latestOtp = await prisma.emailOtp.findFirst({
      where: { userId: user.id, purpose: 'RESET_PASSWORD', usedAt: null },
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

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: hashPassword(newPassword),
          isVerified: true,
          verifiedAt: user.verifiedAt ?? new Date(),
        },
      }),
      prisma.emailOtp.update({
        where: { id: latestOtp.id },
        data: { usedAt: new Date() },
      }),
    ])

    return NextResponse.json({
      ok: true,
      message: 'Password berhasil diubah! Silakan masuk dengan password baru kamu.',
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mereset password.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
