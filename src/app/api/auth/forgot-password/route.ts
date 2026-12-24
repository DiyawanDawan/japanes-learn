import { NextResponse } from 'next/server'
import {
  generateOtpCode,
  hashOtp,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  verifySameOrigin,
} from '@/lib/auth'
import { sendOtpEmail } from '@/lib/mailer'
import prisma from '@/lib/prisma'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const email = String(body.email || '').trim().toLowerCase()

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json({ ok: false, message: 'Format email tidak valid.' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      // Return generic success response to prevent email enumeration
      return NextResponse.json({
        ok: true,
        email,
        cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        message: 'Jika email terdaftar, kode OTP reset password telah dikirim.',
      })
    }

    // Cooldown check (60s) to prevent spam on both initial & resend requests
    const latestOtp = await prisma.emailOtp.findFirst({
      where: { userId: user.id, purpose: 'RESET_PASSWORD' },
      orderBy: { createdAt: 'desc' },
    })

    if (latestOtp) {
      const elapsedSeconds = Math.floor((Date.now() - latestOtp.createdAt.getTime()) / 1000)
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds
        return NextResponse.json(
          {
            ok: false,
            cooldownRemaining: waitSeconds,
            message: `Tunggu ${waitSeconds} detik sebelum mengirim ulang kode OTP.`,
          },
          { status: 429 },
        )
      }
    }

    const otpCode = generateOtpCode()
    const otpHash = hashOtp(otpCode)
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000)

    await prisma.$transaction([
      prisma.emailOtp.updateMany({
        where: { userId: user.id, purpose: 'RESET_PASSWORD', usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.emailOtp.create({
        data: {
          userId: user.id,
          email,
          otpHash,
          purpose: 'RESET_PASSWORD',
          maxAttempts: OTP_MAX_ATTEMPTS,
          expiresAt,
        },
      }),
    ])

    const mailResult = await sendOtpEmail({
      toEmail: email,
      name: user.name,
      otpCode,
      purpose: 'reset-password',
    })

    if (!mailResult.delivered) {
      return NextResponse.json(
        { ok: false, message: `Gagal mengirim OTP reset password: ${mailResult.error}` },
        { status: 500 },
      )
    }

    return NextResponse.json({
      ok: true,
      email,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      message: 'Kode OTP reset password telah dikirim ke email kamu.',
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memproses lupa password.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
