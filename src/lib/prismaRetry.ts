/**
 * Retry helper for transient PostgreSQL deadlock (40P01) or serialization/write conflicts (P2034).
 * Combined with deterministic ascending primary-key lock ordering, this prevents batch reorder deadlocks.
 */
export function isDeadlockError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: string; message?: string }
  if (err.code === 'P2034' || err.code === '40P01') return true
  const msg = typeof err.message === 'string' ? err.message : ''
  return msg.includes('40P01') || /deadlock detected/i.test(msg)
}

export async function runWithDeadlockRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 4,
): Promise<T> {
  let attempt = 0
  let lastError: unknown
  while (attempt < maxAttempts) {
    attempt++
    try {
      return await operation()
    } catch (error: unknown) {
      lastError = error
      if (!isDeadlockError(error) || attempt >= maxAttempts) {
        throw error
      }
      const delayMs = 35 * attempt + Math.floor(Math.random() * 45)
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }
  throw lastError
}
