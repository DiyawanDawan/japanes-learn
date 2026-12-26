import { type OtpPurpose, type Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { requireSuperAdmin, verifySameOrigin } from '@/lib/auth'
import prisma from '@/lib/prisma'

const ALL_OTP_PURPOSES: OtpPurpose[] = ['ACTIVATION', 'RESET_PASSWORD']

export async function GET(request: Request) {
  const auth = await requireSuperAdmin()
  if (!auth.ok) return auth.response

  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const limit = Math.min(100, Math.max(5, Math.round(Number(searchParams.get('limit')) || 20)))
    const page = Math.max(1, Math.round(Number(searchParams.get('page')) || 1))
    const skip = (page - 1) * limit

    const matchingPurposes = q
      ? ALL_OTP_PURPOSES.filter((p) => p.toLowerCase().includes(q.toLowerCase()))
      : []

    const where: Prisma.EmailOtpWhereInput = q
      ? {
          OR: [
            { email: { contains: q } },
            ...(matchingPurposes.length > 0 ? [{ purpose: { in: matchingPurposes } }] : []),
          ],
        }
      : {}

    // Strictly omit otpHash from admin audit view
    const [total, data] = await Promise.all([
      prisma.emailOtp.count({ where }),
      prisma.emailOtp.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          userId: true,
          email: true,
          purpose: true,
          attempts: true,
          maxAttempts: true,
          usedAt: true,
          expiresAt: true,
          createdAt: true,
          user: { select: { name: true, isVerified: true } },
        },
      }),
    ])
    return NextResponse.json({
      ok: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat audit OTP.'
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
    const result = await prisma.emailOtp.deleteMany({
      where: {
        OR: [
          { usedAt: { not: null } },
          { expiresAt: { lt: new Date() } },
        ],
      },
    })
    return NextResponse.json({ ok: true, deletedCount: result.count })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membersihkan OTP lama.'
    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
