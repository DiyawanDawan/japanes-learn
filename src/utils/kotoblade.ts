import {
  HIRAGANA_CHARS,
  LEVEL1_STAGES,
  LEVEL_CONFIG,
  type GameStageItem,
  type HiraganaCharItem,
} from '../data/hiraganaData'

export const KOTOBLADE_STORAGE_KEY = 'kotoblade_rpg_state_v1'
export const MAX_HEARTS = 5
export const HEART_REGEN_MS = 60 * 60 * 1000 // 1 heart per hour

export interface KotoBladeStage {
  id: number
  title: string
  jpName: string
  subtitle: string
  groups: string[]
  isBoss: boolean
  monsterName: string
  monsterEmoji: string
  monsterMaxHp: number
  timePerQuestion: number
  rewardCoins: number
}

export interface KotoBladeLootItem {
  id: string
  name: string
  emoji: string
  rarity: 'Common' | 'Rare' | 'Epic'
}

export interface KotoBladeState {
  masteryScores: Record<string, number>
  coins: number
  hearts: number
  lastHeartAt: number
  dailyStreak: number
  lastPlayedDate: string | null
  clearedStages: number[]
  unlockedItems: string[]
  equippedItem: string | null
}

export const KOTOBLADE_LOOT_POOL: KotoBladeLootItem[] = [
  { id: 'katana-bambu', name: 'Katana Bambu', emoji: '🎋', rarity: 'Common' },
  { id: 'topi-ronin', name: 'Topi Ronin', emoji: '👒', rarity: 'Common' },
  { id: 'lentera-kuil', name: 'Lentera Kuil', emoji: '🏮', rarity: 'Rare' },
  { id: 'topeng-kitsune', name: 'Topeng Kitsune', emoji: '🦊', rarity: 'Rare' },
  { id: 'pedang-sakura', name: 'Pedang Sakura', emoji: '🌸', rarity: 'Epic' },
  { id: 'mahkota-shogun', name: 'Mahkota Shogun', emoji: '👑', rarity: 'Epic' },
]

const REGULAR_MONSTERS = [
  { name: 'Slime Aksara', emoji: '👾' },
  { name: 'Tanuki Bayangan', emoji: '🦝' },
  { name: 'Kitsune Api', emoji: '🦊' },
  { name: 'Tengu Angin', emoji: '👺' },
  { name: 'Kappa Sungai', emoji: '🐸' },
]

const BOSS_MONSTERS = [
  { name: 'Oni Merah Aksara', emoji: '👹' },
  { name: 'Shogun Kegelapan', emoji: '🥷' },
  { name: 'Raja Yokai', emoji: '🐉' },
]

/**
 * Builds KotoBlade stages dynamically from Supabase LEVEL1_STAGES (/api/game-data).
 */
export function buildKotoBladeStages(
  stages: GameStageItem[] = LEVEL1_STAGES,
): KotoBladeStage[] {
  const defaultTime = LEVEL_CONFIG[1]?.timePerQuestion ?? 5
  return stages.map((stage, idx) => {
    const isBoss = stage.type === 'review'
    const monster = isBoss
      ? BOSS_MONSTERS[idx % BOSS_MONSTERS.length]
      : REGULAR_MONSTERS[idx % REGULAR_MONSTERS.length]
    const monsterMaxHp = Math.max(5, stage.questionCount + (isBoss ? 4 : 1))
    return {
      id: stage.id,
      title: isBoss ? `Boss: ${stage.title}` : stage.title,
      jpName: isBoss ? '試練のボス' : `第${stage.id}関`,
      subtitle: stage.subtitle,
      groups: stage.groups,
      isBoss,
      monsterName: monster.name,
      monsterEmoji: monster.emoji,
      monsterMaxHp,
      timePerQuestion: isBoss ? Math.max(4, defaultTime - 1) : defaultTime,
      rewardCoins: monsterMaxHp * (isBoss ? 6 : 4),
    }
  })
}

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10)
}

export function createDefaultKotoBladeState(): KotoBladeState {
  return {
    masteryScores: {},
    coins: 0,
    hearts: MAX_HEARTS,
    lastHeartAt: Date.now(),
    dailyStreak: 0,
    lastPlayedDate: null,
    clearedStages: [],
    unlockedItems: [],
    equippedItem: null,
  }
}

export function regenerateHearts(state: KotoBladeState, now = Date.now()): KotoBladeState {
  if (state.hearts >= MAX_HEARTS) {
    return { ...state, hearts: MAX_HEARTS, lastHeartAt: now }
  }
  const elapsed = Math.max(0, now - state.lastHeartAt)
  const gained = Math.floor(elapsed / HEART_REGEN_MS)
  if (gained <= 0) return state
  const nextHearts = Math.min(MAX_HEARTS, state.hearts + gained)
  const nextLastHeartAt =
    nextHearts >= MAX_HEARTS ? now : state.lastHeartAt + gained * HEART_REGEN_MS
  return {
    ...state,
    hearts: nextHearts,
    lastHeartAt: nextLastHeartAt,
  }
}

export function loadKotoBladeState(): KotoBladeState {
  if (typeof window === 'undefined') return createDefaultKotoBladeState()
  try {
    const raw = window.localStorage.getItem(KOTOBLADE_STORAGE_KEY)
    if (!raw) return createDefaultKotoBladeState()
    const parsed = JSON.parse(raw) as Partial<KotoBladeState>
    const base: KotoBladeState = {
      masteryScores:
        parsed.masteryScores && typeof parsed.masteryScores === 'object'
          ? parsed.masteryScores
          : {},
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      hearts: typeof parsed.hearts === 'number' ? Math.min(MAX_HEARTS, Math.max(0, parsed.hearts)) : MAX_HEARTS,
      lastHeartAt: typeof parsed.lastHeartAt === 'number' ? parsed.lastHeartAt : Date.now(),
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : null,
      clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages : [],
      unlockedItems: Array.isArray(parsed.unlockedItems) ? parsed.unlockedItems : [],
      equippedItem: typeof parsed.equippedItem === 'string' ? parsed.equippedItem : null,
    }
    return regenerateHearts(base)
  } catch {
    return createDefaultKotoBladeState()
  }
}

export function saveKotoBladeState(state: KotoBladeState): KotoBladeState {
  const normalized = regenerateHearts(state)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KOTOBLADE_STORAGE_KEY, JSON.stringify(normalized))
    } catch {
      // Ignore storage errors
    }
  }
  return normalized
}

export function recordDailyActivity(state: KotoBladeState): KotoBladeState {
  const today = todayDateKey()
  if (state.lastPlayedDate === today) return state
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const nextStreak = state.lastPlayedDate === yesterday ? state.dailyStreak + 1 : 1
  return {
    ...state,
    dailyStreak: nextStreak,
    lastPlayedDate: today,
  }
}

export function updateCharMastery(
  masteryScores: Record<string, number>,
  char: string,
  isCorrect: boolean,
): Record<string, number> {
  const current = masteryScores[char] ?? 40
  const delta = isCorrect ? 15 : -20
  const next = Math.max(0, Math.min(100, current + delta))
  return {
    ...masteryScores,
    [char]: next,
  }
}

export interface KotoBladeQuestion {
  target: HiraganaCharItem
  choices: string[]
  isRevived: boolean
  mastery: number
}

/**
 * Smart SRS ("Revive Monster"): prioritizes characters with the lowest mastery_score.
 */
export function pickNextSrsQuestion(
  stage: KotoBladeStage,
  masteryScores: Record<string, number>,
  lastChar?: string | null,
): KotoBladeQuestion | null {
  const pool = HIRAGANA_CHARS.filter((item) => stage.groups.includes(item.group))
  const candidates = pool.length > 0 ? pool : HIRAGANA_CHARS
  if (candidates.length === 0) return null

  const filtered =
    candidates.length > 1 && lastChar
      ? candidates.filter((c) => c.char !== lastChar)
      : candidates

  // Sort by lowest mastery score, with slight randomness among ties
  const ranked = [...filtered].sort((a, b) => {
    const scoreA = (masteryScores[a.char] ?? 40) + Math.random() * 12
    const scoreB = (masteryScores[b.char] ?? 40) + Math.random() * 12
    return scoreA - scoreB
  })

  const target = ranked[0]
  const mastery = masteryScores[target.char] ?? 40
  const isRevived = mastery < 50 && masteryScores[target.char] !== undefined

  // Build 4 unique romaji choices
  const distractorPool = HIRAGANA_CHARS.filter((c) => c.romaji !== target.romaji)
  const shuffledDistractors = [...distractorPool].sort(() => Math.random() - 0.5)
  const choiceSet = new Set<string>([target.romaji])
  for (const item of shuffledDistractors) {
    if (choiceSet.size >= 4) break
    choiceSet.add(item.romaji)
  }

  const choices = Array.from(choiceSet).sort(() => Math.random() - 0.5)
  return { target, choices, isRevived, mastery }
}

export function rollMysteryChestReward(unlockedItems: string[]): {
  bonusCoins: number
  unlockedItem: KotoBladeLootItem | null
} {
  const bonusCoins = 20 + Math.floor(Math.random() * 41) // 20..60 coins
  const lockedPool = KOTOBLADE_LOOT_POOL.filter((item) => !unlockedItems.includes(item.id))
  if (lockedPool.length === 0) {
    return { bonusCoins: bonusCoins + 25, unlockedItem: null }
  }
  const picked = lockedPool[Math.floor(Math.random() * lockedPool.length)]
  return { bonusCoins, unlockedItem: picked }
}
