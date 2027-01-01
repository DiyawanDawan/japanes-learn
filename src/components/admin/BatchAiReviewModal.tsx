'use client'

import {
  CheckCircle2,
  Languages,
  Loader2,
  RotateCcw,
  Save,
  Square,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { WordHintEntry } from '@/types/curriculum'
import FuriganaText from '../FuriganaText'
import TappableHintText from '../learning/TappableHintText'
import AdminModal from './AdminModal'
import type { HiraganaWordRow, ReadingSentenceRow } from './types'

interface ModelOption {
  id: string
  label: string
}

const DEFAULT_MODEL_OPTIONS: ModelOption[] = [
  { id: 'auto', label: 'Otomatis (Disarankan)' },
  { id: 'google:gemini-3.5-flash-lite', label: 'Google • Gemini 3.5 Lite' },
  { id: 'google:gemini-3.1-flash-lite', label: 'Google • Gemini 3.1 Lite (Cepat)' },
  { id: 'google:gemini-flash-lite-latest', label: 'Google • Gemini Lite Terbaru' },
  {
    id: 'openrouter:nvidia/nemotron-3-ultra-550b-a55b:free',
    label: 'Alternatif • Nemotron 3 Ultra',
  },
  {
    id: 'openrouter:google/gemma-4-26b-a4b-it:free',
    label: 'Alternatif • Gemma 4',
  },
]

interface SentenceReviewItem {
  row: ReadingSentenceRow
  status: 'idle' | 'loading' | 'done' | 'error'
  selected: boolean
  applySpacing: boolean
  errorMsg?: string
  usedFallback?: boolean
  spacedSentence: string | null
  kanjiSentence: string | null
  furigana: string | null
  hints: WordHintEntry[]
  editing: boolean
}

interface WordReviewItem {
  row: HiraganaWordRow
  status: 'idle' | 'loading' | 'done' | 'error'
  selected: boolean
  errorMsg?: string
  kanji: string
  furigana: string
}

type BatchAiReviewModalProps =
  | {
      open: boolean
      mode: 'sentences'
      languageCode: string
      items: ReadingSentenceRow[]
      onClose: () => void
      onSaved: (count: number) => void
      onNotify: (msg: string, isError?: boolean) => void
    }
  | {
      open: boolean
      mode: 'words'
      languageCode: string
      items: HiraganaWordRow[]
      onClose: () => void
      onSaved: (count: number) => void
      onNotify: (msg: string, isError?: boolean) => void
    }

const fieldCls =
  'w-full rounded-lg border border-[#e7cdd2] bg-[#fff8f7] px-2.5 py-1.5 text-xs text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white'

export default function BatchAiReviewModal(props: BatchAiReviewModalProps) {
  const { open, mode, languageCode, onClose, onSaved, onNotify } = props
  const isJapanese = languageCode.toLowerCase() === 'ja'

  const [modelOptions, setModelOptions] = useState<ModelOption[]>(DEFAULT_MODEL_OPTIONS)
  const [selectedModel, setSelectedModel] = useState('auto')
  const [sentenceItems, setSentenceItems] = useState<SentenceReviewItem[]>([])
  const [wordItems, setWordItems] = useState<WordReviewItem[]>([])
  const [running, setRunning] = useState(false)
  const [saving, setSaving] = useState(false)
  const [progressText, setProgressText] = useState('')
  const [notice, setNotice] = useState<{ msg: string; tone: 'info' | 'busy' | 'error' } | null>(null)
  const cancelRef = useRef(false)
  const savingRef = useRef(false)

  useEffect(() => {
    if (!open) return
    cancelRef.current = false
    setRunning(false)
    setSaving(savingRef.current)
    setProgressText('')
    setNotice(
      savingRef.current
        ? { msg: 'Penyimpanan masih berjalan di latar belakang.', tone: 'busy' }
        : null,
    )

    if (mode === 'sentences') {
      setSentenceItems(
        props.items.map((row) => ({
          row,
          status: 'idle',
          selected: false,
          applySpacing: false,
          spacedSentence: null,
          kanjiSentence: row.kanjiSentence ?? null,
          furigana: row.furigana ?? null,
          hints: Array.isArray(row.wordHints) ? row.wordHints : [],
          editing: false,
        })),
      )
      setWordItems([])
    } else {
      setWordItems(
        props.items.map((row) => ({
          row,
          status: 'idle',
          selected: false,
          kanji: row.kanji ?? '',
          furigana: row.furigana ?? '',
        })),
      )
      setSentenceItems([])
    }

    let alive = true
    fetch('/api/admin/word-hints/ai-split')
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return
        if (json?.ok && Array.isArray(json.choices) && json.choices.length > 0) {
          setModelOptions(json.choices)
          setSelectedModel((prev) =>
            json.choices.some((c: ModelOption) => c.id === prev)
              ? prev
              : json.choices[0].id,
          )
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode])

  const processSingleSentence = async (row: ReadingSentenceRow) => {
    const res = await fetch('/api/admin/word-hints/ai-split', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lang: languageCode,
        sourceText: row.sentence,
        kanjiSourceText: row.kanjiSentence || undefined,
        meaningContext: row.meaningId || undefined,
        model: selectedModel,
      }),
    })
    const json = await res.json()
    if (!res.ok || !json.ok || !Array.isArray(json.data)) {
      const isBusy = Boolean(json?.busy || res.status === 429)
      throw new Error(
        isBusy
          ? 'Sedang ramai, coba lagi sebentar lagi.'
          : json?.message || 'Belum berhasil memproses kalimat ini.',
      )
    }
    return {
      hints: json.data as WordHintEntry[],
      spacedSentence:
        typeof json.spacedSentence === 'string' && json.spacedSentence.trim()
          ? json.spacedSentence.trim()
          : null,
      kanjiSentence:
        typeof json.kanjiSentence === 'string' && json.kanjiSentence.trim()
          ? json.kanjiSentence.trim()
          : null,
      furigana:
        typeof json.furigana === 'string' && json.furigana.trim()
          ? json.furigana.trim()
          : null,
      usedFallback: Boolean(json.usedFallback),
    }
  }

  const runSentenceBatch = async (onlyFailed = false) => {
    cancelRef.current = false
    setRunning(true)
    setNotice(null)

    const targets = sentenceItems
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) =>
        onlyFailed ? item.status === 'error' : item.status === 'idle' || item.status === 'error',
      )

    let okCount = 0
    let failCount = 0

    for (let i = 0; i < targets.length; i++) {
      if (cancelRef.current) break
      const { item, idx } = targets[i]
      setProgressText(`Memproses ${i + 1} dari ${targets.length}...`)
      setSentenceItems((prev) =>
        prev.map((it, k) => (k === idx ? { ...it, status: 'loading', errorMsg: undefined } : it)),
      )

      try {
        const res = await processSingleSentence(item.row)
        okCount += 1
        const spacingDiffers =
          Boolean(res.spacedSentence) &&
          res.spacedSentence!.replace(/\s+/g, '') === item.row.sentence.replace(/\s+/g, '') &&
          res.spacedSentence !== item.row.sentence
        setSentenceItems((prev) =>
          prev.map((it, k) =>
            k === idx
              ? {
                  ...it,
                  status: 'done',
                  selected: true,
                  applySpacing: spacingDiffers,
                  spacedSentence: spacingDiffers ? res.spacedSentence : null,
                  kanjiSentence: it.row.kanjiSentence?.trim()
                    ? it.row.kanjiSentence
                    : res.kanjiSentence,
                  furigana: it.row.furigana?.trim()
                    ? it.row.furigana
                    : res.furigana,
                  hints: res.hints,
                  usedFallback: res.usedFallback,
                }
              : it,
          ),
        )
      } catch (err: unknown) {
        failCount += 1
        const msg =
          err instanceof Error ? err.message : 'Belum berhasil memproses kalimat ini.'
        setSentenceItems((prev) =>
          prev.map((it, k) =>
            k === idx ? { ...it, status: 'error', selected: false, errorMsg: msg } : it,
          ),
        )
      }
    }

    setRunning(false)
    setProgressText('')
    if (cancelRef.current) {
      setNotice({
        msg: `Proses dihentikan. ${okCount} kalimat sudah siap ditinjau.`,
        tone: 'busy',
      })
    } else if (failCount > 0) {
      setNotice({
        msg: `${okCount} kalimat selesai, ${failCount} belum berhasil (kemungkinan sedang ramai). Silakan klik "Coba Ulang yang Gagal" atau simpan yang sudah siap.`,
        tone: 'busy',
      })
    } else {
      setNotice({
        msg: `Selesai! ${okCount} kalimat siap ditinjau. Anda dapat mengecek pratinjau lalu klik "Simpan Terpilih".`,
        tone: 'info',
      })
    }
  }

  const retrySingleSentence = async (idx: number) => {
    const target = sentenceItems[idx]
    if (!target || running) return
    setRunning(true)
    setSentenceItems((prev) =>
      prev.map((it, k) => (k === idx ? { ...it, status: 'loading', errorMsg: undefined } : it)),
    )
    try {
      const res = await processSingleSentence(target.row)
      const spacingDiffers =
        Boolean(res.spacedSentence) &&
        res.spacedSentence!.replace(/\s+/g, '') === target.row.sentence.replace(/\s+/g, '') &&
        res.spacedSentence !== target.row.sentence
      setSentenceItems((prev) =>
        prev.map((it, k) =>
          k === idx
            ? {
                ...it,
                status: 'done',
                selected: true,
                applySpacing: spacingDiffers,
                spacedSentence: spacingDiffers ? res.spacedSentence : null,
                kanjiSentence: it.row.kanjiSentence?.trim()
                  ? it.row.kanjiSentence
                  : res.kanjiSentence,
                furigana: it.row.furigana?.trim()
                  ? it.row.furigana
                  : res.furigana,
                hints: res.hints,
                usedFallback: res.usedFallback,
              }
            : it,
        ),
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Belum berhasil memproses.'
      setSentenceItems((prev) =>
        prev.map((it, k) =>
          k === idx ? { ...it, status: 'error', selected: false, errorMsg: msg } : it,
        ),
      )
    } finally {
      setRunning(false)
    }
  }

  const runWordBatch = async () => {
    cancelRef.current = false
    setRunning(true)
    setNotice(null)

    const chunkSize = 15
    const pending = wordItems
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.status === 'idle' || item.status === 'error')

    let foundKanjiCount = 0
    let failCount = 0

    for (let start = 0; start < pending.length; start += chunkSize) {
      if (cancelRef.current) break
      const slice = pending.slice(start, start + chunkSize)
      setProgressText(
        `Memproses ${Math.min(start + slice.length, pending.length)} dari ${pending.length} kata...`,
      )
      const idxs = new Set(slice.map((s) => s.idx))
      setWordItems((prev) =>
        prev.map((it, k) => (idxs.has(k) ? { ...it, status: 'loading', errorMsg: undefined } : it)),
      )

      try {
        const res = await fetch('/api/admin/words/ai-kanji', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lang: languageCode,
            model: selectedModel,
            items: slice.map((s) => ({
              id: s.item.row.id,
              word: s.item.row.word,
              romaji: s.item.row.romaji,
              meaningId: s.item.row.meaningId,
            })),
          }),
        })
        const json = await res.json()
        if (!res.ok || !json.ok || !Array.isArray(json.data)) {
          const isBusy = Boolean(json?.busy || res.status === 429)
          const msg = isBusy
            ? 'Sedang ramai, coba lagi sebentar lagi.'
            : json?.message || 'Belum berhasil memproses.'
          failCount += slice.length
          setWordItems((prev) =>
            prev.map((it, k) => (idxs.has(k) ? { ...it, status: 'error', errorMsg: msg } : it)),
          )
          continue
        }

        const resultMap = new Map<
          string,
          { kanji: string | null; furigana: string | null }
        >()
        for (const r of json.data as Array<{
          id: string
          kanji: string | null
          furigana: string | null
        }>) {
          resultMap.set(r.id, { kanji: r.kanji, furigana: r.furigana })
        }

        setWordItems((prev) =>
          prev.map((it, k) => {
            if (!idxs.has(k)) return it
            const hit = resultMap.get(it.row.id)
            const nextKanji = hit?.kanji ?? it.kanji
            const nextFuri = hit?.furigana ?? it.furigana
            const hasNew = Boolean(nextKanji.trim() || nextFuri.trim())
            if (hasNew) foundKanjiCount += 1
            return {
              ...it,
              status: 'done',
              kanji: nextKanji,
              furigana: nextFuri,
              selected: hasNew,
            }
          }),
        )
      } catch {
        failCount += slice.length
        setWordItems((prev) =>
          prev.map((it, k) =>
            idxs.has(k)
              ? { ...it, status: 'error', errorMsg: 'Koneksi bermasalah.' }
              : it,
          ),
        )
      }
    }

    setRunning(false)
    setProgressText('')
    if (failCount > 0) {
      setNotice({
        msg: `Sebagian selesai (${foundKanjiCount} kata punya Kanji). ${failCount} kata belum berhasil diproses karena sedang ramai.`,
        tone: 'busy',
      })
    } else {
      setNotice({
        msg: `Selesai! ${foundKanjiCount} kata ditemukan bentuk Kanji & Furigananya. Periksa hasilnya lalu klik "Simpan Terpilih".`,
        tone: 'info',
      })
    }
  }

  const handleSaveSelected = async () => {
    if (savingRef.current || saving || running) return

    const saveRequests =
      mode === 'sentences'
        ? sentenceItems
            .filter((it) => it.selected && it.status === 'done')
            .map((it) => async () => {
              const payload: Record<string, unknown> = {
                id: it.row.id,
                wordHints: it.hints,
              }
              if (it.applySpacing && it.spacedSentence) {
                payload.sentence = it.spacedSentence
              }
              if (isJapanese) {
                payload.kanjiSentence = it.kanjiSentence?.trim() || null
                payload.furigana = it.furigana?.trim() || null
              }
              return fetch('/api/admin/sentences', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              })
            })
        : wordItems
            .filter((it) => it.selected && it.status === 'done')
            .map((it) => async () =>
              fetch('/api/admin/hiragana-words', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: it.row.id,
                  kanji: it.kanji.trim() || null,
                  furigana: it.furigana.trim() || null,
                }),
              }),
            )

    if (saveRequests.length === 0) return

    savingRef.current = true
    setSaving(true)
    setNotice({
      msg: `Menyimpan ${saveRequests.length} data di latar belakang...`,
      tone: 'busy',
    })
    onNotify(`Penyimpanan ${saveRequests.length} data berjalan di latar belakang.`)
    onClose()

    let savedCount = 0
    let failCount = 0
    let nextIndex = 0

    try {
      const saveWorker = async () => {
        while (true) {
          const index = nextIndex
          nextIndex += 1
          if (index >= saveRequests.length) return

          try {
            const res = await saveRequests[index]()
            if (res.ok) savedCount += 1
            else failCount += 1
          } catch {
            failCount += 1
          }
        }
      }

      await Promise.all(
        Array.from(
          { length: Math.min(5, saveRequests.length) },
          () => saveWorker(),
        ),
      )

      if (savedCount > 0) {
        onNotify(
          failCount > 0
            ? `${savedCount} data berhasil disimpan (${failCount} gagal).`
            : `${savedCount} data berhasil disimpan!`,
          failCount > 0,
        )
        onSaved(savedCount)
      } else {
        onNotify('Tidak ada data yang berhasil disimpan.', true)
      }
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const selectedSaveCount =
    mode === 'sentences'
      ? sentenceItems.filter((it) => it.selected && it.status === 'done').length
      : wordItems.filter((it) => it.selected && it.status === 'done').length
  const failedSentenceCount = sentenceItems.filter((it) => it.status === 'error').length
  const totalCount = mode === 'sentences' ? sentenceItems.length : wordItems.length

  return (
    <AdminModal
      open={open}
      maxWidthClass="max-w-4xl"
      title={
        mode === 'sentences'
          ? `Isi Arti Per Kata Otomatis (${totalCount} Kalimat)`
          : `Lengkapi Kanji & Furigana (${totalCount} Kosakata)`
      }
      subtitle={
        mode === 'sentences'
          ? 'Hasil dapat Anda tinjau dan perbaiki terlebih dahulu sebelum disimpan ke daftar kalimat.'
          : 'Tentukan Kanji & Furigana sekaligus, lalu tinjau pratinjau sebelum disimpan.'
      }
      onClose={() => {
        if (running) cancelRef.current = true
        onClose()
      }}
    >
      <div className="space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#fff4f5] border border-[#f0dce0] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedModel}
              disabled={running}
              onChange={(e) => setSelectedModel(e.target.value)}
              aria-label="Pilih sumber bantuan otomatis"
              className="rounded-full border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs font-semibold text-[#2b171b] outline-none focus:ring-2 focus:ring-[#7d061d]/15"
            >
              {modelOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            {running ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-800 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Hentikan ({progressText || 'Memproses...'})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    mode === 'sentences'
                      ? void runSentenceBatch(false)
                      : void runWordBatch()
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#004a47] cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  Mulai Proses Otomatis
                </button>
                {mode === 'sentences' && failedSentenceCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void runSentenceBatch(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Coba Ulang yang Gagal ({failedSentenceCount})
                  </button>
                )}
              </>
            )}
          </div>
          {running && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7d061d]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {progressText}
            </span>
          )}
        </div>

        {notice && (
          <p
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              notice.tone === 'error'
                ? 'bg-red-50 text-red-800 border border-red-200'
                : notice.tone === 'busy'
                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                  : 'bg-[#005e5a]/10 text-[#004441] border border-[#005e5a]/20'
            }`}
          >
            {notice.msg}
          </p>
        )}

        {/* Review Items */}
        <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
          {mode === 'sentences'
            ? sentenceItems.map((it, idx) => (
                <div
                  key={it.row.id}
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                    it.status === 'error'
                      ? 'border-amber-300 bg-amber-50/50'
                      : it.selected && it.status === 'done'
                        ? 'border-[#005e5a]/40 bg-white'
                        : 'border-[#f0dce0] bg-[#fffafb]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={it.status !== 'done'}
                        checked={it.selected}
                        onChange={(e) =>
                          setSentenceItems((prev) =>
                            prev.map((x, k) =>
                              k === idx ? { ...x, selected: e.target.checked } : x,
                            ),
                          )
                        }
                        className="mt-1"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className={`text-sm font-extrabold text-[#2b171b] ${isJapanese ? 'font-jp-sans' : ''}`}>
                          {it.row.sentence}
                        </p>
                        <p className="text-xs text-[#6f4e56]">{it.row.meaningId}</p>
                      </div>
                    </label>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {it.status === 'idle' && (
                        <span className="rounded-full bg-[#f4e4e7] px-2.5 py-0.5 text-[10px] font-bold text-[#6f4e56]">
                          Menunggu
                        </span>
                      )}
                      {it.status === 'loading' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[10px] font-bold text-[#7d061d]">
                          <Loader2 className="w-3 h-3 animate-spin" /> Memproses...
                        </span>
                      )}
                      {it.status === 'done' && (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#005e5a]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#004441]">
                            <CheckCircle2 className="w-3 h-3" /> {it.hints.length} kata
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSentenceItems((prev) =>
                                prev.map((x, k) =>
                                  k === idx ? { ...x, editing: !x.editing } : x,
                                ),
                              )
                            }
                            className="rounded-full bg-[#fff0ef] px-2.5 py-0.5 text-[10px] font-bold text-[#7d061d] hover:bg-[#ffe4e2] cursor-pointer"
                          >
                            {it.editing ? 'Tutup Ubah' : 'Ubah'}
                          </button>
                        </>
                      )}
                      {it.status === 'error' && (
                        <button
                          type="button"
                          disabled={running}
                          onClick={() => void retrySingleSentence(idx)}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Coba Lagi
                        </button>
                      )}
                    </div>
                  </div>

                  {it.status === 'error' && it.errorMsg && (
                    <p className="text-[11px] font-semibold text-amber-900 pl-6">
                      {it.errorMsg}
                    </p>
                  )}

                  {it.status === 'done' && (
                    <div className="pl-6 space-y-2">
                      {it.spacedSentence && (
                        <label className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={it.applySpacing}
                            onChange={(e) =>
                              setSentenceItems((prev) =>
                                prev.map((x, k) =>
                                  k === idx ? { ...x, applySpacing: e.target.checked } : x,
                                ),
                              )
                            }
                          />
                          <span>
                            Rapikan spasi kalimat menjadi:{' '}
                            <strong className={isJapanese ? 'font-jp-sans' : ''}>
                              {it.spacedSentence}
                            </strong>
                          </span>
                        </label>
                      )}

                      {isJapanese && (it.kanjiSentence || it.furigana) && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#fff8f7] border border-[#f0dce0] px-2.5 py-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                            Kanji:
                          </span>
                          <FuriganaText
                            text={it.kanjiSentence || it.row.sentence}
                            furigana={it.furigana || it.row.sentence}
                            className="font-jp-serif text-sm font-bold text-[#2b171b]"
                          />
                        </div>
                      )}

                      <div className="rounded-xl bg-[#faf3f4] px-3 py-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56] mb-1">
                          Pratinjau (ketuk kata untuk cek arti):
                        </p>
                        <TappableHintText
                          text={it.hints.map((h) => h.token).join(' ')}
                          promptSide="target"
                          explicitHints={it.hints}
                          words={[]}
                          chars={[]}
                          materials={[]}
                          isJapanese={isJapanese}
                          showReadingAbove={isJapanese}
                          speakOnTap={false}
                          size="sm"
                        />
                      </div>

                      {it.editing && (
                        <div className="space-y-2.5 pt-1">
                          {isJapanese && (
                            <div className="rounded-xl border border-[#f0dce0] bg-[#fff8f7] p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                                  Ubah Kanji &amp; Furigana Kalimat
                                </span>
                                {(it.kanjiSentence?.trim() || it.furigana?.trim()) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? { ...x, kanjiSentence: null, furigana: null }
                                            : x,
                                        ),
                                      )
                                    }
                                    className="text-[10px] font-semibold text-[#9e2431] hover:underline cursor-pointer"
                                  >
                                    Kosongkan Kanji &amp; Furigana
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                                    Kalimat Versi Kanji (opsional)
                                  </label>
                                  <input
                                    value={it.kanjiSentence ?? ''}
                                    onChange={(e) =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? { ...x, kanjiSentence: e.target.value }
                                            : x,
                                        ),
                                      )
                                    }
                                    placeholder="Contoh: 林檎 が 美味しい です"
                                    className={`${fieldCls} font-jp-serif`}
                                  />
                                </div>
                                <div>
                                  <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                                    Furigana (format: Kanji[bacaan])
                                  </label>
                                  <input
                                    value={it.furigana ?? ''}
                                    onChange={(e) =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? { ...x, furigana: e.target.value }
                                            : x,
                                        ),
                                      )
                                    }
                                    placeholder="Contoh: 林檎[りんご] が 美味し[おい]い です"
                                    className={`${fieldCls} font-jp-serif`}
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="space-y-2">
                            <div className="hidden sm:grid grid-cols-12 gap-1.5 px-2 text-[9px] font-bold uppercase tracking-wide text-[#9a737c]">
                              <span className="col-span-3">Kata</span>
                              <span className="col-span-2">Bacaan</span>
                              <span className="col-span-3">Arti</span>
                              <span className="col-span-4">Catatan</span>
                            </div>
                            {it.hints.map((h, hIdx) => (
                              <div
                                key={hIdx}
                                className="space-y-1.5 rounded-xl border border-[#f0dce0] bg-white/70 p-2"
                              >
                                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-12">
                                  <input
                                    value={h.token}
                                    onChange={(e) =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? {
                                                ...x,
                                                hints: x.hints.map((hh, j) =>
                                                  j === hIdx ? { ...hh, token: e.target.value } : hh,
                                                ),
                                              }
                                            : x,
                                        ),
                                      )
                                    }
                                    placeholder="Kata"
                                    className={`${fieldCls} col-span-1 sm:col-span-3 ${isJapanese ? 'font-jp-sans' : ''}`}
                                  />
                                  <input
                                    value={h.romaji ?? ''}
                                    onChange={(e) =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? {
                                                ...x,
                                                hints: x.hints.map((hh, j) =>
                                                  j === hIdx ? { ...hh, romaji: e.target.value } : hh,
                                                ),
                                              }
                                            : x,
                                        ),
                                      )
                                    }
                                    placeholder="Bacaan"
                                    className={`${fieldCls} col-span-1 sm:col-span-2`}
                                  />
                                  <input
                                    value={h.meaning}
                                    onChange={(e) =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? {
                                                ...x,
                                                hints: x.hints.map((hh, j) =>
                                                  j === hIdx ? { ...hh, meaning: e.target.value } : hh,
                                                ),
                                              }
                                            : x,
                                        ),
                                      )
                                    }
                                    placeholder="Arti"
                                    className={`${fieldCls} col-span-1 sm:col-span-3`}
                                  />
                                  <input
                                    value={h.note ?? ''}
                                    onChange={(e) =>
                                      setSentenceItems((prev) =>
                                        prev.map((x, k) =>
                                          k === idx
                                            ? {
                                                ...x,
                                                hints: x.hints.map((hh, j) =>
                                                  j === hIdx ? { ...hh, note: e.target.value } : hh,
                                                ),
                                              }
                                            : x,
                                        ),
                                      )
                                    }
                                    placeholder="Catatan"
                                    className={`${fieldCls} col-span-2 sm:col-span-4`}
                                  />
                                </div>
                                {isJapanese && (
                                  <div className="grid grid-cols-1 gap-1.5 border-t border-[#f0dce0] pt-1.5 sm:grid-cols-2">
                                    <input
                                      value={h.kanji ?? ''}
                                      onChange={(e) =>
                                        setSentenceItems((prev) =>
                                          prev.map((x, k) =>
                                            k === idx
                                              ? {
                                                  ...x,
                                                  hints: x.hints.map((hh, j) =>
                                                    j === hIdx
                                                      ? { ...hh, kanji: e.target.value || undefined }
                                                      : hh,
                                                  ),
                                                }
                                              : x,
                                          ),
                                        )
                                      }
                                      placeholder="Kanji kata (opsional)"
                                      className={`${fieldCls} font-jp-serif text-[11px]`}
                                    />
                                    <input
                                      value={h.furigana ?? ''}
                                      onChange={(e) =>
                                        setSentenceItems((prev) =>
                                          prev.map((x, k) =>
                                            k === idx
                                              ? {
                                                  ...x,
                                                  hints: x.hints.map((hh, j) =>
                                                    j === hIdx
                                                      ? { ...hh, furigana: e.target.value || undefined }
                                                      : hh,
                                                  ),
                                                }
                                              : x,
                                          ),
                                        )
                                      }
                                      placeholder="Furigana kata (opsional)"
                                      className={`${fieldCls} font-jp-serif text-[11px]`}
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            : wordItems.map((it, idx) => (
                <div
                  key={it.row.id}
                  className={`rounded-2xl border p-3 transition ${
                    it.status === 'error'
                      ? 'border-amber-300 bg-amber-50/50'
                      : it.selected && it.status === 'done'
                        ? 'border-[#005e5a]/40 bg-white'
                        : 'border-[#f0dce0] bg-[#fffafb]'
                  }`}
                >
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <label className="col-span-12 sm:col-span-4 flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={it.status !== 'done'}
                        checked={it.selected}
                        onChange={(e) =>
                          setWordItems((prev) =>
                            prev.map((x, k) =>
                              k === idx ? { ...x, selected: e.target.checked } : x,
                            ),
                          )
                        }
                      />
                      <div className="min-w-0">
                        <p className="font-jp-serif text-base font-extrabold text-[#9e2431]">
                          {it.row.word}
                        </p>
                        <p className="text-[11px] text-[#6f4e56] truncate">
                          {it.row.romaji} • {it.row.meaningId}
                        </p>
                      </div>
                    </label>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                        Kanji
                      </label>
                      <input
                        value={it.kanji}
                        onChange={(e) =>
                          setWordItems((prev) =>
                            prev.map((x, k) =>
                              k === idx ? { ...x, kanji: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="—"
                        className={`${fieldCls} font-jp-serif`}
                      />
                    </div>
                    <div className="col-span-7 sm:col-span-3">
                      <label className="block text-[9px] font-bold uppercase text-[#9a737c] mb-0.5">
                        Furigana
                      </label>
                      <input
                        value={it.furigana}
                        onChange={(e) =>
                          setWordItems((prev) =>
                            prev.map((x, k) =>
                              k === idx ? { ...x, furigana: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="—"
                        className={`${fieldCls} font-jp-serif`}
                      />
                    </div>
                    <div className="col-span-12 sm:col-span-2 flex sm:justify-end">
                      {it.status === 'loading' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#7d061d]" />
                      ) : it.kanji.trim() || it.furigana.trim() ? (
                        <FuriganaText
                          text={it.kanji.trim() || it.row.word}
                          furigana={it.furigana.trim() || it.row.word}
                          className="font-jp-serif text-base font-bold text-[#2b171b]"
                        />
                      ) : it.status === 'done' ? (
                        <span className="text-[10px] font-semibold text-[#6f4e56]">
                          Tanpa Kanji
                        </span>
                      ) : it.status === 'error' ? (
                        <span className="text-[10px] font-bold text-amber-800">
                          {it.errorMsg || 'Gagal'}
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#9a737c]">Menunggu</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f0dce0]">
          <p className="text-xs font-semibold text-[#6f4e56]">
            {selectedSaveCount} data dicentang untuk disimpan
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (running) cancelRef.current = true
                onClose()
              }}
              className="rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe4e2] cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={running || saving || selectedSaveCount === 0}
              onClick={() => void handleSaveSelected()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-5 py-2 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {saving ? 'Menyimpan...' : `Simpan Terpilih (${selectedSaveCount})`}
            </button>
          </div>
        </div>
      </div>
    </AdminModal>
  )
}
