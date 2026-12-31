'use client'

export interface FuriganaSegment {
  base: string
  ruby?: string
}

const RUBY_TOKEN_RE = /([^\s\[\]]+)\[([^\[\]]+)\]/g

/**
 * Parses Japanese furigana notation into ruby segments.
 * Supports:
 * 1) Inline bracket notation: "朝[あさ]ごはんを食[た]べます" -> [{base:'朝', ruby:'あさ'}, {base:'ごはんを'}, ...]
 * 2) Whole-word pair fallback: kanji="雨", furigana="あめ" -> [{base:'雨', ruby:'あめ'}]
 * 3) Plain text fallback when no furigana is provided.
 */
export function parseFuriganaSegments(
  text: string,
  furigana?: string | null,
): FuriganaSegment[] {
  const cleanText = (text || '').trim()
  const cleanFuri = (furigana || '').trim()

  if (!cleanFuri) {
    return cleanText ? [{ base: cleanText }] : []
  }

  // Case 1: Inline bracket ruby notation inside `furigana` (e.g. 食[た]べる)
  if (cleanFuri.includes('[') && cleanFuri.includes(']')) {
    const out: FuriganaSegment[] = []
    let lastIndex = 0
    RUBY_TOKEN_RE.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = RUBY_TOKEN_RE.exec(cleanFuri)) !== null) {
      if (match.index > lastIndex) {
        out.push({ base: cleanFuri.slice(lastIndex, match.index) })
      }
      const rawPrefixAndBase = match[1]
      const rubyText = match[2].trim()
      // Split leading kana/latin before trailing kanji run so furigana sits tightly above the kanji
      const splitMatch = rawPrefixAndBase.match(/^(.*?)([\u4E00-\u9FFF々]+)$/)
      if (splitMatch && splitMatch[1]) {
        out.push({ base: splitMatch[1] })
        out.push({ base: splitMatch[2], ruby: rubyText })
      } else {
        out.push({ base: rawPrefixAndBase, ruby: rubyText })
      }
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < cleanFuri.length) {
      out.push({ base: cleanFuri.slice(lastIndex) })
    }
    return out.length > 0 ? out : [{ base: cleanText || cleanFuri }]
  }

  // Case 2: Whole-word plain kana furigana paired with a Kanji base text (e.g. text="雨", furigana="あめ")
  if (cleanText && cleanText !== cleanFuri) {
    return [{ base: cleanText, ruby: cleanFuri }]
  }

  return [{ base: cleanText || cleanFuri }]
}

/**
 * Strips [furigana] brackets to yield clean base Kanji/Kana text.
 */
export function stripFuriganaNotation(furigana: string): string {
  return furigana.replace(/\[[^\[\]]+\]/g, '').trim()
}

interface FuriganaTextProps {
  /** Base text (usually Kanji or mixed expression) */
  text: string
  /** Optional furigana notation (e.g. "食[た]べる" or plain "あめ") */
  furigana?: string | null
  /** Toggle showing small kana reading above kanji (default: true) */
  showFurigana?: boolean
  className?: string
  rubyClassName?: string
}

export default function FuriganaText({
  text,
  furigana,
  showFurigana = true,
  className = '',
  rubyClassName = 'text-[0.52em] font-semibold tracking-normal text-[#7d061d]',
}: FuriganaTextProps) {
  const segments = parseFuriganaSegments(text, furigana)
  if (segments.length === 0) return null

  return (
    <span className={`inline-flex flex-wrap items-end leading-relaxed ${className}`}>
      {segments.map((seg, idx) =>
        seg.ruby && showFurigana ? (
          <ruby key={idx} className="ruby-position-over mx-[0.5px]">
            {seg.base}
            <rp>(</rp>
            <rt className={rubyClassName}>{seg.ruby}</rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={idx}>{seg.base}</span>
        ),
      )}
    </span>
  )
}
