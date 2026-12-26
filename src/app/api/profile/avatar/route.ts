import { NextResponse } from 'next/server'
import { getSessionUser, hasValidDatabaseUrl, verifySameOrigin } from '@/lib/auth'
import { updateUserAvatarUrl } from '@/lib/memberProfile'
import prisma from '@/lib/prisma'
import {
  isSupabaseStorageConfigured,
  removeAllUserAvatarVariants,
  uploadUserAvatar,
  validateAvatarFile,
} from '@/lib/supabaseStorage'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }

  if (!hasValidDatabaseUrl()) {
    return NextResponse.json({ ok: false, message: 'Database belum dikonfigurasi.' }, { status: 503 })
  }

  if (!isSupabaseStorageConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        message: 'Penyimpanan foto belum aktif di server. Hubungi admin untuk mengaktifkan Supabase Storage.',
      },
      { status: 503 },
    )
  }

  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json({ ok: false, message: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, isVerified: true },
  })
  if (!user || !user.isVerified) {
    return NextResponse.json({ ok: false, message: 'Akun tidak ditemukan atau belum aktif.' }, { status: 403 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file')
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, message: 'Pilih file foto terlebih dahulu.' }, { status: 400 })
    }

    const check = validateAvatarFile(file)
    if (!check.ok) {
      return NextResponse.json(
        { ok: false, message: check.message || 'File foto tidak valid.' },
        { status: 400 },
      )
    }

    const { publicUrl } = await uploadUserAvatar(user.id, file)
    await updateUserAvatarUrl(user.id, publicUrl)

    return NextResponse.json({
      ok: true,
      avatarUrl: publicUrl,
      message: 'Foto profil berhasil diperbarui.',
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengunggah foto profil.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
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
    if (isSupabaseStorageConfigured()) {
      await removeAllUserAvatarVariants(session.userId).catch(() => undefined)
    }
    await updateUserAvatarUrl(session.userId, null)
    return NextResponse.json({
      ok: true,
      avatarUrl: null,
      message: 'Foto profil dihapus.',
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus foto profil.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
