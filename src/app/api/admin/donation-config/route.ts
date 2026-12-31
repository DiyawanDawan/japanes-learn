import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const data = await prisma.donationConfig.findUnique({ where: { id: 'default' } })
    return NextResponse.json({ ok: true, data })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat konfigurasi donasi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, message: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const body = await request.json()
    const recipient = String(body.recipient || '').trim().slice(0, 100)
    const channel = String(body.channel || '').trim().slice(0, 100)
    const supportUrl = String(body.supportUrl || '').trim().slice(0, 300)
    const rawQrImageUrl =
      typeof body.qrImageUrl === 'string' && body.qrImageUrl.trim()
        ? body.qrImageUrl.trim()
        : null
    const message =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 400)
        : null
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : true
    const appDownloadUrl =
      typeof body.appDownloadUrl === 'string' && body.appDownloadUrl.trim()
        ? body.appDownloadUrl.trim().slice(0, 500)
        : null
    const appDownloadLabel =
      typeof body.appDownloadLabel === 'string' && body.appDownloadLabel.trim()
        ? body.appDownloadLabel.trim().slice(0, 80)
        : 'Download Aplikasi Android'
    const appDownloadNote =
      typeof body.appDownloadNote === 'string' && body.appDownloadNote.trim()
        ? body.appDownloadNote.trim().slice(0, 200)
        : null
    const appDownloadActive =
      typeof body.appDownloadActive === 'boolean' ? body.appDownloadActive : true

    if (!recipient || !channel || !supportUrl) {
      return NextResponse.json(
        { ok: false, message: 'Penerima, kanal, dan URL dukungan wajib diisi.' },
        { status: 400 },
      )
    }

    try {
      const parsed = new URL(supportUrl)
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('invalid')
      }
    } catch {
      return NextResponse.json(
        { ok: false, message: 'URL dukungan harus diawali http:// atau https://.' },
        { status: 400 },
      )
    }

    if (appDownloadUrl) {
      try {
        const parsedApk = new URL(appDownloadUrl)
        if (parsedApk.protocol !== 'https:' && parsedApk.protocol !== 'http:') {
          throw new Error('invalid')
        }
      } catch {
        return NextResponse.json(
          { ok: false, message: 'URL download aplikasi harus diawali http:// atau https://.' },
          { status: 400 },
        )
      }
    }

    if (rawQrImageUrl) {
      const isDataImage = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(
        rawQrImageUrl,
      )
      const isRelativePath = rawQrImageUrl.startsWith('/') && !rawQrImageUrl.startsWith('//')
      let isValidHttp = false
      if (!isDataImage && !isRelativePath) {
        try {
          const parsedQr = new URL(rawQrImageUrl)
          isValidHttp = parsedQr.protocol === 'https:' || parsedQr.protocol === 'http:'
        } catch {
          isValidHttp = false
        }
      }
      if (!isDataImage && !isRelativePath && !isValidHttp) {
        return NextResponse.json(
          {
            ok: false,
            message: 'Gambar QR harus berupa upload gambar (PNG/JPG/WebP) atau URL http(s)://.',
          },
          { status: 400 },
        )
      }
      if (rawQrImageUrl.length > 900_000) {
        return NextResponse.json(
          {
            ok: false,
            message: 'Ukuran gambar QR terlalu besar (maks. ~650 KB). Silakan pilih gambar lebih kecil.',
          },
          { status: 400 },
        )
      }
    }

    const saved = await prisma.donationConfig.upsert({
      where: { id: 'default' },
      update: {
        recipient,
        channel,
        supportUrl,
        qrImageUrl: rawQrImageUrl,
        message,
        isActive,
        appDownloadUrl,
        appDownloadLabel,
        appDownloadNote,
        appDownloadActive,
      },
      create: {
        id: 'default',
        recipient,
        channel,
        supportUrl,
        qrImageUrl: rawQrImageUrl,
        message,
        isActive,
        appDownloadUrl,
        appDownloadLabel,
        appDownloadNote,
        appDownloadActive,
      },
    })

    return NextResponse.json({ ok: true, data: saved })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan konfigurasi donasi.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
