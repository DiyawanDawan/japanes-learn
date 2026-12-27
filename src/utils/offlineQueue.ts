const OFFLINE_QUEUE_KEY = 'awannippon_offline_queue_v1'
const GAME_DATA_CACHE_PREFIX = 'awannippon_game_data_cache_v1_'
const LANGUAGES_CACHE_KEY = 'awannippon_languages_cache_v1'
const MAX_QUEUE_ITEMS = 100

export type OfflineQueueItemKind = 'progress' | 'topicComplete' | 'studyLog'

export interface OfflineQueueItem {
  id: string
  kind: OfflineQueueItemKind
  endpoint: string
  payload: Record<string, unknown>
  createdAt: number
}

export function loadOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveOfflineQueue(items: OfflineQueueItem[]) {
  if (typeof window === 'undefined') return
  try {
    const capped = items.slice(-MAX_QUEUE_ITEMS)
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(capped))
  } catch {
    // Ignore localStorage quota errors
  }
}

export function getOfflineQueueCount(): number {
  return loadOfflineQueue().length
}

export function enqueueOfflineMutation(
  kind: OfflineQueueItemKind,
  endpoint: string,
  payload: Record<string, unknown>,
): number {
  const queue = loadOfflineQueue()
  // Deduplicate progress snapshots per playerKey + lang to keep queue compact
  const filtered =
    kind === 'progress'
      ? queue.filter(
          (item) =>
            !(
              item.kind === 'progress' &&
              item.payload.playerKey === payload.playerKey &&
              item.payload.lang === payload.lang
            ),
        )
      : queue

  filtered.push({
    id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    endpoint,
    payload,
    createdAt: Date.now(),
  })
  saveOfflineQueue(filtered)
  return Math.min(filtered.length, MAX_QUEUE_ITEMS)
}

export async function flushOfflineQueue(): Promise<{
  flushed: number
  remaining: number
}> {
  if (typeof window === 'undefined') return { flushed: 0, remaining: 0 }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { flushed: 0, remaining: getOfflineQueueCount() }
  }

  const queue = loadOfflineQueue()
  if (queue.length === 0) return { flushed: 0, remaining: 0 }

  const remaining: OfflineQueueItem[] = []
  let flushed = 0

  for (const item of queue) {
    try {
      const res = await fetch(item.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      })
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        // Success or non-retryable client error (e.g. duplicate / validation)
        flushed += 1
      } else {
        remaining.push(item)
      }
    } catch {
      remaining.push(item)
    }
  }

  saveOfflineQueue(remaining)
  return { flushed, remaining: remaining.length }
}

export function saveGameDataCache(langCode: string, data: unknown) {
  if (typeof window === 'undefined') return
  try {
    const key = `${GAME_DATA_CACHE_PREFIX}${langCode.trim().toLowerCase() || 'ja'}`
    window.localStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), data }),
    )
  } catch {
    // Ignore storage quota errors (e.g. ~5MB browser limit)
  }
}

export function loadGameDataCache<T = Record<string, unknown>>(langCode: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const key = `${GAME_DATA_CACHE_PREFIX}${langCode.trim().toLowerCase() || 'ja'}`
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { data?: T }
    return parsed?.data ?? null
  } catch {
    return null
  }
}

export function saveLanguagesCache(languages: unknown[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      LANGUAGES_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data: languages }),
    )
  } catch {
    // Ignore quota errors
  }
}

export function loadLanguagesCache<T = unknown>(): T[] | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LANGUAGES_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { data?: T[] }
    return Array.isArray(parsed?.data) ? parsed.data : null
  } catch {
    return null
  }
}
