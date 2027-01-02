'use client'

import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Languages,
  ListChecks,
  Lock,
  MessageSquarePlus,
  Pencil,
  Plus,
  Save,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { RequestAccessModal } from '@/components/admin/AdminCollaboratorsTab'
import { CommentQuickModal } from '@/components/admin/AdminCommentsPanel'
import { useAdminConfirm } from '@/components/admin/AdminConfirmDialog'
import AdminShell from '@/components/admin/AdminShell'
import JapanLoading from '@/components/admin/JapanLoading'
import SegmentAiEditorModal from '@/components/admin/segment-ai/SegmentAiEditorModal'
import type { LanguageRow, TopicMaterialRow } from '@/components/admin/types'
import {
  buildCustomExerciseToken,
  CUSTOM_BASE_MODE_OPTIONS,
  formatExerciseLabel,
  isCustomExerciseToken,
  parseExerciseToken,
  TREE_EXERCISE_OPTIONS,
} from '@/lib/exerciseTypes'
import { SCRIPT_META, type JapaneseScript } from '@/lib/japaneseScript'
import {
  formatProficiencyLevel,
  resolveLanguageLevelOptions,
  resolveTopicLevelRank,
  type LanguageLevelOption,
} from '@/lib/levelLabels'

interface CharBankRow {
  id: string
  char: string
  romaji: string
  group: string
  script?: string
  level?: number
  isDakuten: boolean
  mnemonic: string | null
}

interface WordBankRow {
  id: string
  word: string
  romaji: string
  phonetic?: string | null
  meaningId: string
  category: string
  level?: number
  script?: string
}

interface SentenceBankRow {
  id: string
  sentence: string
  romaji: string
  phonetic?: string | null
  meaningId: string
  level: number
  script?: string
}

interface TopicDetailRow {
  id: string
  sectionId: string
  languageId: string
  title: string
  subtitle: string | null
  xpReward: number
  exerciseTypes: string[]
  language?: { id: string; code: string; name: string }
  section?: {
    id: string
    title: string
    unit?: {
      id: string
      title: string
      unitNumber: number
      themeColor: string
      level?: { id: string; code: string; name: string; sortOrder?: number }
    }
  }
  materials: TopicMaterialRow[]
}

interface PreviewDraftItem {
  key: string
  kind: 'chars' | 'words' | 'sentences'
  expression: string
  reading: string
  meaning: string
  exampleNote: string
  script?: string
  subBadge: string
}

type PreviewTab = 'pending' | 'chars' | 'words' | 'sentences' | 'installed'
type MaterialContentType = 'auto' | 'character' | 'word' | 'sentence'

function scriptMeta(script?: string) {
  const key = (script || 'hiragana') as JapaneseScript
  return SCRIPT_META[key] ?? SCRIPT_META.hiragana
}

function toggleStr(list: string[], val: string): string[] {
  return list.includes(val) ? list.filter((x) => x !== val) : [...list, val]
}

function toggleNum(list: number[], val: number): number[] {
  return list.includes(val) ? list.filter((x) => x !== val) : [...list, val]
}

interface CategorySectionGroup {
  key: string
  label: string
  items: string[]
}

function groupWordCategories(categories: string[]): CategorySectionGroup[] {
  const buckets = new Map<string, { label: string; order: number; items: string[] }>()
  const put = (key: string, label: string, order: number, item: string) => {
    const existing = buckets.get(key)
    if (existing) {
      existing.items.push(item)
    } else {
      buckets.set(key, { label, order, items: [item] })
    }
  }

  for (const cat of categories) {
    const trimmed = cat.trim()
    if (!trimmed) continue
    const babMatch = trimmed.match(/^MNN(\d+)\s+Bab\s+(\d+)/i)
    if (babMatch) {
      const book = babMatch[1]
      const babNum = Number(babMatch[2])
      const rangeStart = Math.floor((babNum - 1) / 5) * 5 + 1
      const rangeEnd = rangeStart + 4
      const pad = (n: number) => String(n).padStart(2, '0')
      const key = `mnn${book}-bab-${pad(rangeStart)}-${pad(rangeEnd)}`
      const label =
        book === '1' && rangeStart === 1
          ? 'MNN1 Introduksi & Bab 01–05'
          : `MNN${book} Bab ${pad(rangeStart)}–${pad(rangeEnd)}`
      put(key, label, Number(book) * 100 + rangeStart, trimmed)
      continue
    }
    if (/^MNN1\s+Introduksi/i.test(trimmed)) {
      put('mnn1-bab-01-05', 'MNN1 Introduksi & Bab 01–05', 101, trimmed)
      continue
    }
    const mnnOther = trimmed.match(/^MNN(\d+)\s+/i)
    if (mnnOther) {
      const book = mnnOther[1]
      put(
        `mnn${book}-lampiran`,
        `MNN${book} Lampiran & Kolom`,
        Number(book) * 100 + 90,
        trimmed,
      )
      continue
    }
    put('tematik', 'Tematik & Dasar', 1, trimmed)
  }

  return Array.from(buckets.entries())
    .sort((a, b) => a[1].order - b[1].order)
    .map(([key, val]) => ({ key, label: val.label, items: val.items }))
}

function BankPaginationBar({
  page,
  totalPages,
  total,
  limit,
  limitOptions,
  loading,
  borderCls,
  textCls,
  onPageChange,
  onLimitChange,
}: {
  page: number
  totalPages: number
  total: number
  limit: number
  limitOptions: number[]
  loading?: boolean
  borderCls: string
  textCls: string
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextLimit: number) => void
}) {
  const start = total === 0 ? 0 : (page - 1) * limit + 1
  const end = Math.min(total, page * limit)
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/5">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#584141] tabular-nums">
        <span>
          {loading
            ? 'Memuat data...'
            : `Menampilkan ${start}–${end} dari ${total.toLocaleString('id-ID')} data`}
        </span>
        <select
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value) || limitOptions[0])}
          aria-label="Jumlah data per halaman"
          className={`rounded-lg bg-white border ${borderCls} px-2 py-0.5 text-[11px] font-semibold text-[#251818] outline-none cursor-pointer`}
        >
          {limitOptions.map((n) => (
            <option key={n} value={n}>
              {n} / hal
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className={`inline-flex items-center gap-0.5 rounded-full bg-white border ${borderCls} px-2.5 py-1 text-[11px] font-semibold ${textCls} disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed`}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Sebelumnya
        </button>
        <span className="px-1.5 text-[11px] font-bold text-[#251818] tabular-nums">
          {page} / {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className={`inline-flex items-center gap-0.5 rounded-full bg-white border ${borderCls} px-2.5 py-1 text-[11px] font-semibold ${textCls} disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed`}
        >
          Berikutnya
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

export default function AdminTopicMaterialsBuilderPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const confirm = useAdminConfirm()
  const topicId = params?.id || ''

  const [loading, setLoading] = useState(true)
  const [savingBulk, setSavingBulk] = useState(false)
  const [savingManual, setSavingManual] = useState(false)
  const [topic, setTopic] = useState<TopicDetailRow | null>(null)
  const [canEditTopic, setCanEditTopic] = useState(false)
  const [aiEditorOpen, setAiEditorOpen] = useState(false)
  const [commentOpen, setCommentOpen] = useState(false)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [languages, setLanguages] = useState<LanguageRow[]>([])
  const [languageLevels, setLanguageLevels] = useState<LanguageLevelOption[]>([])

  // Bank data metadata & server-paginated lists
  const [charsBankTotal, setCharsBankTotal] = useState(0)
  const [wordsBankTotal, setWordsBankTotal] = useState(0)
  const [sentencesBankTotal, setSentencesBankTotal] = useState(0)
  const [availableScripts, setAvailableScripts] = useState<string[]>([])
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [bankWordLevels, setBankWordLevels] = useState<number[]>([])
  const [bankSentenceLevels, setBankSentenceLevels] = useState<number[]>([])

  // Paginated picker rows
  const [charPageItems, setCharPageItems] = useState<CharBankRow[]>([])
  const [charPage, setCharPage] = useState(1)
  const [charLimit, setCharLimit] = useState(24)
  const [charFilteredTotal, setCharFilteredTotal] = useState(0)
  const [charTotalPages, setCharTotalPages] = useState(1)
  const [loadingCharsPage, setLoadingCharsPage] = useState(false)
  const [charSearch, setCharSearch] = useState('')
  const [debouncedCharSearch, setDebouncedCharSearch] = useState('')

  const [wordPageItems, setWordPageItems] = useState<WordBankRow[]>([])
  const [wordPage, setWordPage] = useState(1)
  const [wordLimit, setWordLimit] = useState(24)
  const [wordFilteredTotal, setWordFilteredTotal] = useState(0)
  const [wordTotalPages, setWordTotalPages] = useState(1)
  const [loadingWordsPage, setLoadingWordsPage] = useState(false)

  const [sentencePageItems, setSentencePageItems] = useState<SentenceBankRow[]>([])
  const [sentencePage, setSentencePage] = useState(1)
  const [sentenceLimit, setSentenceLimit] = useState(20)
  const [sentenceFilteredTotal, setSentenceFilteredTotal] = useState(0)
  const [sentenceTotalPages, setSentenceTotalPages] = useState(1)
  const [loadingSentencesPage, setLoadingSentencesPage] = useState(false)

  // Bulk scope rows loaded on demand when user picks group/category/level pills
  const [scopeChars, setScopeChars] = useState<CharBankRow[]>([])
  const [scopeWords, setScopeWords] = useState<WordBankRow[]>([])
  const [scopeSentences, setScopeSentences] = useState<SentenceBankRow[]>([])
  const [loadingBulkPick, setLoadingBulkPick] = useState(false)

  // Selection sources & filters
  const [useChars, setUseChars] = useState(false)
  const [useWords, setUseWords] = useState(true)
  const [useSentences, setUseSentences] = useState(true)

  const [selectedScripts, setSelectedScripts] = useState<string[]>([])
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [selectedCharsMap, setSelectedCharsMap] = useState<Record<string, CharBankRow>>({})

  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [categorySearch, setCategorySearch] = useState('')
  const [openCategorySections, setOpenCategorySections] = useState<string[]>(['tematik'])
  const [showAllCharGroups, setShowAllCharGroups] = useState(false)
  const [selectedWordLevels, setSelectedWordLevels] = useState<number[]>([])
  const [selectedWordsMap, setSelectedWordsMap] = useState<Record<string, WordBankRow>>({})
  const [extraWordsMap, setExtraWordsMap] = useState<Record<string, WordBankRow>>({})
  const [wordSearch, setWordSearch] = useState('')
  const [debouncedWordSearch, setDebouncedWordSearch] = useState('')
  const [customWordOpen, setCustomWordOpen] = useState(false)
  const [savingCustomWord, setSavingCustomWord] = useState(false)
  const [customWordForm, setCustomWordForm] = useState({
    word: '',
    romaji: '',
    meaningId: '',
    category: 'Umum',
    level: 1,
  })

  const [selectedSentenceLevels, setSelectedSentenceLevels] = useState<number[]>([])
  const [selectedSentencesMap, setSelectedSentencesMap] = useState<Record<string, SentenceBankRow>>(
    {},
  )
  const [extraSentencesMap, setExtraSentencesMap] = useState<Record<string, SentenceBankRow>>({})
  const [sentenceSearch, setSentenceSearch] = useState('')
  const [debouncedSentenceSearch, setDebouncedSentenceSearch] = useState('')
  const [customSentenceOpen, setCustomSentenceOpen] = useState(false)
  const [savingCustomSentence, setSavingCustomSentence] = useState(false)
  const [customSentenceForm, setCustomSentenceForm] = useState({
    sentence: '',
    romaji: '',
    meaningId: '',
    level: 1,
  })

  const [customManualDrafts, setCustomManualDrafts] = useState<PreviewDraftItem[]>([])
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(() => new Set())
  const [previewTab, setPreviewTab] = useState<PreviewTab>('pending')
  const [previewQuery, setPreviewQuery] = useState('')
  const [savingExerciseTypes, setSavingExerciseTypes] = useState(false)
  const [customExOpen, setCustomExOpen] = useState(false)
  const [customExLabel, setCustomExLabel] = useState('')
  const [customExMode, setCustomExMode] = useState('type_answer')
  const [selectedInstalledIds, setSelectedInstalledIds] = useState<string[]>([])
  const [editingInstalledId, setEditingInstalledId] = useState<string | null>(null)
  const [editingInstalledForm, setEditingInstalledForm] = useState({
    expression: '',
    contentType: 'auto' as MaterialContentType,
    reading: '',
    meaning: '',
    exampleNote: '',
  })
  const [savingInstalledEdit, setSavingInstalledEdit] = useState(false)
  const [deletingBulkInstalled, setDeletingBulkInstalled] = useState(false)

  // Manual single entry
  const [manualForm, setManualForm] = useState({
    expression: '',
    contentType: 'word' as MaterialContentType,
    reading: '',
    meaning: '',
    exampleNote: '',
    audioText: '',
  })

  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null)
  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError })
    setTimeout(() => setToast(null), 3600)
  }, [])

  const loadAll = useCallback(async () => {
    if (!topicId) return
    setLoading(true)
    try {
      const [topicRes, langsRes] = await Promise.all([
        fetch(`/api/admin/section-topics?id=${encodeURIComponent(topicId)}`).then((r) => r.json()),
        fetch('/api/admin/languages').then((r) => r.json()),
      ])

      if (langsRes?.ok) {
        setLanguages(langsRes.data ?? [])
      }

      if (!topicRes?.ok || !topicRes.data) {
        notify(topicRes?.message || 'Pembahasan tidak ditemukan.', true)
        setLoading(false)
        return
      }

      const loadedTopic: TopicDetailRow = topicRes.data
      setTopic(loadedTopic)
      if (typeof topicRes.canEditTopic === 'boolean') {
        setCanEditTopic(topicRes.canEditTopic)
      }
      const rawLangCode = (loadedTopic.language?.code || 'ja').toLowerCase()
      const langCodeParam = encodeURIComponent(rawLangCode)
      const topicRank = resolveTopicLevelRank(loadedTopic.section?.unit?.level, rawLangCode)
      const maxLevelQs = topicRank < 99 ? `&maxLevel=${topicRank}` : ''

      const [charsRes, wordsRes, sentRes, levelsRes] = await Promise.all([
        fetch(`/api/admin/hiragana-chars?lang=${langCodeParam}&page=1&limit=24${maxLevelQs}`).then(
          (r) => r.json(),
        ),
        fetch(`/api/admin/hiragana-words?lang=${langCodeParam}&page=1&limit=24${maxLevelQs}`).then(
          (r) => r.json(),
        ),
        fetch(`/api/admin/sentences?lang=${langCodeParam}&page=1&limit=20${maxLevelQs}`).then(
          (r) => r.json(),
        ),
        fetch(`/api/admin/language-levels?lang=${langCodeParam}`).then((r) => r.json()),
      ])

      const charsTotal = Number(charsRes?.total ?? 0)
      const wordsTotal = Number(wordsRes?.total ?? 0)
      const sentsTotal = Number(sentRes?.total ?? 0)

      setCharsBankTotal(charsTotal)
      setWordsBankTotal(wordsTotal)
      setSentencesBankTotal(sentsTotal)

      setAvailableScripts(Array.isArray(charsRes?.scripts) ? charsRes.scripts : [])
      setAvailableGroups(Array.isArray(charsRes?.groups) ? charsRes.groups : [])
      setAvailableCategories(Array.isArray(wordsRes?.categories) ? wordsRes.categories : [])
      setBankWordLevels(Array.isArray(wordsRes?.levels) ? wordsRes.levels : [])
      setBankSentenceLevels(Array.isArray(sentRes?.levels) ? sentRes.levels : [])

      setCharPageItems(Array.isArray(charsRes?.data) ? charsRes.data : [])
      setCharFilteredTotal(charsTotal)
      setCharTotalPages(Number(charsRes?.totalPages ?? 1))

      setWordPageItems(Array.isArray(wordsRes?.data) ? wordsRes.data : [])
      setWordFilteredTotal(wordsTotal)
      setWordTotalPages(Number(wordsRes?.totalPages ?? 1))

      setSentencePageItems(Array.isArray(sentRes?.data) ? sentRes.data : [])
      setSentenceFilteredTotal(sentsTotal)
      setSentenceTotalPages(Number(sentRes?.totalPages ?? 1))

      setLanguageLevels(levelsRes?.data ?? [])

      // Smart initial source defaults matching what actually exists for this language
      const isJa = rawLangCode === 'ja'
      setUseChars(isJa && charsTotal > 0 && wordsTotal === 0 && sentsTotal === 0)
      setUseWords(wordsTotal > 0)
      setUseSentences(sentsTotal > 0)
    } catch {
      notify('Gagal memuat data pembahasan dan bank materi.', true)
    } finally {
      setLoading(false)
    }
  }, [notify, topicId])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const refreshTopicOnly = useCallback(async () => {
    if (!topicId) return
    try {
      const res = await fetch(`/api/admin/section-topics?id=${encodeURIComponent(topicId)}`).then(
        (r) => r.json(),
      )
      if (res?.ok && res.data) {
        setTopic(res.data)
      }
    } catch {
      // keep existing state cleanly
    }
  }, [topicId])

  const langCode = (topic?.language?.code || 'ja').toLowerCase()
  const isJapanese = langCode === 'ja'

  const resolvedLevelOptions = useMemo(
    () => resolveLanguageLevelOptions(langCode, languageLevels),
    [langCode, languageLevels],
  )

  const currentLevelRank = useMemo(
    () => resolveTopicLevelRank(topic?.section?.unit?.level, langCode),
    [topic, langCode],
  )

  const currentLevelCode = useMemo(() => {
    if (topic?.section?.unit?.level?.code) return topic.section.unit.level.code
    return formatProficiencyLevel(currentLevelRank, langCode, languageLevels)
  }, [topic, currentLevelRank, langCode, languageLevels])

  const allowedLevelOptions = useMemo(
    () => resolvedLevelOptions.filter((lv) => lv.sortOrder <= currentLevelRank),
    [resolvedLevelOptions, currentLevelRank],
  )

  const levelBadge = useCallback(
    (rank: number) => formatProficiencyLevel(rank, langCode, languageLevels),
    [langCode, languageLevels],
  )

  const availableWordLevels = useMemo(() => {
    const set = new Set<number>(bankWordLevels.map((lv) => Math.max(1, lv)))
    if (set.size === 0 && allowedLevelOptions.length > 0) {
      set.add(allowedLevelOptions[0].sortOrder)
    }
    return Array.from(set).sort((a, b) => a - b)
  }, [bankWordLevels, allowedLevelOptions])

  const groupedCategories = useMemo(
    () => groupWordCategories(availableCategories),
    [availableCategories],
  )

  const filteredCategoryGroups = useMemo(() => {
    const q = categorySearch.trim().toLowerCase()
    if (!q) return groupedCategories
    return groupedCategories
      .map((grp) => ({
        ...grp,
        items: grp.items.filter(
          (cat) => cat.toLowerCase().includes(q) || grp.label.toLowerCase().includes(q),
        ),
      }))
      .filter((grp) => grp.items.length > 0)
  }, [groupedCategories, categorySearch])

  const availableSentenceLevels = useMemo(() => {
    const set = new Set<number>(bankSentenceLevels.map((lv) => Math.max(1, lv)))
    if (set.size === 0 && allowedLevelOptions.length > 0) {
      set.add(allowedLevelOptions[0].sortOrder)
    }
    return Array.from(set).sort((a, b) => a - b)
  }, [bankSentenceLevels, allowedLevelOptions])

  // Debounce live search inputs before querying server
  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedCharSearch(charSearch.trim())
      setCharPage(1)
    }, 220)
    return () => clearTimeout(id)
  }, [charSearch])

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedWordSearch(wordSearch.trim())
      setWordPage(1)
    }, 220)
    return () => clearTimeout(id)
  }, [wordSearch])

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSentenceSearch(sentenceSearch.trim())
      setSentencePage(1)
    }, 220)
    return () => clearTimeout(id)
  }, [sentenceSearch])

  // Server-paginated fetch for Huruf picker
  useEffect(() => {
    if (!topic || !useChars) return
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: langCode,
      page: String(charPage),
      limit: String(charLimit),
    })
    if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
    if (selectedScripts.length > 0) params.set('scripts', selectedScripts.join(','))
    if (selectedGroups.length > 0) params.set('groups', selectedGroups.join(','))
    if (debouncedCharSearch) params.set('q', debouncedCharSearch)

    setLoadingCharsPage(true)
    fetch(`/api/admin/hiragana-chars?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.ok) return
        setCharPageItems(Array.isArray(json.data) ? json.data : [])
        setCharFilteredTotal(Number(json.total ?? 0))
        setCharTotalPages(Number(json.totalPages ?? 1))
        if (Array.isArray(json.groups)) setAvailableGroups(json.groups)
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCharsPage(false)
      })
    return () => controller.abort()
  }, [
    topic,
    useChars,
    langCode,
    charPage,
    charLimit,
    currentLevelRank,
    selectedScripts,
    selectedGroups,
    debouncedCharSearch,
  ])

  // Server-paginated fetch for Kosakata picker
  useEffect(() => {
    if (!topic || !useWords) return
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: langCode,
      page: String(wordPage),
      limit: String(wordLimit),
    })
    if (selectedCategories.length > 0) params.set('categories', selectedCategories.join(','))
    if (selectedWordLevels.length > 0) params.set('levels', selectedWordLevels.join(','))
    else if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
    if (debouncedWordSearch) params.set('q', debouncedWordSearch)

    setLoadingWordsPage(true)
    fetch(`/api/admin/hiragana-words?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.ok) return
        setWordPageItems(Array.isArray(json.data) ? json.data : [])
        setWordFilteredTotal(Number(json.total ?? 0))
        setWordTotalPages(Number(json.totalPages ?? 1))
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingWordsPage(false)
      })
    return () => controller.abort()
  }, [
    topic,
    useWords,
    langCode,
    wordPage,
    wordLimit,
    currentLevelRank,
    selectedCategories,
    selectedWordLevels,
    debouncedWordSearch,
  ])

  // Server-paginated fetch for Kalimat Baca picker
  useEffect(() => {
    if (!topic || !useSentences) return
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: langCode,
      page: String(sentencePage),
      limit: String(sentenceLimit),
    })
    if (selectedSentenceLevels.length > 0) params.set('levels', selectedSentenceLevels.join(','))
    else if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
    if (debouncedSentenceSearch) params.set('q', debouncedSentenceSearch)

    setLoadingSentencesPage(true)
    fetch(`/api/admin/sentences?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.ok) return
        setSentencePageItems(Array.isArray(json.data) ? json.data : [])
        setSentenceFilteredTotal(Number(json.total ?? 0))
        setSentenceTotalPages(Number(json.totalPages ?? 1))
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSentencesPage(false)
      })
    return () => controller.abort()
  }, [
    topic,
    useSentences,
    langCode,
    sentencePage,
    sentenceLimit,
    currentLevelRank,
    selectedSentenceLevels,
    debouncedSentenceSearch,
  ])

  const selectedCharIds = useMemo(() => Object.keys(selectedCharsMap), [selectedCharsMap])
  const selectedWordIds = useMemo(() => Object.keys(selectedWordsMap), [selectedWordsMap])
  const selectedSentenceIds = useMemo(
    () => Object.keys(selectedSentencesMap),
    [selectedSentencesMap],
  )
  const extraWordIds = useMemo(() => Object.keys(extraWordsMap), [extraWordsMap])
  const extraSentenceIds = useMemo(() => Object.keys(extraSentencesMap), [extraSentencesMap])

  // Fetch full scope rows when group/category/level pills are selected (no 100-item ceiling)
  useEffect(() => {
    if (!topic || !useChars || selectedCharIds.length > 0 || selectedGroups.length === 0) {
      setScopeChars([])
      return
    }
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: langCode,
      all: '1',
      groups: selectedGroups.join(','),
    })
    if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
    if (selectedScripts.length > 0) params.set('scripts', selectedScripts.join(','))

    fetch(`/api/admin/hiragana-chars?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (json?.ok && Array.isArray(json.data)) setScopeChars(json.data)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [topic, useChars, langCode, currentLevelRank, selectedScripts, selectedGroups, selectedCharIds.length])

  useEffect(() => {
    if (
      !topic ||
      !useWords ||
      selectedWordIds.length > 0 ||
      (selectedCategories.length === 0 && selectedWordLevels.length === 0)
    ) {
      setScopeWords([])
      return
    }
    const controller = new AbortController()
    const params = new URLSearchParams({ lang: langCode, all: '1' })
    if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
    if (selectedCategories.length > 0) params.set('categories', selectedCategories.join(','))
    if (selectedWordLevels.length > 0) params.set('levels', selectedWordLevels.join(','))

    fetch(`/api/admin/hiragana-words?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (json?.ok && Array.isArray(json.data)) setScopeWords(json.data)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [
    topic,
    useWords,
    langCode,
    currentLevelRank,
    selectedCategories,
    selectedWordLevels,
    selectedWordIds.length,
  ])

  useEffect(() => {
    if (
      !topic ||
      !useSentences ||
      selectedSentenceIds.length > 0 ||
      selectedSentenceLevels.length === 0
    ) {
      setScopeSentences([])
      return
    }
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: langCode,
      all: '1',
      levels: selectedSentenceLevels.join(','),
    })
    if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))

    fetch(`/api/admin/sentences?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (json?.ok && Array.isArray(json.data)) setScopeSentences(json.data)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [topic, useSentences, langCode, currentLevelRank, selectedSentenceLevels, selectedSentenceIds.length])

  const selectAllFilteredWords = async () => {
    if (!topic || loadingBulkPick) return
    setLoadingBulkPick(true)
    try {
      const params = new URLSearchParams({ lang: langCode, all: '1' })
      if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
      if (selectedCategories.length > 0) params.set('categories', selectedCategories.join(','))
      if (selectedWordLevels.length > 0) params.set('levels', selectedWordLevels.join(','))
      if (debouncedWordSearch) params.set('q', debouncedWordSearch)

      const json = await fetch(`/api/admin/hiragana-words?${params.toString()}`).then((r) =>
        r.json(),
      )
      if (json?.ok && Array.isArray(json.data)) {
        setSelectedWordsMap((prev) => {
          const next = { ...prev }
          for (const w of json.data as WordBankRow[]) {
            if ((w.level ?? 1) <= currentLevelRank) next[w.id] = w
          }
          return next
        })
        setPreviewTab('pending')
      }
    } catch {
      notify('Gagal memilih semua kosakata tersaring.', true)
    } finally {
      setLoadingBulkPick(false)
    }
  }

  const selectAllFilteredSentences = async () => {
    if (!topic || loadingBulkPick) return
    setLoadingBulkPick(true)
    try {
      const params = new URLSearchParams({ lang: langCode, all: '1' })
      if (currentLevelRank < 99) params.set('maxLevel', String(currentLevelRank))
      if (selectedSentenceLevels.length > 0) params.set('levels', selectedSentenceLevels.join(','))
      if (debouncedSentenceSearch) params.set('q', debouncedSentenceSearch)

      const json = await fetch(`/api/admin/sentences?${params.toString()}`).then((r) => r.json())
      if (json?.ok && Array.isArray(json.data)) {
        setSelectedSentencesMap((prev) => {
          const next = { ...prev }
          for (const s of json.data as SentenceBankRow[]) {
            if (s.level <= currentLevelRank) next[s.id] = s
          }
          return next
        })
        setPreviewTab('pending')
      }
    } catch {
      notify('Gagal memilih semua kalimat tersaring.', true)
    } finally {
      setLoadingBulkPick(false)
    }
  }

  const installedExprs = useMemo(
    () => new Set((topic?.materials ?? []).map((m) => m.expression.trim().toLowerCase())),
    [topic],
  )

  // Compute all matched preview candidates strictly within <= currentLevelRank
  const matchedChars = useMemo(() => {
    if (!useChars) return []
    if (selectedCharIds.length > 0) {
      return Object.values(selectedCharsMap).filter((c) => (c.level ?? 1) <= currentLevelRank)
    }
    return scopeChars.filter((c) => (c.level ?? 1) <= currentLevelRank)
  }, [useChars, selectedCharIds.length, selectedCharsMap, scopeChars, currentLevelRank])

  const matchedWords = useMemo(() => {
    if (!useWords) return []
    const base =
      selectedWordIds.length > 0
        ? Object.values(selectedWordsMap).filter((w) => (w.level ?? 1) <= currentLevelRank)
        : scopeWords.filter((w) => (w.level ?? 1) <= currentLevelRank)
    if (extraWordIds.length === 0) return base
    const seen = new Set(base.map((w) => w.id))
    const extras = Object.values(extraWordsMap).filter(
      (w) => !seen.has(w.id) && (w.level ?? 1) <= currentLevelRank,
    )
    return [...base, ...extras]
  }, [
    useWords,
    selectedWordIds.length,
    selectedWordsMap,
    scopeWords,
    extraWordIds.length,
    extraWordsMap,
    currentLevelRank,
  ])

  const matchedSentences = useMemo(() => {
    if (!useSentences) return []
    const base =
      selectedSentenceIds.length > 0
        ? Object.values(selectedSentencesMap).filter((s) => s.level <= currentLevelRank)
        : scopeSentences.filter((s) => s.level <= currentLevelRank)
    if (extraSentenceIds.length === 0) return base
    const seen = new Set(base.map((s) => s.id))
    const extras = Object.values(extraSentencesMap).filter(
      (s) => !seen.has(s.id) && s.level <= currentLevelRank,
    )
    return [...base, ...extras]
  }, [
    useSentences,
    selectedSentenceIds.length,
    selectedSentencesMap,
    scopeSentences,
    extraSentenceIds.length,
    extraSentencesMap,
    currentLevelRank,
  ])

  const candidateItems = useMemo(() => {
    const list: PreviewDraftItem[] = []
    const seenExpr = new Set<string>()
    const pushIfNew = (item: PreviewDraftItem) => {
      const exprKey = item.expression.trim().toLowerCase()
      if (!exprKey || seenExpr.has(exprKey) || installedExprs.has(exprKey)) return
      if (excludedKeys.has(item.key)) return
      seenExpr.add(exprKey)
      list.push(item)
    }

    for (const c of matchedChars) {
      pushIfNew({
        key: `char-${c.id}`,
        kind: 'chars',
        expression: c.char,
        reading: c.romaji,
        meaning: `${c.romaji} (${c.group})`,
        exampleNote: c.mnemonic?.trim() || `Grup ${c.group}`,
        script: c.script,
        subBadge: scriptMeta(c.script).label,
      })
    }

    for (const w of matchedWords) {
      const wLv = levelBadge(w.level ?? 1)
      pushIfNew({
        key: `word-${w.id}`,
        kind: 'words',
        expression: w.word,
        reading: (w.romaji || w.phonetic || '').trim(),
        meaning: w.meaningId,
        exampleNote: w.category ? `${wLv} • ${w.category}` : wLv,
        script: w.script,
        subBadge: w.category ? `${wLv} • ${w.category}` : wLv,
      })
    }

    for (const s of matchedSentences) {
      const sLv = levelBadge(s.level)
      pushIfNew({
        key: `sent-${s.id}`,
        kind: 'sentences',
        expression: s.sentence,
        reading: (s.romaji || s.phonetic || '').trim(),
        meaning: s.meaningId,
        exampleNote: `Kalimat ${sLv}`,
        script: s.script,
        subBadge: sLv,
      })
    }

    for (const d of customManualDrafts) {
      pushIfNew(d)
    }

    return list
  }, [
    matchedChars,
    matchedWords,
    matchedSentences,
    customManualDrafts,
    installedExprs,
    excludedKeys,
    levelBadge,
  ])

  const countByKind = useMemo(
    () => ({
      chars: candidateItems.filter((i) => i.kind === 'chars').length,
      words: candidateItems.filter((i) => i.kind === 'words').length,
      sentences: candidateItems.filter((i) => i.kind === 'sentences').length,
    }),
    [candidateItems],
  )

  const filteredPreviewCandidates = useMemo(() => {
    const q = previewQuery.trim().toLowerCase()
    const base =
      previewTab === 'pending'
        ? candidateItems
        : previewTab === 'installed'
          ? []
          : candidateItems.filter((i) => i.kind === previewTab)
    if (!q) return base
    return base.filter(
      (i) =>
        i.expression.toLowerCase().includes(q) ||
        i.reading.toLowerCase().includes(q) ||
        i.meaning.toLowerCase().includes(q) ||
        i.subBadge.toLowerCase().includes(q),
    )
  }, [candidateItems, previewTab, previewQuery])

  const filteredInstalled = useMemo(() => {
    const q = previewQuery.trim().toLowerCase()
    const list = topic?.materials ?? []
    if (!q) return list
    return list.filter(
      (m) =>
        m.expression.toLowerCase().includes(q) ||
        (m.reading || '').toLowerCase().includes(q) ||
        m.meaning.toLowerCase().includes(q),
    )
  }, [topic, previewQuery])

  const saveBulkSelected = async () => {
    if (!topic || candidateItems.length === 0) return
    setSavingBulk(true)
    try {
      const res = await fetch('/api/admin/topic-materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: topic.id,
          items: candidateItems.map((it) => ({
            expression: it.expression,
            reading: it.reading || null,
            meaning: it.meaning,
            exampleNote: it.exampleNote || null,
            audioText: it.expression,
            contentType:
              it.kind === 'chars'
                ? 'character'
                : it.kind === 'sentences'
                  ? 'sentence'
                  : 'word',
            isActive: true,
          })),
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        notify(
          `${json.createdCount ?? candidateItems.length} materi berhasil ditambahkan ke pembahasan.${
            json.skippedCount > 0 ? ` (${json.skippedCount} duplikat dilewati)` : ''
          }`,
        )
        setSelectedGroups([])
        setSelectedCharsMap({})
        setSelectedCategories([])
        setSelectedWordLevels([])
        setSelectedWordsMap({})
        setExtraWordsMap({})
        setSelectedSentenceLevels([])
        setSelectedSentencesMap({})
        setExtraSentencesMap({})
        setCustomManualDrafts([])
        setExcludedKeys(new Set())
        setPreviewTab('installed')
        await refreshTopicOnly()
      } else {
        notify(json.message || 'Gagal menyimpan materi terpilih.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSavingBulk(false)
    }
  }

  const createCustomWordInline = async () => {
    const word = customWordForm.word.trim()
    const meaningId = customWordForm.meaningId.trim()
    if (!word || !meaningId) {
      notify('Kata dan arti Indonesia wajib diisi.', true)
      return
    }
    const targetLevel = Math.min(currentLevelRank, Math.max(1, Number(customWordForm.level) || 1))
    setSavingCustomWord(true)
    try {
      const res = await fetch(`/api/admin/hiragana-words?lang=${encodeURIComponent(langCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word,
          romaji: customWordForm.romaji.trim() || word.toLowerCase(),
          meaningId,
          category: customWordForm.category.trim() || selectedCategories[0] || 'Umum',
          level: targetLevel,
          order: wordsBankTotal + 1,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok && json.data) {
        const created: WordBankRow = json.data
        setWordsBankTotal((prev) => prev + 1)
        setWordPageItems((prev) => [created, ...prev])
        if (created.category && !availableCategories.includes(created.category)) {
          setAvailableCategories((prev) => [...prev, created.category].sort())
        }
        setUseWords(true)
        setSelectedWordsMap((prev) =>
          Object.keys(prev).length > 0 ? { ...prev, [created.id]: created } : prev,
        )
        setExtraWordsMap((prev) => ({ ...prev, [created.id]: created }))
        setCustomWordForm((prev) => ({ ...prev, word: '', romaji: '', meaningId: '' }))
        setPreviewTab('pending')
        notify(`Kata "${created.word}" dibuat & ditambahkan ke pilihan (pilihan lama tetap aman).`)
      } else {
        notify(json.message || 'Gagal menambahkan kata custom.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSavingCustomWord(false)
    }
  }

  const createCustomSentenceInline = async () => {
    const sentence = customSentenceForm.sentence.trim()
    const meaningId = customSentenceForm.meaningId.trim()
    if (!sentence || !meaningId) {
      notify('Kalimat dan arti Indonesia wajib diisi.', true)
      return
    }
    const targetLevel = Math.min(currentLevelRank, Math.max(1, Number(customSentenceForm.level) || 1))
    setSavingCustomSentence(true)
    try {
      const res = await fetch(`/api/admin/sentences?lang=${encodeURIComponent(langCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence,
          romaji: customSentenceForm.romaji.trim() || sentence,
          meaningId,
          level: targetLevel,
          order: sentencesBankTotal + 1,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok && json.data) {
        const created: SentenceBankRow = json.data
        setSentencesBankTotal((prev) => prev + 1)
        setSentencePageItems((prev) => [created, ...prev])
        setUseSentences(true)
        setSelectedSentencesMap((prev) =>
          Object.keys(prev).length > 0 ? { ...prev, [created.id]: created } : prev,
        )
        setExtraSentencesMap((prev) => ({ ...prev, [created.id]: created }))
        setCustomSentenceForm((prev) => ({ ...prev, sentence: '', romaji: '', meaningId: '' }))
        setPreviewTab('pending')
        notify(`Kalimat "${created.sentence}" dibuat & ditambahkan ke pilihan.`)
      } else {
        notify(json.message || 'Gagal menambahkan kalimat custom.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSavingCustomSentence(false)
    }
  }

  const queueManualDraftToPreview = () => {
    const expression = manualForm.expression.trim()
    const meaning = manualForm.meaning.trim()
    if (!expression || !meaning) {
      notify('Ungkapan/kalimat dan arti wajib diisi.', true)
      return
    }
    setCustomManualDrafts((prev) => [
      ...prev,
      {
        key: `manual-${Date.now()}-${prev.length}`,
        kind:
          manualForm.contentType === 'character'
            ? 'chars'
            : manualForm.contentType === 'sentence'
              ? 'sentences'
              : 'words',
        expression,
        reading: manualForm.reading.trim(),
        meaning,
        exampleNote: manualForm.exampleNote.trim(),
        subBadge: 'Custom',
      },
    ])
    setManualForm({
      expression: '',
      contentType: 'word',
      reading: '',
      meaning: '',
      exampleNote: '',
      audioText: '',
    })
    setPreviewTab('pending')
    notify(`"${expression}" masuk ke pratinjau tanpa menghapus pilihan lain.`)
  }

  const saveManualItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topic || !manualForm.expression.trim() || !manualForm.meaning.trim()) {
      notify('Ungkapan/kalimat dan arti wajib diisi.', true)
      return
    }
    setSavingManual(true)
    try {
      const res = await fetch('/api/admin/topic-materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: topic.id,
          expression: manualForm.expression.trim(),
          contentType: manualForm.contentType,
          reading: manualForm.reading.trim() || null,
          meaning: manualForm.meaning.trim(),
          exampleNote: manualForm.exampleNote.trim() || null,
          audioText: manualForm.audioText.trim() || manualForm.expression.trim(),
          isActive: true,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        notify(`"${manualForm.expression.trim()}" disimpan ke pembahasan (pilihan lain tetap aman).`)
        setManualForm({
          expression: '',
          contentType: 'word',
          reading: '',
          meaning: '',
          exampleNote: '',
          audioText: '',
        })
        await refreshTopicOnly()
      } else {
        notify(json.message || 'Gagal menambah materi manual.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSavingManual(false)
    }
  }

  const deleteInstalledMaterial = async (row: TopicMaterialRow) => {
    const ok = await confirm({
      title: 'Hapus Materi Terpasang',
      message: `Hapus "${row.expression}" dari pembahasan ini?`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/admin/topic-materials?id=${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
    })
    const json = await res.json()
    if (res.ok && json.ok) {
      setSelectedInstalledIds((prev) => prev.filter((id) => id !== row.id))
      notify('Materi dihapus dari pembahasan.')
      await refreshTopicOnly()
    } else {
      notify(json.message || 'Gagal menghapus materi.', true)
    }
  }

  const bulkDeleteInstalled = async (ids: string[], label: string) => {
    if (ids.length === 0) return
    const ok = await confirm({
      title: 'Hapus Materi Massal',
      message: `${label} (${ids.length} materi)?`,
      confirmLabel: `Ya, Hapus ${ids.length}`,
      tone: 'danger',
    })
    if (!ok) return
    setDeletingBulkInstalled(true)
    try {
      const res = await fetch('/api/admin/topic-materials', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        setSelectedInstalledIds([])
        notify(`${json.deletedCount ?? ids.length} materi terpasang dihapus.`)
        await refreshTopicOnly()
      } else {
        notify(json.message || 'Gagal menghapus materi terpilih.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setDeletingBulkInstalled(false)
    }
  }

  const saveInstalledEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingInstalledId || !editingInstalledForm.expression.trim() || !editingInstalledForm.meaning.trim()) {
      notify('Ungkapan dan arti Indonesia wajib diisi.', true)
      return
    }
    setSavingInstalledEdit(true)
    try {
      const res = await fetch('/api/admin/topic-materials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingInstalledId,
          expression: editingInstalledForm.expression.trim(),
          contentType: editingInstalledForm.contentType,
          reading: editingInstalledForm.reading.trim() || null,
          meaning: editingInstalledForm.meaning.trim(),
          exampleNote: editingInstalledForm.exampleNote.trim() || null,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        setEditingInstalledId(null)
        notify('Materi terpasang diperbarui.')
        await refreshTopicOnly()
      } else {
        notify(json.message || 'Gagal memperbarui materi.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSavingInstalledEdit(false)
    }
  }

  const saveTopicExerciseTypes = async (nextTypes: string[], toastMsg: string) => {
    if (!topic) return
    setSavingExerciseTypes(true)
    try {
      const res = await fetch('/api/admin/section-topics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: topic.id, exerciseTypes: nextTypes }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        const updatedTypes: string[] = json.data?.exerciseTypes ?? nextTypes
        setTopic((prev) => (prev ? { ...prev, exerciseTypes: updatedTypes } : prev))
        notify(toastMsg)
      } else {
        notify(json.message || 'Gagal menyimpan jenis latihan.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setSavingExerciseTypes(false)
    }
  }

  const toggleTopicExercise = async (key: string) => {
    if (!topic || savingExerciseTypes) return
    const current = topic.exerciseTypes ?? []
    const exists = current.some((k) => k.toLowerCase() === key.toLowerCase())
    if (exists && current.length === 1) {
      notify('Minimal harus aktif 1 jenis latihan.', true)
      return
    }
    const next = exists
      ? current.filter((k) => k.toLowerCase() !== key.toLowerCase())
      : [...current, key]
    await saveTopicExerciseTypes(next, 'Jenis latihan pembahasan diperbarui.')
  }

  const addCustomExerciseInline = async () => {
    if (!topic || savingExerciseTypes) return
    const token = buildCustomExerciseToken(customExMode, customExLabel)
    if (!token) {
      notify('Nama jenis custom wajib diisi.', true)
      return
    }
    const current = topic.exerciseTypes ?? []
    if (current.some((k) => k.toLowerCase() === token.toLowerCase())) {
      notify('Jenis custom ini sudah ada.', true)
      return
    }
    const next = [...current, token]
    setCustomExLabel('')
    setCustomExOpen(false)
    await saveTopicExerciseTypes(next, `Jenis custom "${formatExerciseLabel(token)}" ditambahkan.`)
  }

  const backHref = useMemo(() => {
    const unitId = topic?.section?.unit?.id
    const sectionId = topic?.section?.id || topic?.sectionId
    if (unitId) {
      const params = new URLSearchParams()
      if (sectionId) params.set('sectionId', sectionId)
      if (topic?.id) params.set('topicId', topic.id)
      const qs = params.toString()
      return `/admin/materials/${encodeURIComponent(unitId)}${qs ? `?${qs}` : ''}`
    }
    const params = new URLSearchParams({
      tab: 'units',
      lang: langCode,
    })
    if (topic?.section?.unit?.level?.id) params.set('levelId', topic.section.unit.level.id)
    return `/admin?${params.toString()}`
  }, [langCode, topic])

  return (
    <AdminShell
      activeTab="units"
      backHref={backHref}
      backLabel="Kembali ke Detail Materi Unit"
      title={topic ? `Tambah Materi • ${topic.title}` : 'Tambah Materi Pembahasan'}
      subtitle={
        topic?.section?.unit
          ? `${topic.section.unit.level?.code ?? ''} • ${topic.section.unit.title} › ${topic.section.title}`
          : 'Pilih kata, huruf, atau kalimat secara kelompok, level, atau satu per satu dengan pratinjau langsung.'
      }
      languages={languages}
      selectedLang={langCode}
      onSelectLang={(code) => router.push(`/admin?tab=units&lang=${encodeURIComponent(code)}`)}
      onSelectTab={(nextTab) => router.push(`/admin?tab=${nextTab}&lang=${encodeURIComponent(langCode)}`)}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe4e2]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Detail Materi
          </Link>
          {canEditTopic && topic && (
            <button
              type="button"
              onClick={() => setAiEditorOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004a47] cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              Bantu Edit dengan AI
            </button>
          )}
          {canEditTopic && candidateItems.length > 0 && (
            <button
              type="button"
              disabled={savingBulk}
              onClick={() => void saveBulkSelected()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savingBulk
                ? 'Menyimpan...'
                : `Simpan ${candidateItems.length} Materi Terpilih`}
            </button>
          )}
        </div>
      }
    >
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-2xl px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.isError ? 'bg-red-700 text-white' : 'bg-[#004441] text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white p-12 shadow-sm">
          <JapanLoading message="Memuat bank huruf, kata, dan kalimat..." />
        </div>
      ) : !topic ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm space-y-3">
          <p className="text-sm font-bold text-[#251818]">Pembahasan tidak ditemukan.</p>
          <Link
            href="/admin?tab=units"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Detail Materi
          </Link>
        </div>
      ) : !canEditTopic ? (
        <div className="space-y-5">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              <strong>Mode Lihat Saja</strong> — Anda tidak memiliki izin edit pada pembahasan ini.
              Anda tetap dapat memblok teks untuk memberi catatan atau meminta akses edit.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRequestAccessOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
              >
                Minta Akses Edit
              </button>
              <button
                type="button"
                onClick={() => setCommentOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#7d061d] border border-amber-200 hover:bg-[#fff0ef] cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Beri Komentar / Saran
              </button>
            </div>
          </div>

          <section className="rounded-3xl bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-[#251818]">Jenis Latihan Aktif</h2>
            <div className="flex flex-wrap gap-1.5">
              {(topic.exerciseTypes ?? []).map((key) => (
                <span
                  key={key}
                  className="rounded-full bg-[#faf3f4] px-3 py-1 text-xs font-semibold text-[#584141]"
                >
                  {formatExerciseLabel(key)}
                </span>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-[#251818]">
              Materi Terpasang ({topic.materials.length})
            </h2>
            {topic.materials.length === 0 ? (
              <p className="text-xs text-[#584141]">Belum ada materi pada pembahasan ini.</p>
            ) : (
              <div className="divide-y divide-[#f3e5e7]">
                {topic.materials.map((m, idx) => (
                  <div key={m.id} className="py-3 space-y-0.5">
                    <p className="text-sm font-bold text-[#251818]">
                      {idx + 1}. {m.expression}{' '}
                      {m.reading && (
                        <span className="text-xs font-semibold text-[#7d061d]">({m.reading})</span>
                      )}
                    </p>
                    <p className="text-xs text-[#584141]">{m.meaning}</p>
                    {m.exampleNote && (
                      <p className="text-[11px] text-[#8c7170]">{m.exampleNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <CommentQuickModal
            open={commentOpen}
            onClose={() => setCommentOpen(false)}
            languageId={topic.language?.id ?? topic.languageId}
            langCode={langCode}
            targetType="topic"
            targetId={topic.id}
            targetLabel={topic.title}
            onNotify={notify}
          />
          <RequestAccessModal
            open={requestAccessOpen}
            onClose={() => setRequestAccessOpen(false)}
            languageId={topic.language?.id ?? topic.languageId}
            langCode={langCode}
            languageName={topic.language?.name ?? langCode.toUpperCase()}
            defaultScope="topic"
            defaultTargetId={topic.id}
            defaultTargetLabel={topic.title}
            onNotify={notify}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Kolom Kiri (7 cols): Sumber & Cakupan Bank Data + Form Manual */}
          <div className="lg:col-span-7 space-y-5">
            {/* Pengaturan Jenis Latihan & Custom Jenis Pembahasan */}
            <section className="rounded-3xl bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#251818]">
                    Jenis Latihan di Pembahasan Ini
                  </h2>
                  <p className="text-[11px] text-[#584141]">
                    Pilih mode latihan standar atau buat jenis custom khusus untuk materi di pembahasan ini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomExOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#004441]/30 bg-[#eef7f6] px-3 py-1 text-[11px] font-semibold text-[#004441] hover:bg-[#d8eeec] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Jenis Custom
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {TREE_EXERCISE_OPTIONS.map((opt) => {
                  const active = (topic.exerciseTypes ?? []).includes(opt.key)
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={savingExerciseTypes}
                      onClick={() => void toggleTopicExercise(opt.key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-[#7d061d] text-white'
                          : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
                {(topic.exerciseTypes ?? []).filter(isCustomExerciseToken).map((tok) => {
                  const parsed = parseExerciseToken(tok)
                  return (
                    <button
                      key={tok}
                      type="button"
                      disabled={savingExerciseTypes}
                      title={`Mode: ${formatExerciseLabel(parsed.baseMode)} (klik untuk hapus)`}
                      onClick={() => void toggleTopicExercise(tok)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005e5a] cursor-pointer disabled:opacity-60"
                    >
                      <span>{parsed.label}</span>
                      <X className="w-3 h-3 opacity-80" />
                    </button>
                  )
                })}
              </div>

              {customExOpen && (
                <div className="rounded-2xl bg-[#faf3f4] p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-[#004441]">
                    Tambah Jenis Custom (Tanpa Reload Halaman)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={customExLabel}
                      onChange={(e) => setCustomExLabel(e.target.value)}
                      placeholder="Nama custom (mis. Dikte Romaji / Tebak Arti)"
                      className="flex-1 min-w-[180px] rounded-xl bg-white px-3 py-1.5 text-xs outline-none border border-[#dfbfbe]/60"
                    />
                    <select
                      value={customExMode}
                      onChange={(e) => setCustomExMode(e.target.value)}
                      className="rounded-xl bg-white px-3 py-1.5 text-xs outline-none border border-[#dfbfbe]/60"
                    >
                      {CUSTOM_BASE_MODE_OPTIONS.map((m) => (
                        <option key={m.key} value={m.key}>
                          Mode: {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={savingExerciseTypes}
                      onClick={() => void addCustomExerciseInline()}
                      className="rounded-xl bg-[#004441] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#005e5a] cursor-pointer disabled:opacity-50"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-3xl bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-[#251818]">
                      1. Pilih dari Bank Data Terdaftar
                    </h2>
                    {currentLevelRank < 99 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d]">
                        <Lock className="w-3 h-3" />
                        Batas Materi: {currentLevelCode}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#584141]">
                    Pilih berdasarkan level materi ({currentLevelCode}), kelompok huruf, atau kategori kosakata. Level di atas {currentLevelCode} otomatis terkunci.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const hasChars = charsBankTotal > 0
                    const hasWords = wordsBankTotal > 0
                    const hasSents = sentencesBankTotal > 0
                    const allowedLevels = availableSentenceLevels.filter(
                      (lv) => lv <= currentLevelRank,
                    )
                    const allowedWordLv = availableWordLevels.filter((lv) => lv <= currentLevelRank)
                    setUseChars(hasChars)
                    setUseWords(hasWords)
                    setUseSentences(hasSents)
                    setSelectedGroups(hasChars ? availableGroups : [])
                    setSelectedCategories(hasWords ? availableCategories : [])
                    setSelectedWordLevels(hasWords ? allowedWordLv : [])
                    setSelectedSentenceLevels(hasSents ? allowedLevels : [])
                    setSelectedCharsMap({})
                    setSelectedWordsMap({})
                    setSelectedSentencesMap({})
                    setCharPage(1)
                    setWordPage(1)
                    setSentencePage(1)
                    setExcludedKeys(new Set())
                    setPreviewTab('pending')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-1.5 text-xs font-semibold text-[#7d061d] hover:bg-[#ffe4e2] cursor-pointer"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  Pilih Semua (Select All)
                </button>
              </div>

              {/* Toggle sumber */}
              <div className="flex flex-wrap gap-2">
                {charsBankTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseChars((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer tabular-nums ${
                      useChars
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    }`}
                  >
                    {useChars && <Check className="w-3.5 h-3.5" />}
                    Huruf ({charsBankTotal.toLocaleString('id-ID')})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setUseWords((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer tabular-nums ${
                    useWords
                      ? 'bg-[#004441] text-white'
                      : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                  }`}
                >
                  {useWords && <Check className="w-3.5 h-3.5" />}
                  Kosakata ({wordsBankTotal.toLocaleString('id-ID')})
                </button>
                <button
                  type="button"
                  onClick={() => setUseSentences((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer tabular-nums ${
                    useSentences
                      ? 'bg-[#6d28d9] text-white'
                      : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                  }`}
                >
                  {useSentences && <Check className="w-3.5 h-3.5" />}
                  Kalimat Baca ({sentencesBankTotal.toLocaleString('id-ID')})
                </button>
              </div>

              {/* Cakupan Huruf */}
              {useChars && charsBankTotal > 0 && (
                <div className="rounded-2xl bg-[#fff8f8] border border-[#dfbfbe]/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#251818]">
                      Cakupan Huruf ({selectedGroups.length} grup dipilih • {matchedChars.length} cocok)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGroups(availableGroups)
                          setSelectedCharsMap({})
                          setCharPage(1)
                          setExcludedKeys(new Set())
                        }}
                        className="text-[11px] font-semibold text-[#7d061d] hover:underline cursor-pointer"
                      >
                        Pilih Semua Grup
                      </button>
                      {(selectedGroups.length > 0 || selectedCharIds.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedGroups([])
                            setSelectedCharsMap({})
                            setCharPage(1)
                          }}
                          className="text-[11px] font-semibold text-[#584141] hover:underline cursor-pointer"
                        >
                          Kosongkan
                        </button>
                      )}
                    </div>
                  </div>
                  {isJapanese && availableScripts.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#584141] mr-1">
                        Aksara:
                      </span>
                      {availableScripts.map((sc) => {
                        const active = selectedScripts.includes(sc)
                        const meta = scriptMeta(sc)
                        return (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => {
                              setSelectedScripts(toggleStr(selectedScripts, sc))
                              setCharPage(1)
                            }}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                              active
                                ? 'bg-[#7d061d] text-white'
                                : 'bg-white text-[#584141] hover:bg-[#fff0ef]'
                            }`}
                          >
                            {meta.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(showAllCharGroups ? availableGroups : availableGroups.slice(0, 10)).map(
                        (g) => {
                          const active = selectedGroups.includes(g)
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => {
                                setSelectedCharsMap({})
                                setSelectedGroups(toggleStr(selectedGroups, g))
                                setCharPage(1)
                                setPreviewTab('pending')
                              }}
                              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                                active
                                  ? 'bg-[#7d061d] text-white border-[#7d061d]'
                                  : 'bg-white text-[#251818] border-[#dfbfbe]/70 hover:bg-[#fff0ef]'
                              }`}
                            >
                              {g}
                            </button>
                          )
                        },
                      )}
                    </div>
                    {availableGroups.length > 10 && (
                      <button
                        type="button"
                        onClick={() => setShowAllCharGroups((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7d061d] hover:underline cursor-pointer"
                      >
                        {showAllCharGroups
                          ? 'Tampilkan lebih ringkas'
                          : `Lihat semua grup (${availableGroups.length})`}
                      </button>
                    )}
                  </div>

                  <details className="pt-1">
                    <summary className="text-xs font-semibold text-[#7d061d] cursor-pointer select-none">
                      Pilih huruf spesifik ({selectedCharIds.length} dipilih • {charFilteredTotal.toLocaleString('id-ID')} tersedia)
                    </summary>
                    <div className="pt-2.5 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="w-3.5 h-3.5 text-[#8f7477] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            value={charSearch}
                            onChange={(e) => setCharSearch(e.target.value)}
                            placeholder="Cari huruf, romaji, grup..."
                            className="w-full rounded-xl bg-white pl-8 pr-3 py-1.5 text-xs outline-none border border-[#dfbfbe]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCharsMap((prev) => {
                              const next = { ...prev }
                              for (const c of charPageItems) {
                                if ((c.level ?? 1) <= currentLevelRank) next[c.id] = c
                              }
                              return next
                            })
                            setPreviewTab('pending')
                          }}
                          className="rounded-full bg-white border border-[#dfbfbe] px-3 py-1.5 text-[11px] font-semibold text-[#7d061d] cursor-pointer"
                        >
                          Pilih Halaman Ini ({charPageItems.length})
                        </button>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                        {charPageItems.map((c) => {
                          const active = Boolean(selectedCharsMap[c.id])
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedCharsMap((prev) => {
                                  const next = { ...prev }
                                  if (next[c.id]) delete next[c.id]
                                  else next[c.id] = c
                                  return next
                                })
                                setPreviewTab('pending')
                              }}
                              className={`rounded-xl px-2 py-1.5 text-center border text-xs cursor-pointer ${
                                active
                                  ? 'bg-[#7d061d] text-white border-[#7d061d]'
                                  : 'bg-white text-[#251818] border-[#dfbfbe]/70'
                              }`}
                            >
                              <p className="font-bold font-jp-serif text-sm">{c.char}</p>
                              <p className={`text-[10px] ${active ? 'text-white/85' : 'text-[#584141]'}`}>
                                {c.romaji}
                              </p>
                            </button>
                          )
                        })}
                        {!loadingCharsPage && charPageItems.length === 0 && (
                          <p className="col-span-full text-center text-xs text-[#584141] py-3">
                            Tidak ada huruf yang cocok dengan filter ini.
                          </p>
                        )}
                      </div>
                      <BankPaginationBar
                        page={charPage}
                        totalPages={charTotalPages}
                        total={charFilteredTotal}
                        limit={charLimit}
                        limitOptions={[12, 24, 48]}
                        loading={loadingCharsPage}
                        borderCls="border-[#dfbfbe]"
                        textCls="text-[#7d061d]"
                        onPageChange={setCharPage}
                        onLimitChange={(next) => {
                          setCharLimit(next)
                          setCharPage(1)
                        }}
                      />
                    </div>
                  </details>
                </div>
              )}

              {/* Cakupan Kosakata */}
              {useWords && (
                <div className="rounded-2xl bg-[#004441]/5 border border-[#004441]/20 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#251818]">
                      Cakupan Kosakata ({selectedCategories.length} kategori • {matchedWords.length} kata cocok)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategories(availableCategories)
                          setSelectedWordLevels(
                            availableWordLevels.filter((lv) => lv <= currentLevelRank),
                          )
                          setSelectedWordsMap({})
                          setWordPage(1)
                          setExcludedKeys(new Set())
                          setPreviewTab('pending')
                        }}
                        className="text-[11px] font-semibold text-[#004441] hover:underline cursor-pointer"
                      >
                        Pilih Semua Kategori
                      </button>
                      {(selectedCategories.length > 0 ||
                        selectedWordLevels.length > 0 ||
                        selectedWordIds.length > 0 ||
                        extraWordIds.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategories([])
                            setSelectedWordLevels([])
                            setSelectedWordsMap({})
                            setExtraWordsMap({})
                            setWordPage(1)
                          }}
                          className="text-[11px] font-semibold text-[#584141] hover:underline cursor-pointer"
                        >
                          Kosongkan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCustomWordForm((prev) => ({
                            ...prev,
                            category: selectedCategories[0] || availableCategories[0] || 'Umum',
                            level: Math.min(currentLevelRank, prev.level || 1),
                          }))
                          setCustomWordOpen((v) => !v)
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#005e5a] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Kata Custom
                      </button>
                    </div>
                  </div>

                  {/* Filter Level Kosakata (N5, N4 / A1, A2...) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#584141] mr-1">
                      Level:
                    </span>
                    {availableWordLevels.map((lv) => {
                      const locked = lv > currentLevelRank
                      const active = selectedWordLevels.includes(lv)
                      const label = levelBadge(lv)
                      return (
                        <button
                          key={lv}
                          type="button"
                          disabled={locked}
                          title={
                            locked
                              ? `Level ${label} lebih tinggi dari materi ${currentLevelCode}`
                              : `Pilih kosakata level ${label}`
                          }
                          onClick={() => {
                            if (locked) return
                            setSelectedWordsMap({})
                            setSelectedWordLevels(toggleNum(selectedWordLevels, lv))
                            setWordPage(1)
                            setPreviewTab('pending')
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition ${
                            locked
                              ? 'bg-[#f4efef] text-[#8f7477] border-[#e5d9d9] cursor-not-allowed opacity-70'
                              : active
                                ? 'bg-[#004441] text-white border-[#004441] cursor-pointer'
                                : 'bg-white text-[#004441] border-[#cde0df] hover:bg-[#eef7f6] cursor-pointer'
                          }`}
                        >
                          {locked && <Lock className="w-2.5 h-2.5" />}
                          {label}
                        </button>
                      )
                    })}
                  </div>

                  {customWordOpen && (
                    <div className="rounded-xl bg-white border border-[#cde0df] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#004441]">
                          Buat Kata Custom (Tanpa Reload Halaman)
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomWordOpen(false)}
                          className="text-[11px] text-[#584141] hover:text-[#251818] cursor-pointer"
                        >
                          Tutup
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input
                          value={customWordForm.word}
                          onChange={(e) =>
                            setCustomWordForm({ ...customWordForm, word: e.target.value })
                          }
                          placeholder={isJapanese ? 'Kata * (mis. カバン)' : 'Kata *'}
                          className="rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#004441]/20"
                        />
                        <input
                          value={customWordForm.romaji}
                          onChange={(e) =>
                            setCustomWordForm({ ...customWordForm, romaji: e.target.value })
                          }
                          placeholder={isJapanese ? 'Romaji (kaban)' : 'Pelafalan'}
                          className="rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#004441]/20"
                        />
                        <input
                          value={customWordForm.meaningId}
                          onChange={(e) =>
                            setCustomWordForm({ ...customWordForm, meaningId: e.target.value })
                          }
                          placeholder="Arti Indonesia * (Tas)"
                          className="rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#004441]/20"
                        />
                        <div className="flex gap-1.5">
                          <input
                            list="topic-word-cats"
                            value={customWordForm.category}
                            onChange={(e) =>
                              setCustomWordForm({ ...customWordForm, category: e.target.value })
                            }
                            placeholder="Kategori"
                            className="w-full rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#004441]/20"
                          />
                          <datalist id="topic-word-cats">
                            {availableCategories.map((c) => (
                              <option key={c} value={c} />
                            ))}
                          </datalist>
                        </div>
                        <div className="flex gap-1.5">
                          <select
                            value={Math.min(currentLevelRank, customWordForm.level)}
                            onChange={(e) =>
                              setCustomWordForm({
                                ...customWordForm,
                                level: Number(e.target.value) || 1,
                              })
                            }
                            className="rounded-lg bg-[#faf3f4] px-2 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#004441]/20"
                          >
                            {allowedLevelOptions.map((lv) => (
                              <option key={lv.sortOrder} value={lv.sortOrder}>
                                {lv.code}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={savingCustomWord}
                            onClick={() => void createCustomWordInline()}
                            className="flex-1 shrink-0 rounded-lg bg-[#004441] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer"
                          >
                            {savingCustomWord ? '...' : '+ Tambah'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Kategori dikelompokkan per bagian (collapsible accordion) */}
                  <div className="space-y-2.5">
                    {groupedCategories.length > 1 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="w-3.5 h-3.5 text-[#8f7477] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            value={categorySearch}
                            onChange={(e) => setCategorySearch(e.target.value)}
                            placeholder="Cari bagian / kategori (mis. Bab 12, Lampiran, Makanan)..."
                            className="w-full rounded-xl bg-white pl-8 pr-7 py-1.5 text-xs outline-none border border-[#cde0df]"
                          />
                          {categorySearch && (
                            <button
                              type="button"
                              aria-label="Hapus pencarian kategori"
                              onClick={() => setCategorySearch('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8f7477] hover:text-[#251818] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const allKeys = groupedCategories.map((g) => g.key)
                            const allOpen = allKeys.every((k) => openCategorySections.includes(k))
                            setOpenCategorySections(allOpen ? [] : allKeys)
                          }}
                          className="rounded-full bg-white border border-[#cde0df] px-3 py-1.5 text-[11px] font-semibold text-[#004441] hover:bg-[#eef7f6] cursor-pointer shrink-0"
                        >
                          {groupedCategories.every((g) => openCategorySections.includes(g.key))
                            ? 'Tutup Semua Bagian'
                            : 'Buka Semua Bagian'}
                        </button>
                      </div>
                    )}

                    {selectedCategories.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/80 border border-[#cde0df] px-2.5 py-2">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#004441] mr-0.5">
                          Dipilih ({selectedCategories.length}):
                        </span>
                        {selectedCategories.slice(0, 8).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setSelectedWordsMap({})
                              setSelectedCategories(toggleStr(selectedCategories, cat))
                              setWordPage(1)
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#004441] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#005e5a] cursor-pointer"
                          >
                            <span>{cat}</span>
                            <X className="w-3 h-3 opacity-80" />
                          </button>
                        ))}
                        {selectedCategories.length > 8 && (
                          <span className="text-[11px] font-semibold text-[#004441] px-1">
                            +{selectedCategories.length - 8} lainnya
                          </span>
                        )}
                      </div>
                    )}

                    {filteredCategoryGroups.length === 0 ? (
                      <p className="text-xs text-[#584141] py-2 text-center">
                        Tidak ada bagian/kategori yang cocok dengan &quot;{categorySearch}&quot;.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {filteredCategoryGroups.map((grp) => {
                          const isSearching = categorySearch.trim().length > 0
                          const isOpen = isSearching || openCategorySections.includes(grp.key)
                          const selectedInGroup = grp.items.filter((c) =>
                            selectedCategories.includes(c),
                          ).length
                          const allSelectedInGroup =
                            grp.items.length > 0 && selectedInGroup === grp.items.length
                          return (
                            <div
                              key={grp.key}
                              className="rounded-xl bg-white/90 border border-[#cde0df]/90 overflow-hidden"
                            >
                              <div className="flex items-center justify-between gap-2 px-3 py-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenCategorySections((prev) => toggleStr(prev, grp.key))
                                  }
                                  className="flex flex-1 min-w-0 items-center gap-2 text-left cursor-pointer"
                                >
                                  {isOpen ? (
                                    <ChevronDown className="w-4 h-4 text-[#004441] shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-[#004441] shrink-0" />
                                  )}
                                  <span className="text-xs font-bold text-[#251818] truncate">
                                    {grp.label}
                                  </span>
                                  <span className="shrink-0 rounded-full bg-[#eef7f6] px-2 py-0.5 text-[10px] font-semibold text-[#004441] tabular-nums">
                                    {grp.items.length} kategori
                                  </span>
                                  {selectedInGroup > 0 && (
                                    <span className="shrink-0 rounded-full bg-[#004441] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                                      {selectedInGroup} dipilih
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedWordsMap({})
                                    setSelectedCategories((prev) => {
                                      if (allSelectedInGroup) {
                                        return prev.filter((c) => !grp.items.includes(c))
                                      }
                                      return Array.from(new Set([...prev, ...grp.items]))
                                    })
                                    setWordPage(1)
                                    setPreviewTab('pending')
                                  }}
                                  className="shrink-0 text-[11px] font-semibold text-[#004441] hover:underline cursor-pointer"
                                >
                                  {allSelectedInGroup ? 'Batal Bagian' : 'Pilih Bagian'}
                                </button>
                              </div>
                              {isOpen && (
                                <div className="flex flex-wrap gap-1.5 px-3 pb-3 pt-1 border-t border-[#cde0df]/40">
                                  {grp.items.map((cat) => {
                                    const active = selectedCategories.includes(cat)
                                    return (
                                      <button
                                        key={cat}
                                        type="button"
                                        onClick={() => {
                                          setSelectedWordsMap({})
                                          setSelectedCategories(toggleStr(selectedCategories, cat))
                                          setWordPage(1)
                                          setPreviewTab('pending')
                                        }}
                                        className={`rounded-full px-3 py-1 text-xs font-semibold border transition cursor-pointer ${
                                          active
                                            ? 'bg-[#004441] text-white border-[#004441]'
                                            : 'bg-white text-[#004441] border-[#cde0df] hover:bg-[#eef7f6]'
                                        }`}
                                      >
                                        {cat}
                                      </button>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <details className="pt-1">
                    <summary className="text-xs font-semibold text-[#004441] cursor-pointer select-none">
                      Pilih kata spesifik ({selectedWordIds.length} dipilih • {wordFilteredTotal.toLocaleString('id-ID')} tersedia)
                    </summary>
                    <div className="pt-2.5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="w-3.5 h-3.5 text-[#8f7477] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            value={wordSearch}
                            onChange={(e) => setWordSearch(e.target.value)}
                            placeholder="Cari kata, romaji, arti (seluruh bank)..."
                            className="w-full rounded-xl bg-white pl-8 pr-3 py-1.5 text-xs outline-none border border-[#cde0df]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWordsMap((prev) => {
                              const next = { ...prev }
                              for (const w of wordPageItems) {
                                if ((w.level ?? 1) <= currentLevelRank) next[w.id] = w
                              }
                              return next
                            })
                            setPreviewTab('pending')
                          }}
                          className="rounded-full bg-white border border-[#cde0df] px-3 py-1.5 text-[11px] font-semibold text-[#004441] hover:bg-[#eef7f6] cursor-pointer"
                        >
                          Pilih Halaman Ini (
                          {wordPageItems.filter((w) => (w.level ?? 1) <= currentLevelRank).length})
                        </button>
                        <button
                          type="button"
                          disabled={loadingBulkPick || wordFilteredTotal === 0}
                          onClick={() => void selectAllFilteredWords()}
                          className="rounded-full bg-[#004441]/10 border border-[#004441]/25 px-3 py-1.5 text-[11px] font-semibold text-[#004441] hover:bg-[#004441]/20 disabled:opacity-45 cursor-pointer"
                        >
                          {loadingBulkPick
                            ? 'Memuat...'
                            : `Pilih Semua Tersaring (${wordFilteredTotal.toLocaleString('id-ID')})`}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {wordPageItems.map((w) => {
                          const wRank = w.level ?? 1
                          const locked = wRank > currentLevelRank
                          const active = !locked && Boolean(selectedWordsMap[w.id])
                          const wLabel = levelBadge(wRank)
                          return (
                            <button
                              key={w.id}
                              type="button"
                              disabled={locked}
                              title={
                                locked
                                  ? `Level ${wLabel} lebih tinggi dari materi ${currentLevelCode}`
                                  : undefined
                              }
                              onClick={() => {
                                if (locked) return
                                setSelectedWordsMap((prev) => {
                                  const next = { ...prev }
                                  if (next[w.id]) delete next[w.id]
                                  else next[w.id] = w
                                  return next
                                })
                                setPreviewTab('pending')
                              }}
                              className={`rounded-xl px-2.5 py-1.5 text-left text-xs border ${
                                locked
                                  ? 'bg-[#f4efef] text-[#8f7477] border-[#e5d9d9] cursor-not-allowed opacity-70'
                                  : active
                                    ? 'bg-[#004441] text-white border-[#004441] cursor-pointer'
                                    : 'bg-white text-[#251818] border-[#cde0df] cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <p className="font-bold font-jp-serif truncate">{w.word}</p>
                                <span
                                  className={`shrink-0 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0 text-[9px] font-bold ${
                                    active
                                      ? 'bg-white/20 text-white'
                                      : locked
                                        ? 'bg-[#e5d9d9] text-[#584141]'
                                        : 'bg-[#004441]/10 text-[#004441]'
                                  }`}
                                >
                                  {locked && <Lock className="w-2 h-2" />}
                                  {wLabel}
                                </span>
                              </div>
                              <p
                                className={`text-[10px] truncate ${
                                  active ? 'text-white/80' : 'text-[#584141]'
                                }`}
                              >
                                {w.romaji ? `${w.romaji} • ` : ''}
                                {w.meaningId}
                              </p>
                            </button>
                          )
                        })}
                        {!loadingWordsPage && wordPageItems.length === 0 && (
                          <p className="col-span-full text-center text-xs text-[#584141] py-3">
                            Tidak ada kosakata yang cocok dengan pencarian/filter ini.
                          </p>
                        )}
                      </div>
                      <BankPaginationBar
                        page={wordPage}
                        totalPages={wordTotalPages}
                        total={wordFilteredTotal}
                        limit={wordLimit}
                        limitOptions={[12, 24, 48]}
                        loading={loadingWordsPage}
                        borderCls="border-[#cde0df]"
                        textCls="text-[#004441]"
                        onPageChange={setWordPage}
                        onLimitChange={(next) => {
                          setWordLimit(next)
                          setWordPage(1)
                        }}
                      />
                    </div>
                  </details>
                </div>
              )}

              {/* Cakupan Kalimat */}
              {useSentences && (
                <div className="rounded-2xl bg-[#6d28d9]/5 border border-[#6d28d9]/20 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#251818]">
                      Cakupan Kalimat ({selectedSentenceLevels.length} level • {matchedSentences.length} kalimat cocok)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSentenceLevels(
                            availableSentenceLevels.filter((lv) => lv <= currentLevelRank),
                          )
                          setSelectedSentencesMap({})
                          setSentencePage(1)
                          setExcludedKeys(new Set())
                          setPreviewTab('pending')
                        }}
                        className="text-[11px] font-semibold text-[#6d28d9] hover:underline cursor-pointer"
                      >
                        Pilih Semua Level
                      </button>
                      {(selectedSentenceLevels.length > 0 || selectedSentenceIds.length > 0 || extraSentenceIds.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSentenceLevels([])
                            setSelectedSentencesMap({})
                            setExtraSentencesMap({})
                            setSentencePage(1)
                          }}
                          className="text-[11px] font-semibold text-[#584141] hover:underline cursor-pointer"
                        >
                          Kosongkan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const defaultLv =
                            selectedSentenceLevels[0] ??
                            allowedLevelOptions[allowedLevelOptions.length - 1]?.sortOrder ??
                            1
                          setCustomSentenceForm((prev) => ({
                            ...prev,
                            level: Math.min(currentLevelRank, defaultLv),
                          }))
                          setCustomSentenceOpen((v) => !v)
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#6d28d9] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#5b21b6] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Kalimat Custom
                      </button>
                    </div>
                  </div>

                  {customSentenceOpen && (
                    <div className="rounded-xl bg-white border border-[#ddd6fe] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#6d28d9]">
                          Buat Kalimat Custom (Tanpa Reload Halaman)
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomSentenceOpen(false)}
                          className="text-[11px] text-[#584141] hover:text-[#251818] cursor-pointer"
                        >
                          Tutup
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          value={customSentenceForm.sentence}
                          onChange={(e) =>
                            setCustomSentenceForm({
                              ...customSentenceForm,
                              sentence: e.target.value,
                            })
                          }
                          placeholder="Kalimat *"
                          className="rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6d28d9]/20"
                        />
                        <input
                          value={customSentenceForm.romaji}
                          onChange={(e) =>
                            setCustomSentenceForm({
                              ...customSentenceForm,
                              romaji: e.target.value,
                            })
                          }
                          placeholder="Romaji / Cara Baca"
                          className="rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6d28d9]/20"
                        />
                        <input
                          value={customSentenceForm.meaningId}
                          onChange={(e) =>
                            setCustomSentenceForm({
                              ...customSentenceForm,
                              meaningId: e.target.value,
                            })
                          }
                          placeholder="Arti Indonesia *"
                          className="rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6d28d9]/20"
                        />
                        <div className="flex gap-1.5">
                          <select
                            value={Math.min(currentLevelRank, customSentenceForm.level)}
                            onChange={(e) =>
                              setCustomSentenceForm({
                                ...customSentenceForm,
                                level: Number(e.target.value) || 1,
                              })
                            }
                            className="rounded-lg bg-[#faf3f4] px-2 py-1.5 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-[#6d28d9]/20"
                          >
                            {allowedLevelOptions.map((lv) => (
                              <option key={lv.sortOrder} value={lv.sortOrder}>
                                {lv.code}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={savingCustomSentence}
                            onClick={() => void createCustomSentenceInline()}
                            className="flex-1 rounded-lg bg-[#6d28d9] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#5b21b6] disabled:opacity-50 cursor-pointer"
                          >
                            {savingCustomSentence ? '...' : '+ Tambah'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {availableSentenceLevels.map((lv) => {
                      const locked = lv > currentLevelRank
                      const active = selectedSentenceLevels.includes(lv)
                      const lvCode = levelBadge(lv)
                      return (
                        <button
                          key={lv}
                          type="button"
                          disabled={locked}
                          title={
                            locked
                              ? `Level ${lvCode} lebih tinggi dari materi ${currentLevelCode}`
                              : `Pilih kalimat level ${lvCode}`
                          }
                          onClick={() => {
                            if (locked) return
                            setSelectedSentencesMap({})
                            setSelectedSentenceLevels(toggleNum(selectedSentenceLevels, lv))
                            setSentencePage(1)
                            setPreviewTab('pending')
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold border transition ${
                            locked
                              ? 'bg-[#f4efef] text-[#8f7477] border-[#e5d9d9] cursor-not-allowed opacity-70'
                              : active
                                ? 'bg-[#6d28d9] text-white border-[#6d28d9] cursor-pointer'
                                : 'bg-white text-[#6d28d9] border-[#ddd6fe] hover:bg-[#f5f3ff] cursor-pointer'
                          }`}
                        >
                          {locked && <Lock className="w-3 h-3" />}
                          {lvCode}
                        </button>
                      )
                    })}
                  </div>

                  <details className="pt-1">
                    <summary className="text-xs font-semibold text-[#6d28d9] cursor-pointer select-none">
                      Pilih kalimat spesifik ({selectedSentenceIds.length} dipilih • {sentenceFilteredTotal.toLocaleString('id-ID')} tersedia)
                    </summary>
                    <div className="pt-2.5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="w-3.5 h-3.5 text-[#8f7477] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            value={sentenceSearch}
                            onChange={(e) => setSentenceSearch(e.target.value)}
                            placeholder="Cari kalimat, romaji, arti (seluruh bank)..."
                            className="w-full rounded-xl bg-white pl-8 pr-3 py-1.5 text-xs outline-none border border-[#ddd6fe]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSentencesMap((prev) => {
                              const next = { ...prev }
                              for (const s of sentencePageItems) {
                                if (s.level <= currentLevelRank) next[s.id] = s
                              }
                              return next
                            })
                            setPreviewTab('pending')
                          }}
                          className="rounded-full bg-white border border-[#ddd6fe] px-3 py-1.5 text-[11px] font-semibold text-[#6d28d9] hover:bg-[#f5f3ff] cursor-pointer"
                        >
                          Pilih Halaman Ini (
                          {sentencePageItems.filter((s) => s.level <= currentLevelRank).length})
                        </button>
                        <button
                          type="button"
                          disabled={loadingBulkPick || sentenceFilteredTotal === 0}
                          onClick={() => void selectAllFilteredSentences()}
                          className="rounded-full bg-[#6d28d9]/10 border border-[#6d28d9]/25 px-3 py-1.5 text-[11px] font-semibold text-[#6d28d9] hover:bg-[#6d28d9]/20 disabled:opacity-45 cursor-pointer"
                        >
                          {loadingBulkPick
                            ? 'Memuat...'
                            : `Pilih Semua Tersaring (${sentenceFilteredTotal.toLocaleString('id-ID')})`}
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {sentencePageItems.map((s) => {
                          const locked = s.level > currentLevelRank
                          const active = !locked && Boolean(selectedSentencesMap[s.id])
                          const sCode = levelBadge(s.level)
                          return (
                            <button
                              key={s.id}
                              type="button"
                              disabled={locked}
                              title={
                                locked
                                  ? `Level ${sCode} lebih tinggi dari materi ${currentLevelCode}`
                                  : undefined
                              }
                              onClick={() => {
                                if (locked) return
                                setSelectedSentencesMap((prev) => {
                                  const next = { ...prev }
                                  if (next[s.id]) delete next[s.id]
                                  else next[s.id] = s
                                  return next
                                })
                                setPreviewTab('pending')
                              }}
                              className={`w-full rounded-xl px-3 py-2 text-left text-xs border ${
                                locked
                                  ? 'bg-[#f4efef] text-[#8f7477] border-[#e5d9d9] cursor-not-allowed opacity-70'
                                  : active
                                    ? 'bg-[#6d28d9] text-white border-[#6d28d9] cursor-pointer'
                                    : 'bg-white text-[#251818] border-[#e5e0f8] cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-bold font-jp-serif">{s.sentence}</p>
                                <span
                                  className={`shrink-0 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    active
                                      ? 'bg-white/20 text-white'
                                      : locked
                                        ? 'bg-[#e5d9d9] text-[#584141]'
                                        : 'bg-[#6d28d9]/10 text-[#6d28d9]'
                                  }`}
                                >
                                  {locked && <Lock className="w-2.5 h-2.5" />}
                                  {sCode}
                                </span>
                              </div>
                              <p
                                className={`text-[10px] ${
                                  active ? 'text-white/80' : 'text-[#584141]'
                                }`}
                              >
                                {s.romaji ? `${s.romaji} — ` : ''}
                                {s.meaningId}
                              </p>
                            </button>
                          )
                        })}
                        {!loadingSentencesPage && sentencePageItems.length === 0 && (
                          <p className="text-center text-xs text-[#584141] py-3">
                            Tidak ada kalimat baca yang cocok dengan pencarian/filter ini.
                          </p>
                        )}
                      </div>
                      <BankPaginationBar
                        page={sentencePage}
                        totalPages={sentenceTotalPages}
                        total={sentenceFilteredTotal}
                        limit={sentenceLimit}
                        limitOptions={[10, 20, 40]}
                        loading={loadingSentencesPage}
                        borderCls="border-[#ddd6fe]"
                        textCls="text-[#6d28d9]"
                        onPageChange={setSentencePage}
                        onLimitChange={(next) => {
                          setSentenceLimit(next)
                          setSentencePage(1)
                        }}
                      />
                    </div>
                  </details>
                </div>
              )}
            </section>

            {/* 2. Tambah Materi Manual */}
            <section className="rounded-3xl bg-white p-6 shadow-sm space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#251818]">
                  2. Atau Tambah Materi Manual
                </h2>
                <p className="text-xs text-[#584141]">
                  Gunakan form ini jika ungkapan/kalimat baru belum ada di bank data di atas.
                </p>
              </div>
              <form onSubmit={saveManualItem} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-[#584141]">
                      {isJapanese ? 'Ungkapan / Huruf / Kalimat *' : 'Ungkapan / Frasa / Kalimat *'}
                    </label>
                    <input
                      required
                      value={manualForm.expression}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, expression: e.target.value })
                      }
                      placeholder={isJapanese ? 'Contoh: おはようございます' : 'Contoh: Good morning'}
                      className="w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#584141]">
                      {isJapanese ? 'Cara Baca / Romaji (Opsional)' : 'Pelafalan (Opsional)'}
                    </label>
                    <input
                      value={manualForm.reading}
                      onChange={(e) => setManualForm({ ...manualForm, reading: e.target.value })}
                      placeholder={isJapanese ? 'Ohayou gozaimasu' : 'Opsional'}
                      className="w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#584141]">Jenis Materi</label>
                  <select
                    value={manualForm.contentType}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        contentType: e.target.value as MaterialContentType,
                      })
                    }
                    className="w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                  >
                    <option value="character">Karakter / huruf</option>
                    <option value="word">Kata</option>
                    <option value="sentence">Kalimat</option>
                  </select>
                  <p className="mt-1 text-[10px] text-[#765e5e]">
                    Mode audio pelan hanya tersedia untuk kalimat.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-[#584141]">
                      Arti Indonesia *
                    </label>
                    <input
                      required
                      value={manualForm.meaning}
                      onChange={(e) => setManualForm({ ...manualForm, meaning: e.target.value })}
                      placeholder="Contoh: Selamat pagi"
                      className="w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#584141]">
                      Catatan / Contoh (Opsional)
                    </label>
                    <input
                      value={manualForm.exampleNote}
                      onChange={(e) =>
                        setManualForm({ ...manualForm, exampleNote: e.target.value })
                      }
                      placeholder="Dipakai sebelum jam 12 siang"
                      className="w-full rounded-xl bg-[#faf3f4] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={queueManualDraftToPreview}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#004441]/30 bg-[#e6f3f2] px-4 py-2 text-xs font-semibold text-[#004441] hover:bg-[#d5ecea] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    + Tambah ke Pratinjau
                  </button>
                  <button
                    type="submit"
                    disabled={savingManual}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#004441] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {savingManual ? 'Menyimpan...' : 'Simpan Langsung'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Kolom Kanan (5 cols, sticky): Pratinjau Terpilih & Materi Terpasang */}
          <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-3xl bg-white border border-[#dfbfbe]/50 p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#251818]">Pratinjau Pilihan &amp; Materi</h2>
              <p className="text-xs text-[#584141] tabular-nums">
                {candidateItems.length} item baru siap ditambahkan • {topic.materials.length} sudah terpasang
              </p>
            </div>

            {candidateItems.length > 0 && (
              <button
                type="button"
                disabled={savingBulk}
                onClick={() => void saveBulkSelected()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#7d061d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingBulk
                  ? 'Menyimpan ke Pembahasan...'
                  : `Simpan ${candidateItems.length} Materi ke Pembahasan`}
              </button>
            )}

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'pending', label: `Akan Ditambah (${candidateItems.length})` },
                  ...(countByKind.chars > 0
                    ? [{ key: 'chars' as const, label: `Huruf (${countByKind.chars})` }]
                    : []),
                  ...(countByKind.words > 0
                    ? [{ key: 'words' as const, label: `Kata (${countByKind.words})` }]
                    : []),
                  ...(countByKind.sentences > 0
                    ? [{ key: 'sentences' as const, label: `Kalimat (${countByKind.sentences})` }]
                    : []),
                  { key: 'installed' as const, label: `Terpasang (${topic.materials.length})` },
                ] as Array<{ key: PreviewTab; label: string }>
              ).map((tab) => {
                const active = previewTab === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPreviewTab(tab.key)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-[#faf3f4] text-[#584141] hover:bg-[#fff0ef]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8f7477] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={previewQuery}
                onChange={(e) => setPreviewQuery(e.target.value)}
                placeholder="Filter pratinjau..."
                className="w-full rounded-xl bg-[#faf3f4] pl-8 pr-3 py-2 text-xs text-[#251818] outline-none focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15"
              />
            </div>

            {previewTab === 'installed' ? (
              filteredInstalled.length === 0 ? (
                <div className="rounded-2xl bg-[#faf3f4] p-6 text-center text-xs text-[#584141]">
                  Belum ada materi terpasang di pembahasan ini.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#faf3f4] px-3 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedInstalledIds(
                          selectedInstalledIds.length === filteredInstalled.length
                            ? []
                            : filteredInstalled.map((m) => m.id),
                        )
                      }
                      className="text-[11px] font-semibold text-[#7d061d] hover:underline cursor-pointer"
                    >
                      {selectedInstalledIds.length === filteredInstalled.length
                        ? 'Batal Pilih Semua'
                        : `Pilih Semua (${filteredInstalled.length})`}
                    </button>
                    <div className="flex items-center gap-1.5">
                      {selectedInstalledIds.length > 0 && (
                        <button
                          type="button"
                          disabled={deletingBulkInstalled}
                          onClick={() =>
                            void bulkDeleteInstalled(
                              selectedInstalledIds,
                              'Hapus materi terpasang yang dipilih',
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-red-700 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Hapus ({selectedInstalledIds.length})
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={deletingBulkInstalled}
                        onClick={() =>
                          void bulkDeleteInstalled(
                            filteredInstalled.map((m) => m.id),
                            'Hapus semua materi terpasang di daftar ini',
                          )
                        }
                        className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        Hapus Semua
                      </button>
                    </div>
                  </div>

                  <div className="max-h-[440px] overflow-y-auto space-y-2 pr-1">
                    {filteredInstalled.map((m, idx) => {
                      const isChecked = selectedInstalledIds.includes(m.id)
                      const isEditing = editingInstalledId === m.id
                      return (
                        <div
                          key={m.id}
                          className={`rounded-2xl px-3 py-2.5 transition ${
                            isChecked ? 'bg-[#fff0ef]' : 'bg-[#faf3f4]'
                          }`}
                        >
                          {isEditing ? (
                            <form onSubmit={saveInstalledEdit} className="space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <input
                                  required
                                  value={editingInstalledForm.expression}
                                  onChange={(e) =>
                                    setEditingInstalledForm({
                                      ...editingInstalledForm,
                                      expression: e.target.value,
                                    })
                                  }
                                  placeholder="Ungkapan *"
                                  className="rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]"
                                />
                                <input
                                  value={editingInstalledForm.reading}
                                  onChange={(e) =>
                                    setEditingInstalledForm({
                                      ...editingInstalledForm,
                                      reading: e.target.value,
                                    })
                                  }
                                  placeholder="Romaji / Pelafalan"
                                  className="rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]"
                                />
                              </div>
                              <select
                                value={editingInstalledForm.contentType}
                                onChange={(e) =>
                                  setEditingInstalledForm({
                                    ...editingInstalledForm,
                                    contentType: e.target.value as MaterialContentType,
                                  })
                                }
                                className="w-full rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]"
                              >
                                <option value="auto">Otomatis (materi lama)</option>
                                <option value="character">Karakter / huruf</option>
                                <option value="word">Kata</option>
                                <option value="sentence">Kalimat</option>
                              </select>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <input
                                  required
                                  value={editingInstalledForm.meaning}
                                  onChange={(e) =>
                                    setEditingInstalledForm({
                                      ...editingInstalledForm,
                                      meaning: e.target.value,
                                    })
                                  }
                                  placeholder="Arti Indonesia *"
                                  className="rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]"
                                />
                                <input
                                  value={editingInstalledForm.exampleNote}
                                  onChange={(e) =>
                                    setEditingInstalledForm({
                                      ...editingInstalledForm,
                                      exampleNote: e.target.value,
                                    })
                                  }
                                  placeholder="Catatan (opsional)"
                                  className="rounded-lg bg-white px-2.5 py-1.5 text-xs outline-none border border-[#dfbfbe]"
                                />
                              </div>
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingInstalledId(null)}
                                  className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#584141] cursor-pointer"
                                >
                                  Batal
                                </button>
                                <button
                                  type="submit"
                                  disabled={savingInstalledEdit}
                                  className="rounded-full bg-[#004441] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                                >
                                  {savingInstalledEdit ? 'Menyimpan...' : 'Simpan'}
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedInstalledIds((prev) => toggleStr(prev, m.id))
                                  }
                                  aria-label={`Pilih ${m.expression}`}
                                  className="mt-0.5 text-[#7d061d] shrink-0 cursor-pointer"
                                >
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4" />
                                  ) : (
                                    <Square className="w-4 h-4 text-[#8f7477]" />
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#251818]">
                                    {idx + 1}. {m.expression}{' '}
                                    {m.reading && (
                                      <span className="font-medium text-[#7d061d]">
                                        ({m.reading})
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[11px] text-[#584141]">{m.meaning}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingInstalledId(m.id)
                                    setEditingInstalledForm({
                                      expression: m.expression,
                                      contentType: m.contentType ?? 'auto',
                                      reading: m.reading ?? '',
                                      meaning: m.meaning,
                                      exampleNote: m.exampleNote ?? '',
                                    })
                                  }}
                                  title="Ubah materi"
                                  className="p-1.5 rounded-full text-[#584141] hover:bg-white cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteInstalledMaterial(m)}
                                  title="Hapus materi"
                                  className="p-1.5 rounded-full text-[#8f7477] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            ) : filteredPreviewCandidates.length === 0 ? (
              <div className="rounded-2xl bg-[#faf3f4] p-6 text-center space-y-1.5">
                <BookOpen className="w-5 h-5 text-[#7d061d] mx-auto" />
                <p className="text-xs font-semibold text-[#251818]">
                  Belum ada item baru dipilih di pratinjau.
                </p>
                <p className="text-[11px] text-[#584141]">
                  Pilih grup huruf, kategori kata, level kalimat, atau klik Pilih Semua di panel sebelah kiri.
                </p>
              </div>
            ) : (
              <div className="max-h-[480px] overflow-y-auto pr-1">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {filteredPreviewCandidates.map((it) => {
                    const meta = scriptMeta(it.script)
                    const isSentence = it.kind === 'sentences'
                    return (
                      <div
                        key={it.key}
                        className={`relative rounded-xl bg-[#fff8f8] border border-[#dfbfbe]/60 px-2 py-2 text-center flex flex-col items-center justify-center gap-0.5 ${
                          isSentence ? 'col-span-3 sm:col-span-2' : ''
                        }`}
                      >
                        <button
                          type="button"
                          title="Kecualikan dari pilihan"
                          onClick={() =>
                            setExcludedKeys((prev) => new Set([...prev, it.key]))
                          }
                          className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white/90 text-[#8f7477] hover:text-red-700 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                        <p
                          className={`font-bold text-[#251818] font-jp-serif break-words w-full ${
                            it.kind === 'chars'
                              ? 'text-2xl leading-none pt-0.5'
                              : 'text-base leading-snug px-2'
                          }`}
                        >
                          {it.expression}
                        </p>
                        {it.reading && (
                          <p className="text-xs font-bold text-[#7d061d] truncate max-w-full leading-tight">
                            {it.reading}
                          </p>
                        )}
                        <p className="text-[11px] text-[#584141] line-clamp-1 leading-tight max-w-full">
                          {it.meaning}
                        </p>
                        <span
                          className={`inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold leading-none mt-0.5 ${
                            it.kind === 'chars'
                              ? meta.badgeCls
                              : it.kind === 'words'
                                ? 'bg-[#004441]/10 text-[#004441]'
                                : 'bg-[#6d28d9]/10 text-[#6d28d9]'
                          }`}
                        >
                          {it.subBadge}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {canEditTopic && topic && (
        <SegmentAiEditorModal
          open={aiEditorOpen}
          topicId={topic.id}
          topicTitle={topic.title}
          unitTitle={topic.section?.unit?.title}
          sectionTitle={topic.section?.title}
          languageCode={langCode}
          existingMaterials={topic.materials}
          existingExerciseTypes={topic.exerciseTypes}
          onClose={() => setAiEditorOpen(false)}
          onApplied={() => {
            void refreshTopicOnly()
          }}
          onNotify={notify}
        />
      )}
    </AdminShell>
  )
}
