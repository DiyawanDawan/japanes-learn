import { clearCharMastery, loadCharMastery, saveCharMastery } from './charMastery'

const STORAGE_KEY = 'hiragana_dojo_progress_v1'
const PLAYER_KEY_STORAGE = 'hiragana_dojo_player_key_v1'
const GUEST_PLAYER_KEY_STORAGE = 'hiragana_dojo_guest_player_key_v1'
const GUEST_PROGRESS_STORAGE_KEY = 'hiragana_dojo_guest_progress_v1'
const WRITTEN_STORAGE_KEY = 'hiragana_dojo_written_v1'

export const DEFAULT_PROGRESS = {
  unlockedLevel: 1,
  unlockedStage: 1,
  completedStages: [],
  stageStreaks: {},
  completedSections: [],
  weakChars: {},
  charMastery: {},
  bestScores: {
    1: 0,
    2: 0,
    3: 0,
  },
  completedLevels: [],
  totalScore: 0,
  xp: 0,
}

function createDefaultProgress() {
  return { ...DEFAULT_PROGRESS, bestScores: { ...DEFAULT_PROGRESS.bestScores } }
}

export function normalizeProgress(parsed) {
  const progress = parsed && typeof parsed === 'object' ? parsed : {}
  const totalScore = typeof progress.totalScore === 'number' ? progress.totalScore : 0

  return {
    unlockedLevel: typeof progress.unlockedLevel === 'number' ? progress.unlockedLevel : 1,
    unlockedStage: typeof progress.unlockedStage === 'number' ? progress.unlockedStage : 1,
    completedStages: Array.isArray(progress.completedStages) ? progress.completedStages : [],
    stageStreaks:
      progress.stageStreaks && typeof progress.stageStreaks === 'object'
        ? progress.stageStreaks
        : {},
    completedSections: Array.isArray(progress.completedSections) ? progress.completedSections : [],
    weakChars: progress.weakChars && typeof progress.weakChars === 'object' ? progress.weakChars : {},
    charMastery:
      progress.charMastery && typeof progress.charMastery === 'object' && !Array.isArray(progress.charMastery)
        ? progress.charMastery
        : {},
    bestScores: {
      1: progress.bestScores?.[1] ?? 0,
      2: progress.bestScores?.[2] ?? 0,
      3: progress.bestScores?.[3] ?? 0,
    },
    completedLevels: Array.isArray(progress.completedLevels) ? progress.completedLevels : [],
    totalScore,
    xp: typeof progress.xp === 'number' ? progress.xp : totalScore,
  }
}

export function getOrCreateGuestPlayerKey() {
  if (typeof window === 'undefined') return 'dojo-guest'
  try {
    let key = window.localStorage.getItem(GUEST_PLAYER_KEY_STORAGE)
    if (!key) {
      const previousKey = window.localStorage.getItem(PLAYER_KEY_STORAGE)
      key =
        previousKey && !previousKey.startsWith('user-')
          ? previousKey
          : `dojo-${Math.random().toString(36).slice(2, 8)}`
      window.localStorage.setItem(GUEST_PLAYER_KEY_STORAGE, key)
    }
    window.localStorage.setItem(PLAYER_KEY_STORAGE, key)
    return key
  } catch {
    return 'dojo-guest'
  }
}

export function getOrCreatePlayerKey() {
  return getOrCreateGuestPlayerKey()
}

export function setCustomPlayerKey(newKey) {
  const cleaned = String(newKey || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
  if (!cleaned) return getOrCreatePlayerKey()
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLAYER_KEY_STORAGE, cleaned)
      window.localStorage.setItem(GUEST_PLAYER_KEY_STORAGE, cleaned)
    } catch {
      // Ignore storage errors
    }
  }
  return cleaned
}

export function loadProgress() {
  if (typeof window === 'undefined') {
    return createDefaultProgress()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? normalizeProgress(JSON.parse(raw)) : createDefaultProgress()
  } catch {
    return createDefaultProgress()
  }
}

export function getWrittenChars() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(WRITTEN_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function getWrittenCharsCount() {
  return getWrittenChars().length
}

export function saveProgressLocally(progress) {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeProgress(progress)))
    return true
  } catch {
    return false
  }
}

export function saveGuestProgressSnapshot(progress, writtenChars = getWrittenChars()) {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(
      GUEST_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        progress: normalizeProgress(progress),
        writtenChars: Array.isArray(writtenChars) ? writtenChars : [],
      }),
    )
    return true
  } catch {
    return false
  }
}

export function restoreGuestProgressSnapshot() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY)
    if (!raw) return null

    const saved = JSON.parse(raw)
    const snapshot = {
      progress: normalizeProgress(saved.progress),
      writtenChars: Array.isArray(saved.writtenChars) ? saved.writtenChars : [],
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot.progress))
    window.localStorage.setItem(WRITTEN_STORAGE_KEY, JSON.stringify(snapshot.writtenChars))
    return snapshot
  } catch {
    return null
  }
}

export async function syncProgressToCloud(
  progressOverride = null,
  playerKeyOverride = null,
  options: { forceReset?: boolean } = {},
) {
  if (typeof window === 'undefined') return { ok: false }
  const playerKey = playerKeyOverride || getOrCreatePlayerKey()
  const progress = normalizeProgress(progressOverride || loadProgress())
  const writtenChars = getWrittenChars()
  const forceReset = options?.forceReset === true
  const charMastery = forceReset
    ? {}
    : { ...loadCharMastery(playerKey), ...(progress.charMastery || {}) }

  try {
    const res = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerKey,
        ...progress,
        charMastery,
        writtenChars,
        ...(forceReset ? { forceReset: true, mergeMode: false } : {}),
      }),
    })
    return await res.json()
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server.' }
  }
}

export async function fetchProgressFromCloud(playerKeyOverride = null) {
  if (typeof window === 'undefined') return { ok: false }
  const playerKey = playerKeyOverride || getOrCreatePlayerKey()

  try {
    const res = await fetch(`/api/progress?playerKey=${encodeURIComponent(playerKey)}`)
    const json = await res.json()
    if (!json.ok || !json.data) return json

    const remote = json.data
    const mergedProgress = normalizeProgress(remote)

    saveProgressLocally(mergedProgress)
    if (Array.isArray(remote.writtenChars)) {
      window.localStorage.setItem(WRITTEN_STORAGE_KEY, JSON.stringify(remote.writtenChars))
    }
    if (remote.charMastery && typeof remote.charMastery === 'object' && !Array.isArray(remote.charMastery)) {
      saveCharMastery(playerKey, remote.charMastery)
    }

    return { ok: true, data: mergedProgress }
  } catch {
    return { ok: false, message: 'Gagal memuat data online.' }
  }
}

export function markSectionCompleted(sectionId) {
  const current = loadProgress()
  if (current.completedSections.includes(sectionId)) return current
  const updated = {
    ...current,
    completedSections: [...current.completedSections, sectionId],
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }
  return updated
}

export function recordCharMistake(char) {
  const current = loadProgress()
  const nextWeak = {
    ...current.weakChars,
    [char]: (current.weakChars[char] ?? 0) + 1,
  }
  const updated = { ...current, weakChars: nextWeak }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }
  return updated
}

export function reduceCharMistake(char) {
  const current = loadProgress()
  if (!current.weakChars[char]) return current
  const nextWeak = { ...current.weakChars }
  if (nextWeak[char] <= 1) {
    delete nextWeak[char]
  } else {
    nextWeak[char] -= 1
  }
  const updated = { ...current, weakChars: nextWeak }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }
  return updated
}

export function addBonusScore(points) {
  const current = loadProgress()
  const updated = {
    ...current,
    totalScore: current.totalScore + points,
    xp: current.xp + points,
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }
  return updated
}

export function saveStageResult(stageId, totalStages, score, passed) {
  const current = loadProgress()
  const prevStreak = current.stageStreaks?.[stageId] ?? 0
  const nextStreak = passed ? Math.min(2, prevStreak + 1) : 0
  const nextStreaks = {
    ...current.stageStreaks,
    [stageId]: nextStreak,
  }

  const stageMastered = passed && nextStreak >= 2
  const completedStageSet = new Set(current.completedStages)
  if (stageMastered) {
    completedStageSet.add(stageId)
  }

  const nextStage = stageMastered
    ? Math.min(totalStages, Math.max(current.unlockedStage, stageId + 1))
    : current.unlockedStage

  const isFinalStagePassed = stageMastered && stageId >= totalStages
  const completedLevelsSet = new Set(current.completedLevels)
  if (isFinalStagePassed) {
    completedLevelsSet.add(1)
  }

  const updated = {
    ...current,
    unlockedStage: nextStage,
    completedStages: Array.from(completedStageSet),
    stageStreaks: nextStreaks,
    unlockedLevel: isFinalStagePassed
      ? Math.max(current.unlockedLevel, 2)
      : current.unlockedLevel,
    completedLevels: Array.from(completedLevelsSet),
    bestScores: {
      ...current.bestScores,
      1: Math.max(current.bestScores[1] ?? 0, score),
    },
    totalScore: current.totalScore + score,
    xp: current.xp + score,
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage quota errors
  }

  return updated
}

export function saveLevelResult(level, score, passed) {
  const current = loadProgress()
  const updatedBestScores = {
    ...current.bestScores,
    [level]: Math.max(current.bestScores[level] ?? 0, score),
  }

  const completedSet = new Set(current.completedLevels)
  if (passed) {
    completedSet.add(level)
  }

  const nextUnlocked = passed
    ? Math.min(3, Math.max(current.unlockedLevel, level + 1))
    : current.unlockedLevel

  const updated = {
    ...current,
    unlockedLevel: nextUnlocked,
    bestScores: updatedBestScores,
    completedLevels: Array.from(completedSet),
    totalScore: current.totalScore + score,
    xp: current.xp + score,
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage quota errors
  }

  return updated
}

export function resetProgress(playerKeyOverride = null) {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem('hiragana_dojo_written_v1')
    clearCharMastery(playerKeyOverride || getOrCreatePlayerKey())
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_PROGRESS, charMastery: {}, bestScores: { ...DEFAULT_PROGRESS.bestScores } }
}

export function resetSectionProgress(section) {
  if (section === 'writing') {
    try {
      window.localStorage.removeItem('hiragana_dojo_written_v1')
    } catch {
      // Ignore storage errors
    }
    return loadProgress()
  }

  const current = loadProgress()
  let updated = { ...current }

  if (section === 'level1') {
    updated = {
      ...current,
      unlockedStage: 1,
      completedStages: [],
      stageStreaks: {},
      completedLevels: current.completedLevels.filter((lvl) => lvl !== 1),
      bestScores: { ...current.bestScores, 1: 0 },
    }
  } else if (section === 'level2') {
    updated = {
      ...current,
      unlockedLevel: Math.min(current.unlockedLevel, 2),
      completedLevels: current.completedLevels.filter((lvl) => lvl !== 2),
      bestScores: { ...current.bestScores, 2: 0 },
    }
  } else if (section === 'level3') {
    updated = {
      ...current,
      completedLevels: current.completedLevels.filter((lvl) => lvl !== 3),
      bestScores: { ...current.bestScores, 3: 0 },
    }
  } else if (section === 'weak') {
    updated = {
      ...current,
      weakChars: {},
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage errors
  }

  return updated
}
