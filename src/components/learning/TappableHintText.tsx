'use client'

import { Volume2 } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { HiraganaCharItem, HiraganaWordItem } from '@/data/hiraganaData'
import type { TopicMaterialConfig, WordHintEntry } from '@/types/curriculum'
import {
  resolvePromptTokens,
  type HintPromptSide,
  type ResolvedHintToken,
} from '@/utils/wordHints'

interface PopoverCoords {
  left: number
  top: number
  arrowLeft: number
  placeAbove: boolean
  width: number
}

export interface TappableHintTextProps {
  text: string
  promptSide?: HintPromptSide
  explicitHints?: WordHintEntry[] | null
  words?: HiraganaWordItem[]
  chars?: HiraganaCharItem[]
  materials?: TopicMaterialConfig[]
  spoilerGuard?: boolean
  disabled?: boolean
  allowWholePhraseMatch?: boolean
  showReadingAbove?: boolean
  isJapanese?: boolean
  align?: 'left' | 'center'
  size?: 'sm' | 'md' | 'lg'
  /** Optional key that resets open popover when the exercise step changes. */
  resetKey?: string | number
  className?: string
  onSpeakToken?: (text: string) => void
  /** Auto-speak target word when tapped (default: true). */
  speakOnTap?: boolean
}

const POPOVER_MAX_WIDTH = 220
const VIEWPORT_MARGIN = 12
const POPOVER_OFFSET = 4

export default function TappableHintText({
  text,
  promptSide = 'target',
  explicitHints,
  words,
  chars,
  materials,
  spoilerGuard = false,
  disabled = false,
  allowWholePhraseMatch = false,
  showReadingAbove = false,
  isJapanese = false,
  align = 'left',
  size = 'md',
  resetKey,
  className = '',
  onSpeakToken,
  speakOnTap = true,
}: TappableHintTextProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const [coords, setCoords] = useState<PopoverCoords | null>(null)
  const [mounted, setMounted] = useState(false)
  const tokenRefs = useRef<Array<HTMLButtonElement | null>>([])
  const popoverRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const tokens = useMemo<ResolvedHintToken[]>(
    () =>
      resolvePromptTokens({
        text,
        promptSide,
        explicitHints,
        words,
        chars,
        materials,
        spoilerGuard,
        disabled,
        allowWholePhraseMatch,
      }),
    [
      text,
      promptSide,
      explicitHints,
      words,
      chars,
      materials,
      spoilerGuard,
      disabled,
      allowWholePhraseMatch,
    ],
  )

  const activeToken =
    activeIdx !== null && activeIdx >= 0 && activeIdx < tokens.length
      ? tokens[activeIdx]
      : null

  const close = useCallback(() => {
    setActiveIdx(null)
    setCoords(null)
  }, [])

  useEffect(() => {
    close()
  }, [text, resetKey, close])

  const updatePosition = useCallback(() => {
    if (activeIdx === null) return
    const btn = tokenRefs.current[activeIdx]
    if (!btn) return

    const rect = btn.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(POPOVER_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2)
    const measuredHeight = popoverRef.current?.offsetHeight ?? 98

    const anchorCenterX = rect.left + rect.width / 2
    let left = anchorCenterX - width / 2
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - width - VIEWPORT_MARGIN))

    const spaceBelow = vh - rect.bottom - VIEWPORT_MARGIN
    const placeAbove =
      spaceBelow < measuredHeight + POPOVER_OFFSET &&
      rect.top - VIEWPORT_MARGIN > spaceBelow

    const top = placeAbove
      ? Math.max(VIEWPORT_MARGIN, rect.top - measuredHeight - POPOVER_OFFSET)
      : Math.min(vh - measuredHeight - VIEWPORT_MARGIN, rect.bottom + POPOVER_OFFSET)

    const arrowLeft = Math.max(18, Math.min(width - 18, anchorCenterX - left))

    setCoords({ left, top, arrowLeft, placeAbove, width })
  }, [activeIdx])

  useLayoutEffect(() => {
    if (activeIdx === null) return
    updatePosition()
    const raf = requestAnimationFrame(updatePosition)
    return () => cancelAnimationFrame(raf)
  }, [activeIdx, updatePosition])

  useEffect(() => {
    if (activeIdx === null) return

    const handlePointerDown = (ev: MouseEvent | TouchEvent) => {
      const target = ev.target as Node | null
      if (!target) return
      const activeBtn = tokenRefs.current[activeIdx]
      if (activeBtn && activeBtn.contains(target)) return
      if (popoverRef.current && popoverRef.current.contains(target)) return
      close()
    }

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') close()
    }

    const handleViewportChange = () => {
      close()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleViewportChange, true)
    window.addEventListener('resize', handleViewportChange)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleViewportChange, true)
      window.removeEventListener('resize', handleViewportChange)
    }
  }, [activeIdx, close])

  const handleToggleToken = (idx: number, tok: ResolvedHintToken) => {
    if (!tok.isInteractive) return
    if (activeIdx === idx) {
      close()
      return
    }
    setActiveIdx(idx)
    if (speakOnTap && onSpeakToken && tok.speakText) {
      onSpeakToken(tok.speakText)
    }
  }

  const textSizeCls =
    size === 'lg'
      ? 'text-2xl sm:text-3xl font-extrabold leading-snug'
      : size === 'sm'
        ? 'text-sm sm:text-base font-bold leading-snug'
        : 'text-base sm:text-lg font-extrabold leading-snug'

  const alignCls = align === 'center' ? 'justify-center text-center' : 'justify-start text-left'
  const fontCls = promptSide === 'target' && isJapanese ? 'font-jp-sans' : ''

  return (
    <>
      <div
        className={`flex flex-wrap items-end gap-x-1.5 gap-y-2 ${alignCls} ${className}`}
      >
        {tokens.map((tok, idx) => {
          const isActive = activeIdx === idx
          const topReading =
            showReadingAbove && promptSide === 'target' && tok.romaji?.trim()
              ? tok.romaji.trim()
              : null

          return (
            <span key={`${idx}-${tok.display}`} className="inline-flex items-end">
              {tok.leading && (
                <span className={`${textSizeCls} ${fontCls} text-[#2b171b]`}>
                  {tok.leading}
                </span>
              )}

              <span className="inline-flex flex-col items-center">
                {topReading && (
                  <span className="mb-0.5 text-[10px] font-semibold leading-none tracking-wide text-[#6f4e56] select-none">
                    {topReading}
                  </span>
                )}

                {tok.isInteractive ? (
                  <button
                    ref={(el) => {
                      tokenRefs.current[idx] = el
                    }}
                    type="button"
                    aria-expanded={isActive}
                    onClick={() => handleToggleToken(idx, tok)}
                    className={`${textSizeCls} ${fontCls} px-0.5 pb-0.5 border-b-2 border-dashed transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d061d]/40 rounded-t-md ${
                      isActive
                        ? 'border-[#7d061d] bg-[#7d061d]/10 text-[#7d061d]'
                        : 'border-[#9a737c]/75 text-[#2b171b] hover:border-[#7d061d] hover:text-[#7d061d]'
                    }`}
                  >
                    {tok.display}
                  </button>
                ) : (
                  <span className={`${textSizeCls} ${fontCls} text-[#2b171b]`}>
                    {tok.display}
                  </span>
                )}
              </span>

              {tok.trailing && (
                <span className={`${textSizeCls} ${fontCls} text-[#2b171b]`}>
                  {tok.trailing}
                </span>
              )}
            </span>
          )
        })}
      </div>

      {mounted &&
        activeToken &&
        coords &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={`Arti kata ${activeToken.display}`}
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              width: coords.width,
              zIndex: 80,
            }}
            className="rounded-2xl border border-[#e7cdd2] bg-[#fffafb] text-center shadow-[0_12px_32px_-8px_rgba(43,23,27,0.28)] animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Arrow pointer */}
            <div
              style={{ left: coords.arrowLeft }}
              className={`absolute h-3 w-3 -translate-x-1/2 rotate-45 bg-[#fffafb] border-[#e7cdd2] ${
                coords.placeAbove
                  ? '-bottom-1.5 border-r border-b'
                  : '-top-1.5 border-l border-t'
              }`}
            />

            <div className="relative z-10 px-3.5 py-2.5">
              {/* Header: Romaji + Target Writing + Mini Audio */}
              <div className="flex items-center justify-center gap-2">
                <div className="min-w-0">
                  {activeToken.romaji && (
                    <p className="text-[11px] font-semibold leading-tight text-[#6f4e56]">
                      {activeToken.romaji}
                    </p>
                  )}
                  <p
                    className={`text-lg font-extrabold leading-snug text-[#2b171b] ${
                      isJapanese ? 'font-jp-sans' : ''
                    }`}
                  >
                    {activeToken.targetText || activeToken.display}
                  </p>
                  {isJapanese &&
                    activeToken.kanji &&
                    activeToken.kanji !== (activeToken.targetText || activeToken.display) && (
                      <p className="text-xs font-bold leading-tight text-[#7d061d] font-jp-serif">
                        {activeToken.kanji}
                      </p>
                    )}
                </div>

                {onSpeakToken && activeToken.speakText && (
                  <button
                    type="button"
                    aria-label="Putar pengucapan kata"
                    onClick={() => onSpeakToken(activeToken.speakText!)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f9eaed] text-[#7d061d] hover:bg-[#f0dce0] transition cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Divider & Meaning */}
              {activeToken.meaning && (
                <>
                  <div className="my-2 h-px bg-[#f0dce0]" />
                  <p className="text-sm font-extrabold leading-snug text-[#005e5a]">
                    {activeToken.meaning}
                  </p>
                  {activeToken.note && (
                    <p className="mt-0.5 text-[10px] font-semibold text-[#6f4e56]">
                      {activeToken.note}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
