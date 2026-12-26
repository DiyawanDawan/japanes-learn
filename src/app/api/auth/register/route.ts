import { NextResponse } from 'next/server'
import {
  generateOtpCode,
  hashOtp,
  hashPassword,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  verifySameOrigin,
} from '@/lib/auth'
import { sendOtpEmail } from '@/lib/mailer'
import prisma from '@/lib/prisma'

function hasValidDatabaseUrl() {
  const url = process.env.DATABASE_URL || ''
  return url.length > 0 && !url.includes('[YOUR-PASSWORD]')
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
    const name = String(body.name || '').trim()
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json(
        { ok: false, message: 'Nama harus antara 2–60 karakter.' },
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
    if (existing && existing.isVerified) {
      return NextResponse.json(
        { ok: false, message: 'Email sudah terdaftar dan aktif. Silakan masuk.' },
        { status: 409 },
      )
    }

    const otpCode = generateOtpCode()
    const otpHash = hashOtp(otpCode)
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000)
    const passwordHash = hashPassword(password)

    let userId: string

    if (existing && !existing.isVerified) {
      // Update unverified registration & invalidate old OTPs
      const updated = await prisma.$transaction(async (tx) => {
        await tx.emailOtp.updateMany({
          where: { userId: existing.id, purpose: 'ACTIVATION', usedAt: null },
          data: { usedAt: new Date() },
        })
        const u = await tx.user.update({
          where: { id: existing.id },
          data: { name, passwordHash },
        })
        await tx.emailOtp.create({
          data: {
            userId: u.id,
            email,
            otpHash,
            purpose: 'ACTIVATION',
            maxAttempts: OTP_MAX_ATTEMPTS,
            expiresAt,
          },
        })
        return u
      })
      userId = updated.id
    } else {
      const created = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'student',
          isVerified: false,
          progress: {
            create: {
              playerKey: `user-${email}`,
              playerName: name,
            },
          },
          otps: {
            create: {
              email,
              otpHash,
              purpose: 'ACTIVATION',
              maxAttempts: OTP_MAX_ATTEMPTS,
              expiresAt,
            },
          },
        },
      })
      userId = created.id
    }

    const mailResult = await sendOtpEmail({ toEmail: email, name, otpCode })
    if (!mailResult.delivered) {
      return NextResponse.json(
        {
          ok: false,
          requiresVerification: true,
          email,
          message: `Akun tersimpan (belum aktif), namun gagal mengirim email OTP: ${mailResult.error}`,
        },
        { status: 500 },
      )
    }

    return NextResponse.json({
      ok: true,
      requiresVerification: true,
      userId,
      email,
      cooldownSeconds: 60,
      message: 'Kode OTP 6 digit telah dikirim ke email kamu. Silakan verifikasi untuk mengaktifkan akun.',
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mendaftarkan akun.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
