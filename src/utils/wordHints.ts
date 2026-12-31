import {
  DAKUTEN_CHARS,
  HIRAGANA_CHARS,
  HIRAGANA_WORDS,
  KANJI_CHARS,
  KATAKANA_CHARS,
  type HiraganaCharItem,
  type HiraganaWordItem,
} from '@/data/hiraganaData'
import type { TopicMaterialConfig, WordHintEntry } from '@/types/curriculum'

export type HintPromptSide = 'target' | 'native'
export type HintTokenSource = 'explicit' | 'word' | 'material' | 'char' | 'none'

export interface ResolvedHintToken {
  leading: string
  display: string
  trailing: string
  isInteractive: boolean
  /** Popover target word (kana/kanji/target expression). */
  targetText: string | null
  kanji: string | null
  furigana: string | null
  romaji: string | null
  /** Popover Indonesian meaning (or target meaning when promptSide is native). */
  meaning: string | null
  note: string | null
  speakText: string | null
  source: HintTokenSource
}

export interface ResolvePromptTokensInput {
  text: string
  promptSide?: HintPromptSide
  explicitHints?: WordHintEntry[] | null
  words?: HiraganaWordItem[]
  chars?: HiraganaCharItem[]
  materials?: TopicMaterialConfig[]
  /** When true, hides answer meaning on single/graded prompts to avoid spoilers. */
  spoilerGuard?: boolean
  /** Completely disables interactivity (e.g. LevelExam). */
  disabled?: boolean
  /**
   * Allows whole-phrase native hint match ONLY when the material is a single
   * vocabulary word whose Indonesian translation has multiple words
   * (e.g. スマホ = "Ponsel Pintar"). Sentences always split per word.
   */
  allowWholePhraseMatch?: boolean
}

const LEADING_PUNCT_RE = /^[.,!?。？！、「」『』()（）[\]"']+/
const TRAILING_PUNCT_RE = /[.,!?。？！、「」『』()（）[\]"']+$/

function splitEdgePunctuation(raw: string): {
  leading: string
  core: string
  trailing: string
} {
  const leadMatch = raw.match(LEADING_PUNCT_RE)
  const leading = leadMatch ? leadMatch[0] : ''
  const afterLead = raw.slice(leading.length)
  const trailMatch = afterLead.match(TRAILING_PUNCT_RE)
  const trailing = trailMatch ? trailMatch[0] : ''
  const core = trailing ? afterLead.slice(0, -trailing.length) : afterLead
  return { leading, core, trailing }
}

function meaningLookupKeys(raw: string): string[] {
  const norm = raw.trim().toLowerCase()
  if (!norm) return []
  const keys = new Set<string>([norm])
  const strippedParen = norm.replace(/\([^)]*\)/g, '').trim()
  if (strippedParen) keys.add(strippedParen)
  for (const part of strippedParen.split(/[/,;]+/)) {
    const p = part.trim()
    if (p) keys.add(p)
  }
  return Array.from(keys)
}

function buildCharLabel(ch: HiraganaCharItem): string {
  const script = (ch.script || 'hiragana').trim()
  const group = (ch.group || '').trim()
  return group ? `Aksara ${script} (${group})` : `Aksara ${script}`
}

function splitUnspacedTarget(
  text: string,
  keysDesc: string[],
): string[] {
  if (!text) return []
  if (keysDesc.length === 0) return [text]

  const out: string[] = []
  let idx = 0
  let unknownBuf = ''

  while (idx < text.length) {
    let matched: string | null = null
    for (const key of keysDesc) {
      if (key.length > 0 && text.startsWith(key, idx)) {
        matched = key
        break
      }
    }
    if (matched) {
      if (unknownBuf) {
        out.push(unknownBuf)
        unknownBuf = ''
      }
      out.push(matched)
      idx += matched.length
    } else {
      const codePoint = text.codePointAt(idx)
      const step = codePoint !== undefined && codePoint > 0xffff ? 2 : 1
      unknownBuf += text.slice(idx, idx + step)
      idx += step
    }
  }
  if (unknownBuf) out.push(unknownBuf)
  return out
}

function plainToken(leading: string, display: string, trailing: string): ResolvedHintToken {
  return {
    leading,
    display,
    trailing,
    isInteractive: false,
    targetText: null,
    kanji: null,
    furigana: null,
    romaji: null,
    meaning: null,
    note: null,
    speakText: null,
    source: 'none',
  }
}

/**
 * Resolves a prompt string into tappable hint tokens using 100% database-driven data:
 * Priority 1: explicitHints (ReadingSentence/TopicMaterial word_hints)
 * Priority 2: DB words (HIRAGANA_WORDS or injected words)
 * Priority 3: DB materials (optional sibling topic materials)
 * Priority 4: DB characters (single-character fallback)
 */
export function resolvePromptTokens(
  input: ResolvePromptTokensInput,
): ResolvedHintToken[] {
  const rawText = (input.text || '').trim()
  if (!rawText) return []

  const promptSide: HintPromptSide = input.promptSide ?? 'target'
  const words = input.words ?? HIRAGANA_WORDS
  const chars = input.chars ?? [
    ...HIRAGANA_CHARS,
    ...DAKUTEN_CHARS,
    ...KATAKANA_CHARS,
    ...KANJI_CHARS,
  ]
  const materials = input.materials ?? []
  const explicitHints = Array.isArray(input.explicitHints) ? input.explicitHints : []

  if (input.disabled) {
    return rawText
      .split(/\s+/)
      .filter(Boolean)
      .map((chunk) => {
        const { leading, core, trailing } = splitEdgePunctuation(chunk)
        return plainToken(leading, core || chunk, trailing)
      })
  }

  // Native (Indonesian) prompt side -> match words against target meanings from DB
  if (promptSide === 'native') {
    const nativeExplicit = new Map<string, WordHintEntry>()
    for (const h of explicitHints) {
      if (!h.token?.trim() || !h.meaning?.trim()) continue
      for (const k of meaningLookupKeys(h.meaning)) {
        if (!nativeExplicit.has(k)) nativeExplicit.set(k, h)
      }
    }

    const nativeWords = new Map<string, HiraganaWordItem>()
    const targetWordsByForm = new Map<string, HiraganaWordItem>()
    for (const w of words) {
      const wt = w.word?.trim()
      if (!wt) continue
      if (!targetWordsByForm.has(wt.toLowerCase())) targetWordsByForm.set(wt.toLowerCase(), w)
      const kj = w.kanji?.trim()
      if (kj && !targetWordsByForm.has(kj.toLowerCase())) targetWordsByForm.set(kj.toLowerCase(), w)
      if (!w.meaningId?.trim()) continue
      for (const k of meaningLookupKeys(w.meaningId)) {
        if (!nativeWords.has(k)) nativeWords.set(k, w)
      }
    }

    const nativeMaterials = new Map<string, TopicMaterialConfig>()
    for (const m of materials) {
      const expr = m.expression?.trim()
      if (!expr || !m.meaning?.trim()) continue
      for (const k of meaningLookupKeys(m.meaning)) {
        if (!nativeMaterials.has(k)) nativeMaterials.set(k, m)
      }
    }

    // Whole-word explicit hint match for single-word native prompts (e.g. "Buku")
    // OR when the caller confirms the material is a single vocabulary word
    // (e.g. スマホ = "Ponsel Pintar"). Sentences always split per word.
    if (!input.spoilerGuard && (input.allowWholePhraseMatch || !/\s/.test(rawText))) {
      const fullKey = rawText.toLowerCase()
      const fullEx =
        nativeExplicit.get(fullKey) ??
        meaningLookupKeys(rawText)
          .map((k) => nativeExplicit.get(k))
          .find((h): h is WordHintEntry => Boolean(h))
      if (fullEx) {
        const dbMatch = targetWordsByForm.get(fullEx.token.trim().toLowerCase())
        return [
          {
            leading: '',
            display: rawText,
            trailing: '',
            isInteractive: true,
            targetText: fullEx.token.trim(),
            kanji: fullEx.kanji?.trim() || dbMatch?.kanji?.trim() || null,
            furigana: fullEx.furigana?.trim() || dbMatch?.furigana?.trim() || null,
            romaji: fullEx.romaji?.trim() || dbMatch?.romaji?.trim() || null,
            meaning: fullEx.meaning.trim(),
            note: fullEx.note?.trim() || dbMatch?.wordType?.trim() || null,
            speakText: fullEx.token.trim(),
            source: 'explicit',
          },
        ]
      }
    }

    const chunks = rawText.split(/\s+/).filter(Boolean)
    return chunks.map((chunk) => {
      const { leading, core, trailing } = splitEdgePunctuation(chunk)
      if (!core) return plainToken(leading, chunk, trailing)
      if (input.spoilerGuard) return plainToken(leading, core, trailing)

      const key = core.toLowerCase()
      const ex = nativeExplicit.get(key)
      if (ex) {
        return {
          leading,
          display: core,
          trailing,
          isInteractive: true,
          targetText: ex.token.trim(),
          kanji: ex.kanji?.trim() || null,
          furigana: ex.furigana?.trim() || null,
          romaji: ex.romaji?.trim() || null,
          meaning: ex.meaning.trim(),
          note: ex.note?.trim() || null,
          speakText: ex.token.trim(),
          source: 'explicit',
        }
      }

      const w = nativeWords.get(key)
      if (w) {
        return {
          leading,
          display: core,
          trailing,
          isInteractive: true,
          targetText: w.word.trim(),
          kanji: w.kanji?.trim() || null,
          furigana: w.furigana?.trim() || null,
          romaji: w.romaji?.trim() || null,
          meaning: w.meaningId.trim(),
          note: w.wordType?.trim() || w.category?.trim() || null,
          speakText: w.word.trim(),
          source: 'word',
        }
      }

      const mat = nativeMaterials.get(key)
      if (mat) {
        const speak = mat.audioText?.trim() || mat.expression.trim()
        return {
          leading,
          display: core,
          trailing,
          isInteractive: true,
          targetText: mat.expression.trim(),
          kanji: mat.kanjiForm?.trim() || null,
          furigana: mat.furigana?.trim() || null,
          romaji: mat.reading?.trim() || null,
          meaning: mat.meaning.trim(),
          note: mat.exampleNote?.trim() || null,
          speakText: speak,
          source: 'material',
        }
      }

      return plainToken(leading, core, trailing)
    })
  }

  // Target (Japanese / learned language) prompt side
  const explicitMap = new Map<string, WordHintEntry>()
  const matchKeys = new Set<string>()
  for (const h of explicitHints) {
    const tok = h.token?.trim()
    if (!tok || !h.meaning?.trim()) continue
    explicitMap.set(tok.toLowerCase(), h)
    matchKeys.add(tok)
    const kj = h.kanji?.trim()
    if (kj) {
      if (!explicitMap.has(kj.toLowerCase())) explicitMap.set(kj.toLowerCase(), h)
      matchKeys.add(kj)
    }
  }

  const wordMap = new Map<string, HiraganaWordItem>()
  for (const w of words) {
    const wt = w.word?.trim()
    if (!wt) continue
    if (!wordMap.has(wt.toLowerCase())) wordMap.set(wt.toLowerCase(), w)
    matchKeys.add(wt)
    const kj = w.kanji?.trim()
    if (kj) {
      if (!wordMap.has(kj.toLowerCase())) wordMap.set(kj.toLowerCase(), w)
      matchKeys.add(kj)
    }
  }

  const materialMap = new Map<string, TopicMaterialConfig>()
  for (const m of materials) {
    const expr = m.expression?.trim()
    if (!expr || !m.meaning?.trim()) continue
    // Only index single-token expressions to avoid swallowing entire sentences
    if (/\s/.test(expr)) continue
    if (!materialMap.has(expr.toLowerCase())) materialMap.set(expr.toLowerCase(), m)
    matchKeys.add(expr)
    const kj = m.kanjiForm?.trim()
    if (kj && !/\s/.test(kj)) {
      if (!materialMap.has(kj.toLowerCase())) materialMap.set(kj.toLowerCase(), m)
      matchKeys.add(kj)
    }
  }

  const charMap = new Map<string, HiraganaCharItem>()
  for (const c of chars) {
    const ch = c.char?.trim()
    if (!ch) continue
    if (!charMap.has(ch)) charMap.set(ch, c)
  }

  const hasWhitespace = /\s/.test(rawText)
  const parts: Array<{ leading: string; core: string; trailing: string }> = []

  if (hasWhitespace) {
    for (const chunk of rawText.split(/\s+/).filter(Boolean)) {
      const sp = splitEdgePunctuation(chunk)
      parts.push(sp.core ? sp : { leading: '', core: chunk, trailing: '' })
    }
  } else {
    const sp = splitEdgePunctuation(rawText)
    const keysDesc = Array.from(matchKeys).sort((a, b) => b.length - a.length)
    const segs = splitUnspacedTarget(sp.core, keysDesc)
    segs.forEach((seg, idx) => {
      parts.push({
        leading: idx === 0 ? sp.leading : '',
        core: seg,
        trailing: idx === segs.length - 1 ? sp.trailing : '',
      })
    })
  }

  return parts.map(({ leading, core, trailing }) => {
    const key = core.toLowerCase()

    const ex = explicitMap.get(key)
    if (ex) {
      const hideMeaning = Boolean(input.spoilerGuard)
      return {
        leading,
        display: core,
        trailing,
        isInteractive: !hideMeaning || Boolean(ex.romaji?.trim()),
        targetText: ex.token.trim(),
        kanji: ex.kanji?.trim() || null,
        furigana: ex.furigana?.trim() || null,
        romaji: ex.romaji?.trim() || null,
        meaning: hideMeaning ? null : ex.meaning.trim(),
        note: hideMeaning ? null : ex.note?.trim() || null,
        speakText: ex.token.trim(),
        source: 'explicit',
      }
    }

    const w = wordMap.get(key)
    if (w) {
      const hideMeaning = Boolean(input.spoilerGuard)
      return {
        leading,
        display: core,
        trailing,
        isInteractive: !hideMeaning || Boolean(w.romaji?.trim()),
        targetText: w.word.trim(),
        kanji: w.kanji?.trim() || null,
        furigana: w.furigana?.trim() || null,
        romaji: w.romaji?.trim() || null,
        meaning: hideMeaning ? null : w.meaningId.trim(),
        note: hideMeaning ? null : w.wordType?.trim() || w.category?.trim() || null,
        speakText: w.word.trim(),
        source: 'word',
      }
    }

    const mat = materialMap.get(key)
    if (mat) {
      const hideMeaning = Boolean(input.spoilerGuard)
      const speak = mat.audioText?.trim() || mat.expression.trim()
      return {
        leading,
        display: core,
        trailing,
        isInteractive: !hideMeaning || Boolean(mat.reading?.trim()),
        targetText: mat.expression.trim(),
        kanji: mat.kanjiForm?.trim() || null,
        furigana: mat.furigana?.trim() || null,
        romaji: mat.reading?.trim() || null,
        meaning: hideMeaning ? null : mat.meaning.trim(),
        note: hideMeaning ? null : mat.exampleNote?.trim() || null,
        speakText: speak,
        source: 'material',
      }
    }

    if (Array.from(core).length === 1) {
      const ch = charMap.get(core)
      if (ch) {
        const hideMeaning = Boolean(input.spoilerGuard)
        return {
          leading,
          display: core,
          trailing,
          isInteractive: true,
          targetText: ch.char,
          kanji: ch.script === 'kanji' ? ch.char : null,
          furigana: null,
          romaji: ch.romaji.trim() || null,
          meaning: hideMeaning ? null : buildCharLabel(ch),
          note: null,
          speakText: ch.char,
          source: 'char',
        }
      }
    }

    return plainToken(leading, core, trailing)
  })
}
