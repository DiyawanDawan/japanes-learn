export interface HiraganaCharItem {
  char: string
  romaji: string
  group: string
}

export interface HiraganaWordItem {
  word: string
  chars: string[]
  romaji: string
  meaningId: string
  category: string
}

export interface LevelConfigItem {
  level: number
  jpTitle: string
  title: string
  subtitle: string
  questionCount: number
  timePerQuestion: number
  minScore: number
  requireZeroMistakes: boolean
}

export interface GameStageItem {
  id: number
  type: 'learn' | 'review'
  title: string
  subtitle: string
  groups: string[]
  questionCount: number
}

// All game data is loaded dynamically from the server (/api/game-data -> Supabase PostgreSQL)
export const HIRAGANA_CHARS: HiraganaCharItem[] = []
export const DAKUTEN_CHARS: HiraganaCharItem[] = []
export const HIRAGANA_WORDS: HiraganaWordItem[] = []
export const LEVEL_CONFIG: Record<number, LevelConfigItem> = {}
export const LEVEL1_STAGES: GameStageItem[] = []

const ROMAJI_MAP: Record<string, string> = {
  shi: 'し', chi: 'ち', tsu: 'つ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  nn: 'ん',
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
}

/**
 * Converts romaji text to Hiragana in real time while preserving existing Hiragana.
 */
export function romajiToHiragana(rawInput: string) {
  const input = rawInput.toLowerCase()
  let result = ''
  let i = 0

  while (i < input.length) {
    const ch = input[i]

    if (ch >= '\u3040' && ch <= '\u309f') {
      result += ch
      i += 1
      continue
    }

    if (
      i + 1 < input.length &&
      ch === input[i + 1] &&
      /[bcdfghjklmpqrstvwxyz]/.test(ch) &&
      ch !== 'n'
    ) {
      result += 'っ'
      i += 1
      continue
    }

    const three = input.slice(i, i + 3)
    if (ROMAJI_MAP[three]) {
      result += ROMAJI_MAP[three]
      i += 3
      continue
    }

    const two = input.slice(i, i + 2)
    if (ROMAJI_MAP[two]) {
      result += ROMAJI_MAP[two]
      i += 2
      continue
    }

    if (ROMAJI_MAP[ch]) {
      result += ROMAJI_MAP[ch]
      i += 1
      continue
    }

    if (ch === 'n' && i + 1 < input.length && !/[aiueoyn]/.test(input[i + 1])) {
      result += 'ん'
      i += 1
      continue
    }

    result += ch
    i += 1
  }

  return result
}

export function applyRemoteGameData(remote: {
  hiraganaChars?: HiraganaCharItem[]
  dakutenChars?: HiraganaCharItem[]
  hiraganaWords?: HiraganaWordItem[]
  level1Stages?: GameStageItem[]
  levelConfig?: Record<number, LevelConfigItem>
}) {
  if (Array.isArray(remote.hiraganaChars)) {
    HIRAGANA_CHARS.splice(0, HIRAGANA_CHARS.length, ...remote.hiraganaChars)
  }
  if (Array.isArray(remote.dakutenChars)) {
    DAKUTEN_CHARS.splice(0, DAKUTEN_CHARS.length, ...remote.dakutenChars)
  }
  if (Array.isArray(remote.hiraganaWords)) {
    HIRAGANA_WORDS.splice(0, HIRAGANA_WORDS.length, ...remote.hiraganaWords)
  }
  if (Array.isArray(remote.level1Stages)) {
    LEVEL1_STAGES.splice(0, LEVEL1_STAGES.length, ...remote.level1Stages)
  }
  if (remote.levelConfig && Object.keys(remote.levelConfig).length > 0) {
    Object.assign(LEVEL_CONFIG, remote.levelConfig)
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
