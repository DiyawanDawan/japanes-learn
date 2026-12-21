import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { cookies, headers } from 'next/headers'

export const SESSION_COOKIE_NAME = 'dojo_session'
export const OTP_EXPIRY_MINUTES = 10
export const OTP_RESEND_COOLDOWN_SECONDS = 60
export const OTP_MAX_ATTEMPTS = 5

function getSecret() {
  return process.env.AUTH_SECRET || 'hiragana-dojo-dev-secret-change-in-prod'
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 12)
}

export function verifyPassword(password: string, storedHash: string): boolean {
  // Support bcrypt hashes ($2a$, $2b$, $2y$)
  if (storedHash.startsWith('$2')) {
    return bcrypt.compareSync(password, storedHash)
  }

  // Backward-compatible fallback for legacy scrypt hashes (salt:hex)
  const [salt, keyHex] = storedHash.split(':')
  if (!salt || !keyHex) return false
  const keyBuffer = Buffer.from(keyHex, 'hex')
  const derivedBuffer = crypto.scryptSync(password, salt, 64)
  if (keyBuffer.length !== derivedBuffer.length) return false
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer)
}

export function generateOtpCode(): string {
  // Cryptographically secure 6-digit numeric OTP
  return String(crypto.randomInt(100000, 1000000))
}

export function hashOtp(otp: string): string {
  return crypto.createHmac('sha256', getSecret()).update(otp).digest('hex')
}

export function verifyOtpHash(otp: string, storedHash: string): boolean {
  const candidate = hashOtp(otp)
  const a = Buffer.from(candidate, 'hex')
  const b = Buffer.from(storedHash, 'hex')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (!origin || !host) return true
  try {
    const originHost = new URL(origin).host
    return originHost === host
  } catch {
    return false
  }
}

export interface SessionPayload {
  userId: string
  name: string
  email: string
  exp: number
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  }
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url')
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null

  const expectedSig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload
    if (!parsed.userId || parsed.exp < Date.now()) return null
    return parsed
  } catch {
    return null
  }
}

export async function getSessionUser(): Promise<SessionPayload | null> {
  const headerStore = await headers()
  const authHeader = headerStore.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim()
    const payload = verifySessionToken(bearerToken)
    if (payload) return payload
  }

  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  return verifySessionToken(token)
}
