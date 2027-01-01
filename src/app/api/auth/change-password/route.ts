import { NextResponse } from 'next/server'
import {
  getSessionUser,
  hasValidDatabaseUrl,
  hashPassword,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { ok: false, message: 'Permintaan tidak diizinkan.' },
      { status: 403 },
    )
  }

  if (!hasValidDatabaseUrl()) {
    return NextResponse.json(
      { ok: false, message: 'Database belum dikonfigurasi.' },
      { status: 503 },
    )
  }

  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json(
      { ok: false, message: 'Silakan masuk terlebih dahulu.' },
      { status: 401 },
    )
  }

  try {
    const body = (await request.json()) as Record<string, unknown>
    const currentPassword = String(body.currentPassword ?? '')
    const newPassword = String(body.newPassword ?? '')
    const confirmPassword =
      body.confirmPassword === undefined ? newPassword : String(body.confirmPassword ?? '')

    if (!currentPassword) {
      return NextResponse.json(
        { ok: false, message: 'Password saat ini wajib diisi.' },
        { status: 400 },
      )
    }

    if (newPassword.length < 6 || newPassword.length > 100) {
      return NextResponse.json(
        { ok: false, message: 'Password baru harus antara 6–100 karakter.' },
        { status: 400 },
      )
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { ok: false, message: 'Konfirmasi password baru tidak cocok.' },
        { status: 400 },
      )
    }

    if (newPassword === currentPassword) {
      return NextResponse.json(
        { ok: false, message: 'Password baru harus berbeda dari password saat ini.' },
        { status: 400 },
      )
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, isVerified: true, passwordHash: true },
    })

    if (!dbUser || !dbUser.isVerified) {
      return NextResponse.json(
        { ok: false, message: 'Akun tidak ditemukan atau belum aktif.' },
        { status: 403 },
      )
    }

    const validCurrent = verifyPassword(currentPassword, dbUser.passwordHash)
    if (!validCurrent) {
      return NextResponse.json(
        { ok: false, message: 'Password saat ini salah.' },
        { status: 400 },
      )
    }

    await prisma.user.update({
      where: { id: dbUser.id },
      data: { passwordHash: hashPassword(newPassword) },
    })

    return NextResponse.json({
      ok: true,
      message: 'Password berhasil diperbarui!',
    })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Gagal mengubah password.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
