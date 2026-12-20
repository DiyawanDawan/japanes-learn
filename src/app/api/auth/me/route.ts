import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'

export async function GET() {
  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json({ ok: true, user: null })
  }
  return NextResponse.json({
    ok: true,
    user: {
      id: session.userId,
      name: session.name,
      email: session.email,
    },
  })
}
