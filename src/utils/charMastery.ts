export type CharMasteryMap = Record<string, number>

export function getCharMasteryStorageKey(playerKey: string): string {
  return `hiragana_dojo_char_mastery_v1:${encodeURIComponent(playerKey || 'guest')}`
}

export function loadCharMastery(playerKey: string): CharMasteryMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(getCharMasteryStorageKey(playerKey))
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const result: CharMasteryMap = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        result[k] = Math.max(0, Math.min(100, Math.round(v)))
      }
    }
    return result
  } catch {
    return {}
  }
}

export function incrementCharMastery(
  playerKey: string,
  chars: string[],
  delta: number,
): CharMasteryMap {
  const current = loadCharMastery(playerKey)
  for (const ch of chars) {
    if (!ch) continue
    current[ch] = Math.max(0, Math.min(100, (current[ch] ?? 0) + delta))
  }
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      getCharMasteryStorageKey(playerKey),
      JSON.stringify(current),
    )
  }
  return current
}
