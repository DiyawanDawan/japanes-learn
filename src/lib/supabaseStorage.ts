import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024 // 2 MB

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function getAvatarBucket(): string {
  return (process.env.SUPABASE_AVATAR_BUCKET || 'avatars').trim() || 'avatars'
}

export function isSupabaseStorageConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || '').trim()
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  return url.startsWith('http') && key.length >= 20
}

function getStorageClient(): SupabaseClient {
  const url = (process.env.SUPABASE_URL || '').trim()
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  if (!url || !key) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server.')
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export type AvatarValidationResult = {
  ok: boolean
  ext?: string
  mime?: string
  message?: string
}

export function validateAvatarFile(file: File): AvatarValidationResult {
  const mime = (file.type || '').toLowerCase().trim()
  const ext = ALLOWED_MIME_EXT[mime]
  if (!ext) {
    return {
      ok: false,
      message: 'Format foto tidak didukung. Gunakan gambar JPG, PNG, atau WebP.',
    }
  }
  if (file.size <= 0) {
    return { ok: false, message: 'File foto kosong.' }
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return {
      ok: false,
      message: 'Ukuran foto terlalu besar. Maksimal 2 MB.',
    }
  }
  return { ok: true, ext, mime }
}

function avatarPath(userId: string, ext: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  return `${safeId}.${ext}`
}

export async function removeAllUserAvatarVariants(userId: string): Promise<void> {
  const supabase = getStorageClient()
  const bucket = getAvatarBucket()
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  const candidates = [`${safeId}.jpg`, `${safeId}.png`, `${safeId}.webp`]
  await supabase.storage.from(bucket).remove(candidates)
}

export async function uploadUserAvatar(
  userId: string,
  file: File,
): Promise<{ publicUrl: string; path: string }> {
  const check = validateAvatarFile(file)
  if (!check.ok || !check.ext || !check.mime) {
    throw new Error(check.message || 'File foto tidak valid.')
  }

  const supabase = getStorageClient()
  const bucket = getAvatarBucket()
  const path = avatarPath(userId, check.ext)
  const buffer = Buffer.from(await file.arrayBuffer())

  // Clean up other extensions so only one avatar file exists per user
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  const otherPaths = ['jpg', 'png', 'webp']
    .filter((e) => e !== check.ext)
    .map((e) => `${safeId}.${e}`)
  if (otherPaths.length > 0) {
    await supabase.storage.from(bucket).remove(otherPaths).catch(() => undefined)
  }

  const { error } = await supabase.storage.from(bucket).upload(path, buffer, {
    contentType: check.mime,
    upsert: true,
    cacheControl: '3600',
  })

  if (error) {
    throw new Error(`Gagal mengunggah foto ke penyimpanan: ${error.message}`)
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  const versionedUrl = `${data.publicUrl}?v=${Date.now()}`
  return { publicUrl: versionedUrl, path }
}
