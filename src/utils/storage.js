const STORAGE_KEY = 'hiragana_dojo_progress_v1'

const DEFAULT_PROGRESS = {
  unlockedLevel: 1,
  unlockedStage: 1,
  completedStages: [],
  stageStreaks: {},
  completedSections: [],
  weakChars: {},
  bestScores: {
    1: 0,
    2: 0,
    3: 0,
  },
  completedLevels: [],
  totalScore: 0,
}

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PROGRESS, bestScores: { ...DEFAULT_PROGRESS.bestScores } }
    const parsed = JSON.parse(raw)
    return {
      unlockedLevel: typeof parsed.unlockedLevel === 'number' ? parsed.unlockedLevel : 1,
      unlockedStage: typeof parsed.unlockedStage === 'number' ? parsed.unlockedStage : 1,
      completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages : [],
      stageStreaks:
        parsed.stageStreaks && typeof parsed.stageStreaks === 'object' ? parsed.stageStreaks : {},
      completedSections: Array.isArray(parsed.completedSections) ? parsed.completedSections : [],
      weakChars:
        parsed.weakChars && typeof parsed.weakChars === 'object' ? parsed.weakChars : {},
      bestScores: {
        1: parsed.bestScores?.[1] ?? 0,
        2: parsed.bestScores?.[2] ?? 0,
        3: parsed.bestScores?.[3] ?? 0,
      },
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      totalScore: typeof parsed.totalScore === 'number' ? parsed.totalScore : 0,
    }
  } catch {
    return { ...DEFAULT_PROGRESS, bestScores: { ...DEFAULT_PROGRESS.bestScores } }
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

export function getWrittenCharsCount() {
  try {
    const raw = window.localStorage.getItem('hiragana_dojo_written_v1')
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.length : 0
  } catch {
    return 0
  }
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
    unlockedLevel: nextUnlocked,
    bestScores: updatedBestScores,
    completedLevels: Array.from(completedSet),
    totalScore: current.totalScore + score,
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage quota errors
  }

  return updated
}

export function resetProgress() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem('hiragana_dojo_written_v1')
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_PROGRESS, bestScores: { ...DEFAULT_PROGRESS.bestScores } }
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
