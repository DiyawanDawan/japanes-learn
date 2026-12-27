import {
  DAKUTEN_CHARS,
  HIRAGANA_CHARS,
  HIRAGANA_WORDS,
  KANJI_CHARS,
  KATAKANA_CHARS,
} from '@/data/hiraganaData'

/**
 * Minimal offline fallback phonetic rules & Hiragana table.
 * Database entries (`HIRAGANA_CHARS`, `DAKUTEN_CHARS`, `KATAKANA_CHARS`, `KANJI_CHARS`,
 * `HIRAGANA_WORDS`) always take priority once loaded from `/api/game-data`.
 */
export const FALLBACK_HIRAGANA_PHONETICS: Record<string, string> = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  sa: 'さ', si: 'し', shi: 'し', su: 'す', se: 'せ', so: 'そ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', she: 'しぇ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  ta: 'た', ti: 'ち', chi: 'ち', tu: 'つ', tsu: 'つ', te: 'て', to: 'と',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', che: 'ちぇ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  nn: 'ん', "n'": 'ん', xn: 'ん',
  ha: 'は', hi: 'ひ', hu: 'ふ', fu: 'ふ', he: 'へ', ho: 'ほ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  wa: 'わ', wi: 'ゐ', we: 'ゑ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  za: 'ざ', zi: 'じ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  xa: 'ぁ', la: 'ぁ', xi: 'ぃ', li: 'ぃ', xu: 'ぅ', lu: 'ぅ', xe: 'ぇ', le: 'ぇ', xo: 'ぉ', lo: 'ぉ',
  xya: 'ゃ', lya: 'ゃ', xyu: 'ゅ', lyu: 'ゅ', xyo: 'ょ', lyo: 'ょ',
  xtu: 'っ', ltu: 'っ', xtsu: 'っ', ltsu: 'っ',
  '-': 'ー',
}

const PREFIX_OPTIONS: Record<string, string[]> = {
  '': ['a', 'i', 'u', 'e', 'o', 'n'],
  k: ['ka', 'ki', 'ku', 'ke', 'ko'],
  ky: ['kya', 'kyu', 'kyo'],
  s: ['sa', 'shi', 'su', 'se', 'so'],
  sh: ['shi', 'sho', 'shu', 'sha', 'she'],
  t: ['ta', 'chi', 'tsu', 'te', 'to'],
  ts: ['tsu', 'ta', 'te', 'to'],
  c: ['chi', 'cha', 'chu', 'cho', 'che'],
  ch: ['chi', 'cha', 'chu', 'cho', 'che'],
  n: ['n', 'na', 'ni', 'nu', 'ne', 'no'],
  ny: ['nya', 'nyu', 'nyo'],
  h: ['ha', 'hi', 'fu', 'he', 'ho'],
  hy: ['hya', 'hyu', 'hyo'],
  f: ['fu', 'fa', 'fi', 'fe', 'fo'],
  m: ['ma', 'mi', 'mu', 'me', 'mo'],
  my: ['mya', 'myu', 'myo'],
  y: ['ya', 'yu', 'yo'],
  r: ['ra', 'ri', 'ru', 're', 'ro'],
  ry: ['rya', 'ryu', 'ryo'],
  w: ['wa', 'wo'],
  g: ['ga', 'gi', 'gu', 'ge', 'go'],
  z: ['za', 'ji', 'zu', 'ze', 'zo'],
  j: ['ji', 'ja', 'ju', 'jo', 'je'],
  d: ['da', 'de', 'do', 'di', 'du'],
  b: ['ba', 'bi', 'bu', 'be', 'bo'],
  p: ['pa', 'pi', 'pu', 'pe', 'po'],
}

function isAsciiLetter(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return (c >= 97 && c <= 122) || (c >= 65 && c <= 90)
}

function isHiraganaOnly(val: string): boolean {
  if (!val) return false
  return Array.from(val).every((c) => {
    const code = c.charCodeAt(0)
    return (code >= 0x3040 && code <= 0x309f) || code === 0x30fc
  })
}

function detectScriptTag(text: string): string {
  if (/[\u4E00-\u9FFF]/.test(text)) return '漢字'
  if (/[\u30A0-\u30FF]/.test(text)) return 'カタ'
  return ''
}

function buildHiraganaLookup(): {
  map: Record<string, string>
  reverse: Record<string, string>
} {
  const map: Record<string, string> = { ...FALLBACK_HIRAGANA_PHONETICS }
  const reverse: Record<string, string> = {}

  for (const [k, v] of Object.entries(FALLBACK_HIRAGANA_PHONETICS)) {
    if (
      k === 'si' ||
      k === 'ti' ||
      k === 'tu' ||
      k === 'hu' ||
      k === 'zi' ||
      k === 'nn' ||
      k === "n'" ||
      k === 'xn' ||
      k.startsWith('x') ||
      k.startsWith('l')
    ) {
      continue
    }
    if (!reverse[v]) reverse[v] = k
  }

  for (const c of [...HIRAGANA_CHARS, ...DAKUTEN_CHARS]) {
    const key = c.romaji.trim().toLowerCase()
    if (!key || !isHiraganaOnly(c.char)) continue
    if (key === 'n') {
      map.nn = c.char
    } else {
      map[key] = c.char
    }
    reverse[c.char] = key
  }

  return { map, reverse }
}

function kanaToRomajiLabel(kana: string, reverse: Record<string, string>): string {
  const chars = Array.from(kana)
  let out = ''
  for (let i = 0; i < chars.length; i += 1) {
    if (i + 1 < chars.length) {
      const two = chars[i] + chars[i + 1]
      if (reverse[two]) {
        out += reverse[two]
        i += 1
        continue
      }
    }
    const ch = chars[i]
    if (ch === 'っ') continue
    out += reverse[ch] ?? ch
  }
  return out
}

export function convertRomajiLive(input: string, finalize = false): string {
  if (!input) return input
  const { map } = buildHiraganaLookup()
  let out = ''
  let i = 0
  while (i < input.length) {
    const ch = input[i]
    const lower = ch.toLowerCase()
    if (ch.charCodeAt(0) > 127) {
      out += ch
      i += 1
      continue
    }
    if (
      i + 1 < input.length &&
      lower === input[i + 1].toLowerCase() &&
      isAsciiLetter(lower) &&
      !'aiueon'.includes(lower)
    ) {
      out += 'っ'
      i += 1
      continue
    }
    if (lower === 'n') {
      if (i + 1 < input.length) {
        const next = input[i + 1].toLowerCase()
        if (next === 'n' || next === "'") {
          out += 'ん'
          i += 2
          continue
        }
        if (isAsciiLetter(next) && !'aiueoy'.includes(next)) {
          out += 'ん'
          i += 1
          continue
        }
        if (!finalize && next === ' ') {
          out += 'ん'
          i += 2
          continue
        }
      } else if (finalize) {
        out += 'ん'
        i += 1
        continue
      }
    }
    let matched: string | null = null
    let matchedLen = 0
    for (let len = 4; len >= 1; len -= 1) {
      if (i + len <= input.length) {
        const sub = input.slice(i, i + len).toLowerCase()
        if (map[sub]) {
          matched = map[sub]
          matchedLen = len
          break
        }
      }
    }
    if (matched) {
      out += matched
      i += matchedLen
    } else {
      out += ch
      i += 1
    }
  }
  return out
}

export interface WebImeSuggestion {
  kana: string
  romaji: string
  replacement: string
  scriptTag?: string
}

export function getWebImeSuggestions(currentText: string): WebImeSuggestion[] {
  const { map, reverse } = buildHiraganaLookup()
  const m = currentText.match(/([a-zA-Z]+)$/)
  const tail = m ? m[1].toLowerCase() : ''
  const prefix = tail ? currentText.slice(0, currentText.length - tail.length) : currentText
  const prefixRomaji = kanaToRomajiLabel(prefix, reverse)
  const fullQuery = `${prefixRomaji}${tail}`.toLowerCase()

  const out: WebImeSuggestion[] = []
  const seen = new Set<string>()
  const push = (kana: string, romaji: string, scriptTag = '') => {
    if (!kana || seen.has(kana)) return
    seen.add(kana)
    out.push({ kana, romaji, replacement: kana, scriptTag })
  }

  // 1. Live syllable completions
  const opts = PREFIX_OPTIONS[tail]
  if (opts) {
    for (const r of opts) {
      const k = map[r] ?? convertRomajiLive(r, true)
      push(`${prefix}${k}`, `${prefixRomaji}${r}`)
    }
  }

  // 2. Database Words / Kanji / Katakana matches
  if (fullQuery) {
    for (const w of HIRAGANA_WORDS) {
      if (out.length >= 10) break
      const wRomaji = (w.romaji || '').trim().toLowerCase()
      if (
        (wRomaji && wRomaji.startsWith(fullQuery)) ||
        (currentText && w.word.startsWith(currentText))
      ) {
        push(w.word, wRomaji || fullQuery, detectScriptTag(w.word))
      }
    }
    for (const k of KANJI_CHARS) {
      if (out.length >= 12) break
      const kRomaji = (k.romaji || '').trim().toLowerCase()
      if (kRomaji && (kRomaji.startsWith(fullQuery) || (tail && kRomaji.startsWith(tail)))) {
        const isFull = kRomaji.startsWith(fullQuery)
        push(
          isFull ? k.char : `${prefix}${k.char}`,
          isFull ? kRomaji : `${prefixRomaji}${kRomaji}`,
          '漢字',
        )
      }
    }
    for (const kt of KATAKANA_CHARS) {
      if (out.length >= 14) break
      const ktRomaji = (kt.romaji || '').trim().toLowerCase()
      if (ktRomaji && tail && ktRomaji.startsWith(tail)) {
        push(`${prefix}${kt.char}`, `${prefixRomaji}${ktRomaji}`, 'カタ')
      } else if (ktRomaji && ktRomaji === fullQuery) {
        push(kt.char, ktRomaji, 'カタ')
      }
    }
  }

  return out
}
