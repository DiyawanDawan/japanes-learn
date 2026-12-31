'use client'

import type { StrokeData, WordCellEvaluation } from '@/utils/handwriting'
import WordWritingCard, { type WordScriptMode } from './WordWritingCard'

interface TopicWritingBoardProps {
  targetText: string
  kanjiVariant?: string | null
  reading?: string | null
  meaning?: string | null
  metaLabel?: string | null
  cellStrokes: StrokeData[][]
  cellResults?: WordCellEvaluation[] | null
  disabled?: boolean
  onCellStrokesChange: (next: StrokeData[][]) => void
  onActiveCharsChange?: (chars: string[], mode: WordScriptMode) => void
  onSpeak?: (text: string) => void
}

export default function TopicWritingBoard({
  targetText,
  kanjiVariant,
  reading,
  meaning,
  metaLabel,
  cellStrokes,
  cellResults = null,
  disabled = false,
  onCellStrokesChange,
  onActiveCharsChange,
  onSpeak,
}: TopicWritingBoardProps) {
  return (
    <div className="mx-auto w-full max-w-md space-y-3">
      <div className="text-center space-y-0.5">
        <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
          Tulis setiap huruf di kotak kanvas
        </h2>
        <p className="text-[11px] sm:text-xs font-medium text-[#6f4e56]">
          Ikuti garis panduan atau ketuk ikon suara di tiap kotak untuk mendengar pelafalan
        </p>
      </div>

      <WordWritingCard
        expression={targetText}
        kanjiVariant={kanjiVariant}
        reading={reading}
        meaning={meaning}
        metaLabel={metaLabel}
        cellStrokes={cellStrokes}
        onCellStrokesChange={onCellStrokesChange}
        onActiveCharsChange={onActiveCharsChange}
        disabled={disabled}
        cellResults={cellResults}
        onSpeak={onSpeak}
      />
    </div>
  )
}
