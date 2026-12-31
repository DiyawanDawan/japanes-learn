'use client'

import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Grid,
  RotateCcw,
  Snail,
  Trophy,
  Volume2,
  X,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parseExerciseToken } from '@/lib/exerciseTypes'
import {
  evaluateWordHandwriting,
  splitWordForWriting,
  type StrokeData,
  type WordCellEvaluation,
} from '@/utils/handwriting'
import { convertRomajiLive, getWebImeSuggestions } from '@/utils/japaneseIme'
import { enqueueOfflineMutation } from '@/utils/offlineQueue'
import type {
  SectionTopicConfig,
  TopicMaterialConfig,
  UnitSectionConfig,
} from '@/types/curriculum'
import {
  playCorrectSound,
  playWrongSound,
  speakJapanese,
} from '@/utils/sound'
import {
  FillBlankBoard,
  MatchPairsBoard,
  type MatchPairsMode,
  tokenizeExpressionForWordBank,
  WordBankBoard,
} from './exerciseBoards'
import MaterialDetailView from './MaterialDetailView'
import FuriganaText from '../FuriganaText'
import TappableHintText from './TappableHintText'
import TopicWritingBoard from './TopicWritingBoard'

type ExerciseKind =
  | 'audio_card'
  | 'multiple_choice'
  | 'word_bank'
  | 'fill_blank'
  | 'type_answer'
  | 'writing_canvas'
  | 'writing_word'
  | 'listening'
  | 'match_pairs'
  | 'match_audio'

interface ExerciseStep {
  kind: ExerciseKind
  material: TopicMaterialConfig
  drawTarget?: string
  options?: string[]
  pairMaterials?: TopicMaterialConfig[]
  matchMode?: MatchPairsMode
  bankTokens?: string[]
  targetTokens?: string[]
  wordBankDirection?: 'id_to_target' | 'target_to_id'
  blankPrefix?: string
  blankSuffix?: string
  blankAnswer?: string
  customLabel?: string
  isRetry?: boolean
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function cleanCompare(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[.,!?。？！、/\[\]()—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function buildSteps(
  topic: SectionTopicConfig,
  materials: TopicMaterialConfig[],
  unitReviewPool: TopicMaterialConfig[],
): ExerciseStep[] {
  if (materials.length === 0) return []

  const activeModes = new Set<string>()
  const customLabels = new Map<string, string>()

  for (const raw of topic.exerciseTypes || []) {
    const parsed = parseExerciseToken(raw)
    if (!parsed.baseMode || parsed.baseMode === 'gojuon_chart') continue
    activeModes.add(parsed.baseMode)
    if (parsed.isCustom && !customLabels.has(parsed.baseMode)) {
      customLabels.set(parsed.baseMode, parsed.label)
    }
  }

  const isReviewQuiz = activeModes.has('review_quiz')
  const hasAudioCard = activeModes.has('audio_card')
  let hasChoice = activeModes.has('multiple_choice') || isReviewQuiz
  let hasWordBank = activeModes.has('word_bank') || isReviewQuiz
  const hasFillBlank = activeModes.has('fill_blank')
  const hasTypeAnswer = activeModes.has('type_answer')
  const hasWritingCanvas = activeModes.has('writing_canvas')
  const hasWritingWord = activeModes.has('writing_word')
  const hasListening = activeModes.has('listening') || isReviewQuiz
  let hasMatchPairs = activeModes.has('match_pairs') || isReviewQuiz
  const hasMatchAudio = activeModes.has('match_audio')

  const hasInteractive =
    hasChoice ||
    hasWordBank ||
    hasFillBlank ||
    hasTypeAnswer ||
    hasWritingCanvas ||
    hasWritingWord ||
    hasListening ||
    hasMatchPairs ||
    hasMatchAudio

  // Ensure every lesson has interactive practice even if only audio_card/gojuon_chart is configured
  if (!hasInteractive) {
    hasChoice = true
    if (materials.length >= 2) hasMatchPairs = true
    if (materials.some((m) => tokenizeExpressionForWordBank(m.expression).length >= 2)) {
      hasWordBank = true
    }
  }

  const distractorPool = [...materials, ...unitReviewPool].filter(
    (m, idx, arr) => arr.findIndex((x) => x.id === m.id) === idx,
  )

  const pickMeaningOptions = (target: TopicMaterialConfig): string[] => {
    const distractors = shuffle(
      distractorPool
        .map((m) => m.meaning.trim())
        .filter((val) => val && val !== target.meaning.trim()),
    )
    const uniqueDistractors = Array.from(new Set(distractors)).slice(0, 3)
    return shuffle([target.meaning.trim(), ...uniqueDistractors])
  }

  const pickExpressionOptions = (target: TopicMaterialConfig): string[] => {
    const distractors = shuffle(
      distractorPool
        .map((m) => m.expression.trim())
        .filter((val) => val && val !== target.expression.trim()),
    )
    const uniqueDistractors = Array.from(new Set(distractors)).slice(0, 3)
    return shuffle([target.expression.trim(), ...uniqueDistractors])
  }

  const introSteps: ExerciseStep[] = []
  const drillSteps: ExerciseStep[] = []
  const sampleMaterials = materials.slice(0, 8)

  // 1. Audio intro cards (max 5 to keep session snappy)
  if (hasAudioCard) {
    for (const mat of sampleMaterials.slice(0, 5)) {
      introSteps.push({
        kind: 'audio_card',
        material: mat,
        customLabel: customLabels.get('audio_card'),
      })
    }
  }

  // 2. Multiple choice (meaning prompt or expression prompt — reading hidden before answer!)
  if (hasChoice) {
    for (const mat of shuffle(sampleMaterials).slice(0, 5)) {
      const options = pickMeaningOptions(mat)
      if (options.length >= 2) {
        drillSteps.push({
          kind: 'multiple_choice',
          material: mat,
          options,
          customLabel: customLabels.get('multiple_choice'),
        })
      }
    }
  }

  // 3. Listening (audio-only -> pick expression or meaning)
  if (hasListening) {
    for (const mat of shuffle(sampleMaterials).slice(0, 4)) {
      const options = pickExpressionOptions(mat)
      if (options.length >= 2) {
        drillSteps.push({
          kind: 'listening',
          material: mat,
          options,
          customLabel: customLabels.get('listening'),
        })
      }
    }
  }

  // 4. Match pairs (rotates between JP-left, Meaning/Romaji-left, and Audio-only-left!)
  if (hasMatchPairs && materials.length >= 2) {
    const pairSlice = shuffle(materials).slice(0, Math.min(5, materials.length))
    const variedModes: MatchPairsMode[] = hasMatchAudio
      ? ['jp_to_meaning', 'meaning_to_jp']
      : ['jp_to_meaning', 'meaning_to_jp', 'audio_to_jp']
    const pickedMode =
      variedModes[Math.floor(Math.random() * variedModes.length)]
    drillSteps.push({
      kind: 'match_pairs',
      material: pairSlice[0],
      pairMaterials: pairSlice,
      matchMode: pickedMode,
      customLabel: customLabels.get('match_pairs'),
    })
  }

  // 4b. Dedicated Listening Match (Cocokkan Suara — audio-only left <-> Japanese right)
  if (hasMatchAudio && materials.length >= 2) {
    const pairSlice = shuffle(materials).slice(0, Math.min(5, materials.length))
    drillSteps.push({
      kind: 'match_audio',
      material: pairSlice[0],
      pairMaterials: pairSlice,
      matchMode: 'audio_to_jp',
      customLabel: customLabels.get('match_audio') || 'Cocokkan Suara',
    })
  }

  // 5. Word bank (supports 2 directions: ID -> Target AND Duolingo-style Target -> ID for sentences!)
  if (hasWordBank) {
    const splitNativeWords = (raw: string): string[] =>
      raw
        .trim()
        .split(/\s+/)
        .map((w) => w.replace(/^[,.;:!?。、？！]+|[,.;:!?。、？！]+$/g, '').trim())
        .filter(Boolean)

    const bankCandidates = materials.filter(
      (m) =>
        tokenizeExpressionForWordBank(m.expression).length >= 2 ||
        splitNativeWords(m.meaning).length >= 2,
    )
    const pickedBank = shuffle(bankCandidates).slice(0, 4)
    pickedBank.forEach((mat, idx) => {
      const targetExprTokens = tokenizeExpressionForWordBank(mat.expression)
      const nativeTokens = splitNativeWords(mat.meaning)
      const canTargetToId =
        targetExprTokens.length >= 2 && nativeTokens.length >= 2
      const useTargetToId =
        canTargetToId && (idx % 2 === 1 || targetExprTokens.length === 0)

      if (useTargetToId) {
        const extraNative = shuffle(
          distractorPool
            .filter((x) => x.id !== mat.id)
            .flatMap((x) => splitNativeWords(x.meaning))
            .filter(
              (tok) =>
                tok &&
                !nativeTokens.some((t) => t.toLowerCase() === tok.toLowerCase()),
            ),
        ).slice(0, 3)
        const uniqueExtra = Array.from(new Set(extraNative)).slice(0, 3)
        drillSteps.push({
          kind: 'word_bank',
          material: mat,
          targetTokens: nativeTokens,
          bankTokens: shuffle([...nativeTokens, ...uniqueExtra]),
          wordBankDirection: 'target_to_id',
          customLabel: customLabels.get('word_bank'),
        })
      } else if (targetExprTokens.length >= 2) {
        const extraTokens = shuffle(
          distractorPool
            .filter((x) => x.id !== mat.id)
            .flatMap((x) => tokenizeExpressionForWordBank(x.expression))
            .filter((tok) => tok && !targetExprTokens.includes(tok)),
        ).slice(0, 2)
        drillSteps.push({
          kind: 'word_bank',
          material: mat,
          targetTokens: targetExprTokens,
          bankTokens: shuffle([...targetExprTokens, ...extraTokens]),
          wordBankDirection: 'id_to_target',
          customLabel: customLabels.get('word_bank'),
        })
      }
    })
  }

  // 6. Fill blank
  if (hasFillBlank) {
    const blankCandidates = materials.filter(
      (m) => tokenizeExpressionForWordBank(m.expression).length >= 2,
    )
    for (const mat of shuffle(blankCandidates).slice(0, 4)) {
      const tokens = tokenizeExpressionForWordBank(mat.expression)
      const blankIdx = Math.floor(Math.random() * tokens.length)
      const blankAnswer = tokens[blankIdx]
      const distractorToks = shuffle(
        distractorPool
          .flatMap((x) => tokenizeExpressionForWordBank(x.expression))
          .filter((tok) => tok && tok !== blankAnswer),
      )
      const options = shuffle([blankAnswer, ...Array.from(new Set(distractorToks)).slice(0, 3)])
      drillSteps.push({
        kind: 'fill_blank',
        material: mat,
        blankPrefix: tokens.slice(0, blankIdx).join(' '),
        blankSuffix: tokens.slice(blankIdx + 1).join(' '),
        blankAnswer,
        options,
        customLabel: customLabels.get('fill_blank'),
      })
    }
  }

  // 7. Type answer (type romaji/reading or meaning)
  if (hasTypeAnswer) {
    for (const mat of shuffle(sampleMaterials).slice(0, 3)) {
      drillSteps.push({
        kind: 'type_answer',
        material: mat,
        customLabel: customLabels.get('type_answer'),
      })
    }
  }

  const isWordMaterial = (m: TopicMaterialConfig): boolean =>
    m.contentType !== 'character' && splitWordForWriting(m.expression, 8).length >= 2

  const isCharMaterial = (m: TopicMaterialConfig): boolean =>
    m.contentType === 'character' || splitWordForWriting(m.expression, 8).length <= 1

  // 8. Writing canvas ("Kanvas Menulis" — scan ALL materials so single chars & words are both found!)
  if (hasWritingCanvas) {
    const canvasMaterials = hasWritingWord
      ? materials.filter(isCharMaterial)
      : materials
    for (const mat of shuffle(canvasMaterials).slice(0, 5)) {
      const chars = splitWordForWriting(mat.expression, 8)
      if (chars.length === 0) continue
      const single = isCharMaterial(mat)
      drillSteps.push({
        kind: single ? 'writing_canvas' : 'writing_word',
        material: mat,
        drawTarget: single ? chars[0] : chars.join(''),
        customLabel:
          customLabels.get('writing_canvas') || (single ? 'Tulis Huruf' : 'Tulis Kata'),
      })
    }
  }

  // 9. Word writing worksheet ("Tulis Kata" — scan ALL materials so words like にほん at index 8+ are NEVER skipped!)
  if (hasWritingWord) {
    const wordPool = materials.filter(isWordMaterial)
    if (wordPool.length > 0) {
      for (const mat of shuffle(wordPool).slice(0, 5)) {
        const chars = splitWordForWriting(mat.expression, 8)
        drillSteps.push({
          kind: 'writing_word',
          material: mat,
          drawTarget: chars.join(''),
          customLabel: customLabels.get('writing_word') || 'Tulis Kata',
        })
      }
    } else if (!hasWritingCanvas) {
      for (const mat of shuffle(materials).slice(0, 5)) {
        const chars = splitWordForWriting(mat.expression, 1)
        if (chars.length === 0) continue
        drillSteps.push({
          kind: 'writing_canvas',
          material: mat,
          drawTarget: chars[0],
          customLabel: 'Tulis Huruf',
        })
      }
    }
  }

  // Smart spaced-recall shuffle: randomize drills while avoiding back-to-back identical materials
  const pool = shuffle(drillSteps)
  const interleaved: ExerciseStep[] = []
  while (pool.length > 0) {
    const prev = interleaved[interleaved.length - 1]
    let pickIdx = pool.findIndex(
      (s) => s.material.id !== prev?.material.id && s.kind !== prev?.kind,
    )
    if (pickIdx === -1) {
      pickIdx = pool.findIndex((s) => s.material.id !== prev?.material.id)
    }
    if (pickIdx === -1) pickIdx = 0
    interleaved.push(pool.splice(pickIdx, 1)[0])
  }

  return [...introSteps, ...interleaved]
}

export interface TopicCompletionResult {
  topicId: string
  rewardXpGranted: number
  accuracy: number
  completedTopicIds: string[]
  sectionCompleted: boolean
}

interface TopicPracticeViewProps {
  playerKey: string
  unitTitle: string
  section: UnitSectionConfig
  topic: SectionTopicConfig
  unitReviewMaterials: TopicMaterialConfig[]
  enableGojuon: boolean
  enableSlowAudio: boolean
  canShowTeacherActions?: boolean
  languageId?: string
  languageCode?: string
  onBack: () => void
  onOpenGojuon: () => void
  onRecordMistake: (char: string) => void
  onCompleted: (result: TopicCompletionResult) => void
  nextTopic?: SectionTopicConfig | null
  onStartNextTopic?: (next: SectionTopicConfig) => void
}

export default function TopicPracticeView({
  playerKey,
  unitTitle,
  section,
  topic,
  unitReviewMaterials,
  enableGojuon,
  enableSlowAudio,
  canShowTeacherActions = false,
  languageId = '',
  languageCode = 'ja',
  onBack,
  onOpenGojuon,
  onRecordMistake,
  onCompleted,
  nextTopic,
  onStartNextTopic,
}: TopicPracticeViewProps) {
  const materials = useMemo(
    () =>
      [...(topic.materials || [])]
        .filter((m) => m.isActive !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [topic.materials],
  )

  const hintMaterials = useMemo(() => {
    const seen = new Set<string>()
    const out: TopicMaterialConfig[] = []
    for (const m of [...materials, ...unitReviewMaterials]) {
      if (!m || seen.has(m.id)) continue
      seen.add(m.id)
      out.push(m)
    }
    return out
  }, [materials, unitReviewMaterials])

  const hasGojuonShortcut = useMemo(() => {
    if (!enableGojuon) return false
    const hasToken = (topic.exerciseTypes || []).some(
      (t) => parseExerciseToken(t).baseMode === 'gojuon_chart',
    )
    const lowerTitle = `${topic.title} ${section.title}`.toLowerCase()
    return hasToken || lowerTitle.includes('gojuon') || lowerTitle.includes('gojūon')
  }, [enableGojuon, section.title, topic.exerciseTypes, topic.title])

  const [steps, setSteps] = useState<ExerciseStep[]>(() =>
    buildSteps(topic, materials, unitReviewMaterials),
  )
  const [stepIndex, setStepIndex] = useState(0)
  const [checked, setChecked] = useState(false)
  const [lastCorrect, setLastCorrect] = useState(false)
  const [feedbackNote, setFeedbackNote] = useState('')
  const [correctCount, setCorrectCount] = useState(0)
  const [initialGradedTotal] = useState(() =>
    steps.filter((s) => s.kind !== 'audio_card').length,
  )
  const [finished, setFinished] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [completionInfo, setCompletionInfo] = useState<TopicCompletionResult | null>(null)
  const [submitError, setSubmitError] = useState('')
  const [showMaterials, setShowMaterials] = useState(false)

  // Interactive states
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [pickedBankIndexes, setPickedBankIndexes] = useState<number[]>([])
  const [typedAnswer, setTypedAnswer] = useState('')
  const [canvasCellStrokes, setCanvasCellStrokes] = useState<StrokeData[][]>([])
  const [writingActiveChars, setWritingActiveChars] = useState<string[]>([])
  const [writingCellResults, setWritingCellResults] = useState<WordCellEvaluation[] | null>(null)
  const [kanaImeEnabled, setKanaImeEnabled] = useState(true)
  const [showReadingHints, setShowReadingHints] = useState(true)
  const isJapanese = !languageCode || languageCode.toLowerCase().startsWith('ja')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('awan_show_reading_hints')
      if (saved === '0' || saved === 'false') setShowReadingHints(false)
    } catch {
      // ignore storage errors
    }
  }, [])

  const toggleReadingHints = () => {
    setShowReadingHints((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('awan_show_reading_hints', next ? '1' : '0')
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  // Match pairs states
  const [shuffledRight, setShuffledRight] = useState<TopicMaterialConfig[]>([])
  const [pairLeftId, setPairLeftId] = useState<string | null>(null)
  const [pairRightId, setPairRightId] = useState<string | null>(null)
  const [matchedPairIds, setMatchedPairIds] = useState<Set<string>>(new Set())
  const [wrongLeftId, setWrongLeftId] = useState<string | null>(null)
  const [wrongRightId, setWrongRightId] = useState<string | null>(null)
  const [pairMistakes, setPairMistakes] = useState(0)

  const startedAtRef = useRef(Date.now())
  const currentStep = steps[stepIndex]
  const siblingHintMaterials = useMemo(
    () =>
      currentStep
        ? hintMaterials.filter((m) => m.id !== currentStep.material.id)
        : hintMaterials,
    [hintMaterials, currentStep],
  )
  const currentStepIsSingleWord = useMemo(() => {
    if (!currentStep) return false
    const mat = currentStep.material
    if (mat.contentType === 'sentence' || mat.contentType === 'character') return false
    if (mat.contentType === 'word') return true
    const expr = (mat.audioText?.trim() || mat.expression.trim())
    return Array.from(expr).length >= 2 && !/\s/.test(expr)
  }, [currentStep])
  const wordBankFallbackHints = useMemo(() => {
    if (!currentStep) return undefined
    if (currentStep.material.wordHints && currentStep.material.wordHints.length > 0) {
      return currentStep.material.wordHints
    }
    const token =
      currentStep.material.audioText?.trim() ||
      currentStep.material.expression.trim()
    const meaning = currentStep.material.meaning.trim()
    if (!token || !meaning) return undefined
    if (!currentStepIsSingleWord && /\s/.test(meaning)) return undefined
    return [
      {
        token,
        kanji: currentStep.material.kanjiForm,
        furigana: currentStep.material.furigana,
        romaji: currentStep.material.reading,
        meaning,
        note: currentStep.material.exampleNote,
      },
    ]
  }, [currentStep])

  const resetStepUi = useCallback((step?: ExerciseStep) => {
    setChecked(false)
    setLastCorrect(false)
    setFeedbackNote('')
    setSelectedOption(null)
    setPickedBankIndexes([])
    setTypedAnswer('')
    setCanvasCellStrokes([])
    setWritingActiveChars(
      step?.kind === 'writing_canvas' || step?.kind === 'writing_word'
        ? splitWordForWriting(step.drawTarget || step.material.expression, 8)
        : [],
    )
    setWritingCellResults(null)
    setPairLeftId(null)
    setPairRightId(null)
    setMatchedPairIds(new Set())
    setWrongLeftId(null)
    setWrongRightId(null)
    setPairMistakes(0)
    if (
      (step?.kind === 'match_pairs' || step?.kind === 'match_audio') &&
      step.pairMaterials
    ) {
      setShuffledRight(shuffle(step.pairMaterials))
    } else {
      setShuffledRight([])
    }
    if (step?.kind === 'audio_card' || step?.kind === 'listening') {
      window.setTimeout(() => speakJapanese(step.material.expression, 0.9), 220)
    }
  }, [])

  useEffect(() => {
    resetStepUi(steps[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submitCompletion = useCallback(
    async (finalAccuracy: number) => {
      setSubmitting(true)
      setSubmitError('')
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      )
      const clientEventId = `web-${topic.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const payload = {
        playerKey,
        topicId: topic.id,
        accuracy: finalAccuracy,
        durationSeconds,
        clientEventId,
      }
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          enqueueOfflineMutation('topicComplete', '/api/learning-path/topic-complete', payload)
          const offlineInfo: TopicCompletionResult = {
            topicId: topic.id,
            rewardXpGranted: topic.xpReward,
            accuracy: finalAccuracy,
            completedTopicIds: [topic.id],
            sectionCompleted: false,
          }
          setCompletionInfo(offlineInfo)
          onCompleted(offlineInfo)
          setSubmitError('Mode offline: progres disimpan ke antrean sinkronisasi otomatis.')
          return
        }
        const res = await fetch('/api/learning-path/topic-complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const json = await res.json()
        if (json?.ok) {
          const info: TopicCompletionResult = {
            topicId: topic.id,
            rewardXpGranted: Number(json.rewardXpGranted ?? topic.xpReward),
            accuracy: finalAccuracy,
            completedTopicIds: Array.isArray(json.completedTopicIds)
              ? json.completedTopicIds
              : [topic.id],
            sectionCompleted: Boolean(json.sectionCompleted),
          }
          setCompletionInfo(info)
          onCompleted(info)
        } else {
          setSubmitError(json?.message || 'Progres selesai lokal, gagal sinkron ke server.')
        }
      } catch {
        enqueueOfflineMutation('topicComplete', '/api/learning-path/topic-complete', payload)
        setSubmitError('Koneksi terputus: progres dimasukkan ke antrean sinkronisasi otomatis.')
      } finally {
        setSubmitting(false)
      }
    },
    [onCompleted, playerKey, topic.id, topic.xpReward],
  )

  const handleCheckAnswer = () => {
    if (!currentStep || checked) return
    if (currentStep.kind === 'audio_card') return

    let isCorrect = false
    let detail = ''

    if (currentStep.kind === 'multiple_choice') {
      if (!selectedOption) return
      isCorrect = selectedOption === currentStep.material.meaning.trim()
      detail = currentStep.material.reading
        ? `${currentStep.material.expression} (${currentStep.material.reading}) = ${currentStep.material.meaning}`
        : `${currentStep.material.expression} = ${currentStep.material.meaning}`
    } else if (currentStep.kind === 'listening') {
      if (!selectedOption) return
      isCorrect = selectedOption === currentStep.material.expression.trim()
      detail = currentStep.material.reading
        ? `${currentStep.material.expression} (${currentStep.material.reading}) — ${currentStep.material.meaning}`
        : `${currentStep.material.expression} — ${currentStep.material.meaning}`
    } else if (currentStep.kind === 'word_bank') {
      const target = currentStep.targetTokens || []
      const bank = currentStep.bankTokens || []
      const chosen = pickedBankIndexes.map((i) => bank[i])
      isCorrect = cleanCompare(chosen.join(' ')) === cleanCompare(target.join(' '))
      detail =
        currentStep.wordBankDirection === 'target_to_id'
          ? `Jawaban tepat: ${currentStep.material.meaning}`
          : `Jawaban tepat: ${currentStep.material.expression}`
    } else if (currentStep.kind === 'fill_blank') {
      if (!selectedOption) return
      isCorrect = selectedOption === currentStep.blankAnswer
      detail = `Jawaban lengkap: ${currentStep.material.expression}`
    } else if (currentStep.kind === 'type_answer') {
      const input = cleanCompare(typedAnswer)
      if (!input) return
      const inputKana = cleanCompare(convertRomajiLive(typedAnswer, true))
      const candidates = [
        currentStep.material.reading,
        currentStep.material.meaning,
        currentStep.material.expression,
      ]
        .filter((v): v is string => Boolean(v && v.trim()))
        .map(cleanCompare)
      isCorrect = candidates.some((c) => c === input || (isJapanese && c === inputKana))
      detail = currentStep.material.reading
        ? `Jawaban: ${currentStep.material.expression} (${currentStep.material.reading}) • ${currentStep.material.meaning}`
        : `Jawaban: ${currentStep.material.expression} • ${currentStep.material.meaning}`
    } else if (
      currentStep.kind === 'writing_canvas' ||
      currentStep.kind === 'writing_word'
    ) {
      const targetChars =
        writingActiveChars.length > 0
          ? writingActiveChars
          : splitWordForWriting(
              currentStep.drawTarget || currentStep.material.expression,
              8,
            )
      if (!canvasCellStrokes.some((cell) => cell.length > 0)) return
      const evalRes = evaluateWordHandwriting(targetChars, canvasCellStrokes, 360)
      isCorrect = evalRes.isCorrect
      detail = evalRes.reason
      setWritingCellResults(evalRes.cellResults)
    } else if (
      currentStep.kind === 'match_pairs' ||
      currentStep.kind === 'match_audio'
    ) {
      isCorrect = matchedPairIds.size >= (currentStep.pairMaterials?.length || 0)
      detail = pairMistakes === 0 ? 'Semua pasangan cocok tanpa salah!' : 'Semua pasangan berhasil dicocokkan!'
    }

    setChecked(true)
    setLastCorrect(isCorrect)
    setFeedbackNote(detail)

    if (isCorrect) {
      playCorrectSound()
      if (!currentStep.isRetry) {
        setCorrectCount((c) => c + 1)
      }
      if (currentStep.kind !== 'listening') {
        window.setTimeout(() => speakJapanese(currentStep.material.expression, 0.9), 260)
      }
    } else {
      playWrongSound()
      onRecordMistake(currentStep.material.expression)
      // Re-queue wrong step at end for mastery
      setSteps((prev) => [...prev, { ...currentStep, isRetry: true }])
    }
  }

  const handleTapPair = (side: 'left' | 'right', item: TopicMaterialConfig) => {
    if (checked || matchedPairIds.has(item.id) || wrongLeftId || wrongRightId) return
    const nextLeft = side === 'left' ? item.id : pairLeftId
    const nextRight = side === 'right' ? item.id : pairRightId

    if (side === 'left') setPairLeftId(item.id)
    if (side === 'right') setPairRightId(item.id)

    if (nextLeft && nextRight) {
      if (nextLeft === nextRight) {
        playCorrectSound()
        const updated = new Set(matchedPairIds)
        updated.add(nextLeft)
        setMatchedPairIds(updated)
        setPairLeftId(null)
        setPairRightId(null)
        const total = currentStep?.pairMaterials?.length || 0
        if (updated.size >= total) {
          setChecked(true)
          setLastCorrect(true)
          setFeedbackNote(
            pairMistakes === 0
              ? 'Semua pasangan cocok sempurna!'
              : 'Semua pasangan berhasil dicocokkan!',
          )
          if (!currentStep?.isRetry) {
            setCorrectCount((c) => c + 1)
          }
        }
      } else {
        playWrongSound()
        setPairMistakes((m) => m + 1)
        setWrongLeftId(nextLeft)
        setWrongRightId(nextRight)
        onRecordMistake(item.expression)
        window.setTimeout(() => {
          setWrongLeftId(null)
          setWrongRightId(null)
          setPairLeftId(null)
          setPairRightId(null)
        }, 550)
      }
    }
  }

  const handleNext = () => {
    const nextIdx = stepIndex + 1
    if (nextIdx >= steps.length) {
      const denom = Math.max(1, initialGradedTotal)
      const acc = Math.min(100, Math.round((correctCount / denom) * 100))
      setFinished(true)
      submitCompletion(acc)
      return
    }
    setStepIndex(nextIdx)
    resetStepUi(steps[nextIdx])
  }

  const canCheck = (() => {
    if (!currentStep || checked) return false
    switch (currentStep.kind) {
      case 'multiple_choice':
      case 'listening':
      case 'fill_blank':
        return Boolean(selectedOption)
      case 'word_bank':
        return pickedBankIndexes.length > 0
      case 'type_answer':
        return typedAnswer.trim().length > 0
      case 'writing_canvas':
      case 'writing_word':
        return canvasCellStrokes.some((cell) => cell.length > 0)
      case 'match_pairs':
      case 'match_audio':
        return false // Auto-checks when all matched
      default:
        return false
    }
  })()

  const progressPct =
    steps.length > 0
      ? Math.round(((stepIndex + (checked ? 1 : 0)) / steps.length) * 100)
      : 0

  // Empty topic fallback
  if (materials.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl bg-[#fffafb] p-8 text-center shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f9eaed] text-[#7d061d]">
          <BookOpen className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-extrabold text-[#2b171b]">{topic.title}</h2>
        <p className="text-xs sm:text-sm text-[#6f4e56]">
          Materi untuk pembahasan ini belum diisi oleh pengajar.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {hasGojuonShortcut && (
            <button
              type="button"
              onClick={onOpenGojuon}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#f9eaed] px-4 py-2.5 text-xs font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
            >
              <Grid className="h-4 w-4" />
              <span>Buka Tabel Gojūon</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl bg-[#7d061d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#610516] cursor-pointer"
          >
            Kembali ke Peta
          </button>
        </div>
      </div>
    )
  }

  // Completion Summary Screen
  if (finished) {
    const finalAcc =
      completionInfo?.accuracy ??
      Math.min(100, Math.round((correctCount / Math.max(1, initialGradedTotal)) * 100))
    const xpEarned = completionInfo?.rewardXpGranted ?? topic.xpReward

    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-[#fffafb] p-7 sm:p-9 text-center shadow-[0_20px_50px_-15px_rgba(125,6,29,0.22)] ring-1 ring-[#f0dce0] space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#005e5a] text-white shadow-md">
          <Trophy className="h-8 w-8" />
        </div>
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#005e5a]">
            Pembahasan Selesai!
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#2b171b]">
            {topic.title}
          </h2>
          <p className="text-xs text-[#6f4e56]">
            {submitting
              ? 'Menyimpan progres belajarmu...'
              : completionInfo?.sectionCompleted
                ? 'Selamat! Seluruh pembahasan di bagian ini sudah selesai!'
                : 'Bagus sekali! Progres belajarmu sudah diperbarui.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#f9eaed] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6f4e56]">
              Akurasi
            </p>
            <p className="text-2xl font-extrabold text-[#7d061d]">{finalAcc}%</p>
          </div>
          <div className="rounded-2xl bg-[#005e5a]/10 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#005e5a]">
              Hadiah XP
            </p>
            <p className="text-2xl font-extrabold text-[#005e5a]">+{xpEarned} XP</p>
          </div>
        </div>

        {submitError && (
          <p className="rounded-xl bg-[#c83e37]/10 px-3 py-2 text-[11px] font-semibold text-[#c83e37]">
            {submitError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl bg-[#f9eaed] px-5 py-3 text-xs font-bold text-[#2b171b] hover:bg-[#f0dce0] transition cursor-pointer"
          >
            Kembali ke Peta Belajar
          </button>
          {nextTopic && onStartNextTopic && (
            <button
              type="button"
              onClick={() => onStartNextTopic(nextTopic)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7d061d] px-5 py-3 text-xs font-bold text-white hover:bg-[#610516] transition cursor-pointer"
            >
              <span>Lanjut: {nextTopic.title}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top Progress Header */}
      <div className="flex items-center gap-3 rounded-2xl bg-[#fffafb] px-3.5 py-3 ring-1 ring-[#f0dce0] shadow-xs">
        <button
          type="button"
          onClick={onBack}
          aria-label="Keluar dari latihan"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f0dce0]">
            <div
              className="h-full rounded-full bg-[#7d061d] transition-all duration-300"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
          <p className="text-[10px] font-bold text-[#6f4e56] truncate">
            {topic.title} • Soal {stepIndex + 1}/{steps.length}
            {currentStep?.isRetry ? ' • Ulangi' : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isJapanese && (
            <button
              type="button"
              onClick={toggleReadingHints}
              aria-pressed={showReadingHints}
              title={
                showReadingHints
                  ? 'Sembunyikan bacaan romaji di atas kata'
                  : 'Tampilkan bacaan romaji di atas kata'
              }
              className={`inline-flex h-9 items-center rounded-xl px-2.5 text-[11px] font-extrabold transition cursor-pointer ${
                showReadingHints
                  ? 'bg-[#7d061d] text-white hover:bg-[#610516]'
                  : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0dce0]'
              }`}
            >
              あ/a
            </button>
          )}
          {hasGojuonShortcut && (
            <button
              type="button"
              onClick={onOpenGojuon}
              title="Buka Tabel Gojūon"
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#f9eaed] px-2.5 text-[11px] font-bold text-[#7d061d] hover:bg-[#f0dce0] transition cursor-pointer"
            >
              <Grid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tabel Gojūon</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowMaterials(true)}
            title="Daftar Materi"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#f9eaed] text-[#7d061d] hover:bg-[#f0dce0] transition cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Exercise Card */}
      {currentStep && (
        <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_14px_40px_-14px_rgba(125,6,29,0.16)] ring-1 ring-[#f0dce0] space-y-6">
          {/* Exercise Label Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f9eaed] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#7d061d]">
              <BookOpen className="h-3 w-3" />
              {currentStep.customLabel ||
                (currentStep.kind === 'audio_card'
                  ? 'Kartu Audio'
                  : currentStep.kind === 'multiple_choice'
                    ? 'Pilihan Ganda'
                    : currentStep.kind === 'listening'
                      ? 'Listening'
                      : currentStep.kind === 'word_bank'
                        ? 'Susun Kata / Kalimat'
                        : currentStep.kind === 'fill_blank'
                          ? 'Lengkapi Kalimat'
                          : currentStep.kind === 'type_answer'
                            ? 'Ketik Jawaban'
                            : currentStep.kind === 'writing_canvas'
                              ? 'Kanvas Menulis'
                              : currentStep.kind === 'writing_word'
                                ? 'Tulis Kata'
                                : currentStep.kind === 'match_audio'
                                  ? 'Cocokkan Suara'
                                  : 'Cocokkan Pasangan')}
            </span>

            {currentStep.isRetry && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#c83e37]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#c83e37]">
                <RotateCcw className="h-3 w-3" />
                Latihan Ulang
              </span>
            )}
          </div>

          {/* 1. Audio Intro Card */}
          {currentStep.kind === 'audio_card' && (
            <div className="space-y-5 text-center py-2">
              <p className="text-xs font-semibold text-[#6f4e56]">
                Kenali bentuk, pelafalan, dan artinya:
              </p>
              <div className="text-4xl sm:text-5xl font-extrabold font-jp-sans text-[#2b171b]">
                {/\s/.test(currentStep.material.expression.trim()) ||
                (currentStep.material.wordHints?.length ?? 0) > 0 ? (
                  <TappableHintText
                    text={currentStep.material.expression}
                    promptSide="target"
                    explicitHints={currentStep.material.wordHints}
                    materials={hintMaterials}
                    isJapanese={isJapanese}
                    showReadingAbove={isJapanese && showReadingHints}
                    align="center"
                    size="lg"
                    resetKey={`ac-${stepIndex}`}
                    onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                  />
                ) : currentStep.material.kanjiForm || currentStep.material.furigana ? (
                  <FuriganaText
                    text={currentStep.material.kanjiForm || currentStep.material.expression}
                    furigana={currentStep.material.furigana || currentStep.material.expression}
                    className="justify-center"
                  />
                ) : (
                  currentStep.material.expression
                )}
              </div>
              {currentStep.material.reading && (
                <p className="inline-block rounded-full bg-[#f9eaed] px-4 py-1 text-sm font-bold text-[#7d061d]">
                  {currentStep.material.reading}
                </p>
              )}
              <p className="text-base sm:text-lg font-bold text-[#2b171b]">
                {currentStep.material.meaning}
              </p>
              {currentStep.material.exampleNote && (
                <p className="mx-auto max-w-md rounded-2xl bg-[#fdf4f5] px-4 py-2.5 text-xs text-[#6f4e56]">
                  {currentStep.material.exampleNote}
                </p>
              )}
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => speakJapanese(currentStep.material.expression, 0.9)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7d061d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#610516] cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Dengar</span>
                </button>
                {enableSlowAudio && (
                  <button
                    type="button"
                    onClick={() => speakJapanese(currentStep.material.expression, 0.6)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f9eaed] px-4 py-2.5 text-xs font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                  >
                    <Snail className="h-4 w-4" />
                    <span>Pelan (0.6×)</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 2. Multiple Choice (Reading hidden before answering!) */}
          {currentStep.kind === 'multiple_choice' && (
            <div className="space-y-5">
              <div className="text-center space-y-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
                  Apa arti dari ungkapan berikut?
                </h2>
                <div className="inline-flex flex-col items-center gap-2 rounded-2xl bg-[#f9eaed] px-6 py-4">
                  <TappableHintText
                    text={currentStep.material.expression}
                    promptSide="target"
                    explicitHints={currentStep.material.wordHints}
                    materials={siblingHintMaterials}
                    isJapanese={isJapanese}
                    showReadingAbove={checked && isJapanese && showReadingHints}
                    spoilerGuard={
                      !checked &&
                      !/\s/.test(currentStep.material.expression.trim())
                    }
                    align="center"
                    size="lg"
                    resetKey={`mc-${stepIndex}`}
                    onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                  />
                  {checked && currentStep.material.reading && (
                    <span className="rounded-full bg-[#fffafb] px-3 py-0.5 text-xs font-bold text-[#7d061d]">
                      {currentStep.material.reading}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakJapanese(currentStep.material.expression, 0.9)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#f9eaed] px-3 py-1 text-[11px] font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Dengar</span>
                  </button>
                  {enableSlowAudio && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(currentStep.material.expression, 0.6)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#f9eaed] px-3 py-1 text-[11px] font-bold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                    >
                      <Snail className="h-3.5 w-3.5" />
                      <span>Pelan</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(currentStep.options || []).map((opt) => {
                  const isPicked = selectedOption === opt
                  const isRight = opt === currentStep.material.meaning.trim()
                  let cls =
                    'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed]'
                  if (checked) {
                    if (isRight) cls = 'bg-[#005e5a] text-white ring-2 ring-[#005e5a]'
                    else if (isPicked) cls = 'bg-[#c83e37] text-white ring-2 ring-[#c83e37]'
                    else cls = 'bg-[#f4e6e9] text-[#8a6a72] opacity-70'
                  } else if (isPicked) {
                    cls = 'bg-[#7d061d] text-white ring-2 ring-[#7d061d]'
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={checked}
                      onClick={() => setSelectedOption(opt)}
                      className={`rounded-2xl px-4 py-3.5 text-sm font-bold text-left sm:text-center transition cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 3. Listening (Audio only -> choose expression) */}
          {currentStep.kind === 'listening' && (
            <div className="space-y-5">
              <div className="text-center space-y-3">
                <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
                  Dengarkan audio lalu pilih jawaban yang sesuai
                </h2>
                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => speakJapanese(currentStep.material.expression, 0.9)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#7d061d] px-6 py-3.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#610516] cursor-pointer"
                  >
                    <Volume2 className="h-5 w-5" />
                    <span>Putar Audio</span>
                  </button>
                  {enableSlowAudio && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(currentStep.material.expression, 0.6)}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-[#f9eaed] px-4 py-3.5 text-xs font-extrabold text-[#7d061d] hover:bg-[#f0dce0] cursor-pointer"
                    >
                      <Snail className="h-4 w-4" />
                      <span>Pelan</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(currentStep.options || []).map((opt) => {
                  const isPicked = selectedOption === opt
                  const isRight = opt === currentStep.material.expression.trim()
                  let cls =
                    'bg-[#fffafb] text-[#2b171b] ring-1 ring-[#e2c8ce] hover:bg-[#f9eaed]'
                  if (checked) {
                    if (isRight) cls = 'bg-[#005e5a] text-white ring-2 ring-[#005e5a]'
                    else if (isPicked) cls = 'bg-[#c83e37] text-white ring-2 ring-[#c83e37]'
                    else cls = 'bg-[#f4e6e9] text-[#8a6a72] opacity-70'
                  } else if (isPicked) {
                    cls = 'bg-[#7d061d] text-white ring-2 ring-[#7d061d]'
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={checked}
                      onClick={() => setSelectedOption(opt)}
                      className={`rounded-2xl px-4 py-3.5 text-base font-extrabold font-jp-sans text-center transition cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 4. Word Bank (2-way: Target -> ID Duolingo style & ID -> Target) */}
          {currentStep.kind === 'word_bank' && (
            <div className="space-y-4">
              {currentStep.wordBankDirection === 'target_to_id' ? (
                <div className="space-y-2.5">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b] text-center">
                    Terjemahkan kalimat ini
                  </h2>
                  <div className="flex items-center justify-center gap-3 rounded-2xl bg-[#f9eaed] px-4 py-3.5">
                    <div className="flex shrink-0 flex-col gap-1.5">
                      <button
                        type="button"
                        aria-label="Putar audio normal"
                        onClick={() => speakJapanese(currentStep.material.expression, 0.9)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7d061d] text-white hover:bg-[#610516] cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      {enableSlowAudio && (
                        <button
                          type="button"
                          aria-label="Putar audio pelan"
                          onClick={() => speakJapanese(currentStep.material.expression, 0.6)}
                          className="flex h-8 w-9 items-center justify-center rounded-full bg-white text-[#7d061d] ring-1 ring-[#e2c8ce] hover:bg-[#ffe9e8] cursor-pointer"
                        >
                          <Snail className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <TappableHintText
                        text={currentStep.material.expression}
                        promptSide="target"
                        explicitHints={currentStep.material.wordHints}
                        materials={siblingHintMaterials}
                        isJapanese={isJapanese}
                        showReadingAbove={isJapanese && showReadingHints}
                        align="left"
                        size="md"
                        resetKey={`wb-t2i-${stepIndex}`}
                        onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-1">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
                    Susun ungkapan untuk arti berikut:
                  </h2>
                  <div className="inline-flex rounded-2xl bg-[#f9eaed] px-5 py-2.5">
                    <TappableHintText
                      text={currentStep.material.meaning}
                      promptSide="native"
                      allowWholePhraseMatch={currentStepIsSingleWord}
                      explicitHints={wordBankFallbackHints}
                      materials={siblingHintMaterials}
                      isJapanese={isJapanese}
                      align="center"
                      size="md"
                      resetKey={`wb-i2t-${stepIndex}`}
                      onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                    />
                  </div>
                </div>
              )}
              <WordBankBoard
                bankTokens={currentStep.bankTokens || []}
                pickedIndexes={pickedBankIndexes}
                checked={checked}
                isCorrect={lastCorrect}
                onToggleBankToken={(idx) =>
                  setPickedBankIndexes((prev) =>
                    prev.includes(idx) ? prev : [...prev, idx],
                  )
                }
                onRemovePickedPosition={(pos) =>
                  setPickedBankIndexes((prev) => prev.filter((_, i) => i !== pos))
                }
              />
            </div>
          )}

          {/* 5. Fill Blank */}
          {currentStep.kind === 'fill_blank' && (
            <div className="space-y-4">
              <div className="text-center space-y-1.5">
                <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
                  Lengkapi bagian yang kosong
                </h2>
                <div className="inline-flex items-center gap-1.5 text-xs text-[#6f4e56]">
                  <span>Arti:</span>
                  <TappableHintText
                    text={currentStep.material.meaning}
                    promptSide="native"
                    allowWholePhraseMatch={currentStepIsSingleWord}
                    explicitHints={wordBankFallbackHints}
                    materials={siblingHintMaterials}
                    isJapanese={isJapanese}
                    align="center"
                    size="sm"
                    resetKey={`fb-m-${stepIndex}`}
                    onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                  />
                </div>
              </div>
              <FillBlankBoard
                prefix={currentStep.blankPrefix || ''}
                suffix={currentStep.blankSuffix || ''}
                options={currentStep.options || []}
                selectedOption={selectedOption}
                correctAnswer={currentStep.blankAnswer || ''}
                checked={checked}
                onSelect={setSelectedOption}
                renderSegment={(seg) => (
                  <TappableHintText
                    text={seg}
                    promptSide="target"
                    explicitHints={currentStep.material.wordHints}
                    materials={siblingHintMaterials}
                    isJapanese={isJapanese}
                    showReadingAbove={isJapanese && showReadingHints}
                    align="center"
                    size="md"
                    resetKey={`fb-${stepIndex}-${seg}`}
                    onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                  />
                )}
              />
            </div>
          )}

          {/* 6. Type Answer */}
          {currentStep.kind === 'type_answer' && (
            <div className="space-y-4 text-center">
              <h2 className="text-sm sm:text-base font-extrabold text-[#2b171b]">
                Ketik cara baca (romaji) atau arti dari:
              </h2>
              <div className="inline-flex flex-col items-center gap-2 rounded-2xl bg-[#f9eaed] px-6 py-4">
                <TappableHintText
                  text={currentStep.material.expression}
                  promptSide="target"
                  explicitHints={currentStep.material.wordHints}
                  materials={siblingHintMaterials}
                  isJapanese={isJapanese}
                  showReadingAbove={checked && isJapanese && showReadingHints}
                  spoilerGuard={!checked}
                  align="center"
                  size="lg"
                  resetKey={`ta-${stepIndex}`}
                  onSpeakToken={(tok) => speakJapanese(tok, 0.9)}
                />
                <button
                  type="button"
                  onClick={() => speakJapanese(currentStep.material.expression, 0.9)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#7d061d] cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Dengar</span>
                </button>
              </div>
              <input
                type="text"
                value={typedAnswer}
                disabled={checked}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => {
                  const raw = e.target.value
                  const next = isJapanese && kanaImeEnabled ? convertRomajiLive(raw) : raw
                  setTypedAnswer(next)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !checked && typedAnswer.trim()) {
                    handleCheckAnswer()
                  }
                }}
                placeholder={
                  isJapanese
                    ? 'Ketik romaji (mis: a, sushi) → otomatis jadi Jepang...'
                    : 'Ketik jawaban di sini...'
                }
                className="w-full rounded-2xl bg-[#fdf4f5] px-4 py-3 text-center text-base sm:text-lg font-bold text-[#2b171b] ring-1 ring-[#e2c8ce] focus:outline-none focus:ring-2 focus:ring-[#7d061d]"
              />
              {isJapanese && !checked && (
                <div className="flex items-center gap-2 rounded-2xl bg-[#f9eaed] p-1.5 ring-1 ring-[#ecd4da]">
                  <button
                    type="button"
                    onClick={() => setKanaImeEnabled((v) => !v)}
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                      kanaImeEnabled
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-white text-[#6f4e56]'
                    }`}
                  >
                    {kanaImeEnabled ? 'あ Kana' : 'Abc Latin'}
                  </button>
                  {kanaImeEnabled && (
                    <div className="flex flex-1 items-center gap-1 overflow-x-auto">
                      {getWebImeSuggestions(typedAnswer).map((sug) => (
                        <button
                          key={`${sug.romaji}-${sug.kana}`}
                          type="button"
                          onClick={() => setTypedAnswer(sug.replacement)}
                          className="shrink-0 rounded-xl bg-white px-2.5 py-1 text-center ring-1 ring-[#e5cbd1] hover:bg-[#ffe9e8] transition cursor-pointer"
                        >
                          <span className="flex items-center justify-center gap-1 text-[9px] font-semibold text-[#6f4e56] leading-tight">
                            <span>{sug.romaji}</span>
                            {sug.scriptTag && (
                              <span className="rounded bg-[#7d061d]/10 px-1 text-[8px] font-extrabold text-[#7d061d]">
                                {sug.scriptTag}
                              </span>
                            )}
                          </span>
                          <span className="block font-jp-sans text-sm font-extrabold text-[#2b171b] leading-tight">
                            {sug.kana}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 7. Writing Canvas & Word Writing (Tulis Kata) */}
          {(currentStep.kind === 'writing_canvas' ||
            currentStep.kind === 'writing_word') && (
            <TopicWritingBoard
              targetText={currentStep.drawTarget || currentStep.material.expression.trim()}
              kanjiVariant={currentStep.material.kanjiForm}
              reading={currentStep.material.reading}
              meaning={currentStep.material.meaning}
              metaLabel={section.title}
              cellStrokes={canvasCellStrokes}
              cellResults={writingCellResults}
              disabled={checked}
              onCellStrokesChange={setCanvasCellStrokes}
              onActiveCharsChange={(chars) => setWritingActiveChars(chars)}
              onSpeak={(text) => speakJapanese(text, 0.9)}
            />
          )}

          {/* 8. Match Pairs & Listening Match (Cocokkan Suara) */}
          {(currentStep.kind === 'match_pairs' ||
            currentStep.kind === 'match_audio') && (
            <MatchPairsBoard
              leftItems={currentStep.pairMaterials || []}
              rightItems={shuffledRight}
              mode={
                currentStep.matchMode ||
                (currentStep.kind === 'match_audio'
                  ? 'audio_to_jp'
                  : 'meaning_to_jp')
              }
              selectedLeftId={pairLeftId}
              selectedRightId={pairRightId}
              matchedIds={matchedPairIds}
              wrongLeftId={wrongLeftId}
              wrongRightId={wrongRightId}
              onTapLeft={(item) => handleTapPair('left', item)}
              onTapRight={(item) => handleTapPair('right', item)}
              onSpeak={(text) => speakJapanese(text, 0.9)}
            />
          )}

          {/* Feedback Banner */}
          {checked && (
            <div
              className={`rounded-2xl p-4 flex items-start gap-3 ${
                lastCorrect
                  ? 'bg-[#005e5a]/10 text-[#005e5a]'
                  : 'bg-[#c83e37]/10 text-[#c83e37]'
              }`}
            >
              {lastCorrect ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 text-xs sm:text-sm">
                <p className="font-extrabold">
                  {lastCorrect ? 'Benar! Hebat sekali!' : 'Kurang tepat — soal akan diulang'}
                </p>
                <p className="font-medium text-[#2b171b]">{feedbackNote}</p>
              </div>
            </div>
          )}

          {/* Bottom Action Button */}
          <div className="pt-1 flex justify-end">
            {currentStep.kind === 'audio_card' ? (
              <button
                type="button"
                onClick={handleNext}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7d061d] px-7 py-3 text-sm font-extrabold text-white hover:bg-[#610516] transition cursor-pointer"
              >
                <span>Lanjut</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : checked ? (
              <button
                type="button"
                onClick={handleNext}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3 text-sm font-extrabold text-white transition cursor-pointer ${
                  lastCorrect
                    ? 'bg-[#005e5a] hover:bg-[#004a47]'
                    : 'bg-[#c83e37] hover:bg-[#b0342e]'
                }`}
              >
                <span>{stepIndex + 1 >= steps.length ? 'Lihat Hasil' : 'Lanjut'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : currentStep.kind === 'match_pairs' ||
              currentStep.kind === 'match_audio' ? (
              <span className="text-xs font-semibold text-[#6f4e56]">
                Cocokkan semua pasangan untuk lanjut
              </span>
            ) : (
              <button
                type="button"
                disabled={!canCheck}
                onClick={handleCheckAnswer}
                className="w-full sm:w-auto rounded-2xl bg-[#7d061d] px-7 py-3 text-sm font-extrabold text-white hover:bg-[#610516] disabled:bg-[#e5cfd4] disabled:text-[#6f4e56] disabled:cursor-not-allowed transition cursor-pointer"
              >
                Periksa Jawaban
              </button>
            )}
          </div>
        </section>
      )}

      {/* Material Detail Drawer */}
      {showMaterials && (
        <MaterialDetailView
          topic={topic}
          unitTitle={unitTitle}
          enableSlowAudio={enableSlowAudio}
          canShowTeacherActions={canShowTeacherActions}
          languageId={languageId}
          languageCode={languageCode}
          onClose={() => setShowMaterials(false)}
        />
      )}
    </div>
  )
}
