'use client'

import { Check, Volume2 } from 'lucide-react'
import type { TopicMaterialConfig } from '@/types/curriculum'

export function tokenizeExpressionForWordBank(raw: string): string[] {
  const cleaned = raw.trim()
  if (!cleaned) return []

  // Space-separated sentence/phrase (English, Indonesian, romaji, or spaced Japanese)
  if (cleaned.includes(' ')) {
    const words = cleaned
      .split(/\s+/)
      .map((w) => w.replace(/^[,.;:!?。、？！]+|[,.;:!?。、？！]+$/g, '').trim())
      .filter(Boolean)
    if (words.length >= 2) return words
  }

  // Character-level fallback for Japanese/Korean/short words
  const chars = Array.from(cleaned).filter((ch) => ch.trim() !== '' && !/[、。！？.,!?]/.test(ch))
  return chars.length > 0 ? chars : [cleaned]
}

interface WordBankBoardProps {
  bankTokens: string[]
  pickedIndexes: number[]
  checked: boolean
  isCorrect: boolean
  onToggleBankToken: (idx: number) => void
  onRemovePickedPosition: (pos: number) => void
  promptLabel?: string
}

export function WordBankBoard({
  bankTokens,
  pickedIndexes,
  checked,
  isCorrect,
  onToggleBankToken,
  onRemovePickedPosition,
  promptLabel = 'Susun jawaban dengan mengetuk potongan di bawah:',
}: WordBankBoardProps) {
  const pickedSet = new Set(pickedIndexes)

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-[#6f4e56]">{promptLabel}</p>

      {/* Answer tray */}
      <div
        className={`min-h-[68px] rounded-2xl border-2 border-dashed p-3 flex flex-wrap items-center gap-2 transition ${
          checked
            ? isCorrect
              ? 'border-[#005e5a] bg-[#005e5a]/8'
              : 'border-[#c83e37] bg-[#c83e37]/8'
            : 'border-[#e5c9cf] bg-[#fdf4f5]'
        }`}
      >
        {pickedIndexes.length === 0 ? (
          <span className="text-xs text-[#9e7a82]">Ketuk potongan kata untuk mulai menyusun…</span>
        ) : (
          pickedIndexes.map((bankIdx, pos) => (
            <button
              key={`${bankIdx}-${pos}`}
              type="button"
              disabled={checked}
              onClick={() => onRemovePickedPosition(pos)}
              className={`rounded-xl px-3.5 py-2 text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-default ${
                checked
                  ? isCorrect
                    ? 'bg-[#005e5a] text-white'
                    : 'bg-[#c83e37] text-white'
                  : 'bg-[#7d061d] text-white hover:bg-[#610516]'
              }`}
            >
              {bankTokens[bankIdx]}
            </button>
          ))
        )}
      </div>

      {/* Token bank */}
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        {bankTokens.map((token, idx) => {
          const used = pickedSet.has(idx)
          return (
            <button
              key={`${token}-${idx}`}
              type="button"
              disabled={checked || used}
              onClick={() => onToggleBankToken(idx)}
              className={`rounded-xl px-3.5 py-2 text-sm font-bold transition ${
                used
                  ? 'bg-[#ebd9dd] text-transparent ring-1 ring-[#e2cdd1] cursor-default select-none'
                  : 'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#dcc2c7] shadow-[0_3px_0_rgba(125,6,29,0.12)] hover:bg-[#f9eaed] active:translate-y-0.5 cursor-pointer disabled:cursor-default'
              }`}
            >
              {token}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface FillBlankBoardProps {
  prefix: string
  suffix: string
  options: string[]
  selectedOption: string | null
  correctAnswer: string
  checked: boolean
  onSelect: (opt: string) => void
}

export function FillBlankBoard({
  prefix,
  suffix,
  options,
  selectedOption,
  correctAnswer,
  checked,
  onSelect,
}: FillBlankBoardProps) {
  return (
    <div className="space-y-5">
      {/* Sentence with blank slot */}
      <div className="rounded-2xl bg-[#f9eaed] p-4 sm:p-5 text-center text-base sm:text-xl font-bold text-[#2b171b] leading-relaxed font-jp-sans">
        {prefix && <span>{prefix} </span>}
        <span
          className={`inline-flex min-w-[78px] items-center justify-center rounded-xl border-b-2 px-3 py-0.5 mx-1 font-extrabold transition ${
            checked
              ? selectedOption === correctAnswer
                ? 'border-[#005e5a] bg-[#005e5a]/15 text-[#005e5a]'
                : 'border-[#c83e37] bg-[#c83e37]/15 text-[#c83e37]'
              : selectedOption
                ? 'border-[#7d061d] bg-[#fffafb] text-[#7d061d]'
                : 'border-[#9e7a82] bg-[#fffafb]/70 text-[#9e7a82]'
          }`}
        >
          {selectedOption || '_____'}
        </span>
        {suffix && <span> {suffix}</span>}
      </div>

      {/* Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {options.map((opt) => {
          const isPicked = selectedOption === opt
          const isRight = opt === correctAnswer
          let style =
            'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed]'
          if (checked) {
            if (isRight) {
              style = 'bg-[#005e5a] text-white ring-2 ring-[#005e5a]'
            } else if (isPicked) {
              style = 'bg-[#c83e37] text-white ring-2 ring-[#c83e37]'
            } else {
              style = 'bg-[#f4e6e9] text-[#8a6a72] opacity-70'
            }
          } else if (isPicked) {
            style = 'bg-[#7d061d] text-white ring-2 ring-[#7d061d]'
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={checked}
              onClick={() => onSelect(opt)}
              className={`rounded-2xl px-4 py-3 text-sm font-bold text-center transition cursor-pointer disabled:cursor-default ${style}`}
            >
              {opt}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface MatchPairsBoardProps {
  leftItems: TopicMaterialConfig[]
  rightItems: TopicMaterialConfig[]
  selectedLeftId: string | null
  selectedRightId: string | null
  matchedIds: Set<string>
  wrongLeftId: string | null
  wrongRightId: string | null
  onTapLeft: (item: TopicMaterialConfig) => void
  onTapRight: (item: TopicMaterialConfig) => void
  onSpeak?: (text: string) => void
}

export function MatchPairsBoard({
  leftItems,
  rightItems,
  selectedLeftId,
  selectedRightId,
  matchedIds,
  wrongLeftId,
  wrongRightId,
  onTapLeft,
  onTapRight,
  onSpeak,
}: MatchPairsBoardProps) {
  return (
    <div className="space-y-3">
      <p className="text-center text-xs font-semibold text-[#6f4e56]">
        Ketuk pasangan yang cocok ({matchedIds.size}/{leftItems.length})
      </p>

      <div className="grid grid-cols-2 gap-3">
        {/* Left Column: Meaning */}
        <div className="space-y-2.5">
          {leftItems.map((item) => {
            const matched = matchedIds.has(item.id)
            const selected = selectedLeftId === item.id
            const wrong = wrongLeftId === item.id

            const cls = matched
              ? 'bg-[#005e5a]/12 text-[#005e5a] ring-1 ring-[#005e5a]/30 opacity-65'
              : wrong
                ? 'bg-[#c83e37] text-white ring-2 ring-[#c83e37]'
                : selected
                  ? 'bg-[#7d061d] text-white ring-2 ring-[#7d061d] shadow-sm'
                  : 'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed] shadow-[0_3px_0_rgba(125,6,29,0.1)]'

            return (
              <button
                key={`L-${item.id}`}
                type="button"
                disabled={matched}
                onClick={() => onTapLeft(item)}
                className={`w-full min-h-[54px] rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 text-center cursor-pointer disabled:cursor-default ${cls}`}
              >
                {matched && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span className="break-words">{item.meaning}</span>
              </button>
            )
          })}
        </div>

        {/* Right Column: Expression */}
        <div className="space-y-2.5">
          {rightItems.map((item) => {
            const matched = matchedIds.has(item.id)
            const selected = selectedRightId === item.id
            const wrong = wrongRightId === item.id

            const cls = matched
              ? 'bg-[#005e5a]/12 text-[#005e5a] ring-1 ring-[#005e5a]/30 opacity-65'
              : wrong
                ? 'bg-[#c83e37] text-white ring-2 ring-[#c83e37]'
                : selected
                  ? 'bg-[#7d061d] text-white ring-2 ring-[#7d061d] shadow-sm'
                  : 'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed] shadow-[0_3px_0_rgba(125,6,29,0.1)]'

            return (
              <button
                key={`R-${item.id}`}
                type="button"
                disabled={matched}
                onClick={() => {
                  onSpeak?.(item.expression)
                  onTapRight(item)
                }}
                className={`w-full min-h-[54px] rounded-2xl px-3 py-2.5 text-sm sm:text-base font-extrabold font-jp-sans transition flex items-center justify-center gap-1.5 text-center cursor-pointer disabled:cursor-default ${cls}`}
              >
                {matched && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span className="break-words">{item.expression}</span>
                {!matched && <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-50" />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
