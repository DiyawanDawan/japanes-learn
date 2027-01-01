'use client'

import {
  BookOpenText,
  ChevronDown,
  ChevronUp,
  Database,
  Languages,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { WordHintEntry } from '@/types/curriculum'
import TappableHintText from '../learning/TappableHintText'
import type { HiraganaWordRow } from './types'

const FALLBACK_MODEL_OPTIONS = [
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

const fieldCls =
  'w-full rounded-lg bg-[#faf3f4] px-2.5 py-1.5 text-xs text-[#251818] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#7d061d]/15'

function stripPunctuation(raw: string): string {
  return raw.replace(/^[.,!?。？！、「」『』()（）[\]]+|[.,!?。？！、「」『』()（）[\]]+$/g, '').trim()
}

function splitTokensWithDb(
  sourceText: string,
  dbWords: HiraganaWordRow[],
): string[] {
  const cleaned = sourceText.trim()
  if (!cleaned) return []

  const spaceParts = cleaned
    .split(/\s+/)
    .map(stripPunctuation)
    .filter(Boolean)

  if (spaceParts.length >= 2) {
    return spaceParts
  }

  // Single unspaced expression: try greedy longest-match against DB vocabulary
  const target = spaceParts[0] ?? ''
  if (!target) return []

  const keys = Array.from(
    new Set(
      dbWords
        .flatMap((w) => [w.word?.trim(), w.kanji?.trim()])
        .filter((s): s is string => Boolean(s && s.length >= 1)),
    ),
  ).sort((a, b) => b.length - a.length)

  if (keys.length === 0) return [target]

  const matched: string[] = []
  let idx = 0
  let unknownBuf = ''

  while (idx < target.length) {
    let hit: string | null = null
    for (const k of keys) {
      if (target.startsWith(k, idx)) {
        hit = k
        break
      }
    }
    if (hit) {
      if (unknownBuf) {
        matched.push(unknownBuf)
        unknownBuf = ''
      }
      matched.push(hit)
      idx += hit.length
    } else {
      unknownBuf += target[idx]
      idx += 1
    }
  }
  if (unknownBuf) matched.push(unknownBuf)

  return matched.length > 0 ? matched : [target]
}

export default function WordHintsEditor({
  value,
  onChange,
  onAiKanjiSuggested,
  sourceText,
  languageCode,
  kanjiSourceText,
  meaningContext,
}: {
  value: WordHintEntry[]
  onChange: (next: WordHintEntry[]) => void
  onAiKanjiSuggested?: (suggested: {
    spacedSentence?: string | null
    kanjiSentence?: string | null
    furigana?: string | null
  }) => void
  sourceText: string
  languageCode?: string
  kanjiSourceText?: string
  meaningContext?: string
}) {
  const isJapanese = (languageCode || '').toLowerCase() === 'ja'
  const [open, setOpen] = useState(value.length > 0)
  const [loading, setLoading] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [selectedModel, setSelectedModel] = useState('auto')
  const [modelOptions, setModelOptions] = useState(FALLBACK_MODEL_OPTIONS)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<'info' | 'busy' | 'error'>('info')
  const [suggestedSpacing, setSuggestedSpacing] = useState<string | null>(null)
  const wordCacheRef = useRef<Map<string, HiraganaWordRow[]>>(new Map())

  useEffect(() => {
    let alive = true
    fetch('/api/admin/word-hints/ai-split')
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return
        if (json?.ok && Array.isArray(json.choices) && json.choices.length > 0) {
          setModelOptions(json.choices)
          setSelectedModel((prev) =>
            json.choices.some((c: { id: string }) => c.id === prev)
              ? prev
              : json.choices[0].id,
          )
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (value.length > 0 && !open) {
      setOpen(true)
    }
  }, [value.length, open])

  const filledCount = value.filter((item) => item.token.trim() && item.meaning.trim()).length

  const updateRow = (idx: number, patch: Partial<WordHintEntry>) => {
    onChange(value.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
  }

  const removeRow = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx))
  }

  const addEmptyRow = () => {
    setOpen(true)
    onChange([
      ...value,
      {
        token: '',
        ...(isJapanese ? { kanji: '', furigana: '' } : {}),
        romaji: '',
        meaning: '',
        note: '',
      },
    ])
  }

  const handleAutoFillFromDb = async () => {
    const text = sourceText.trim()
    if (!text) {
      setStatusTone('error')
      setStatusMsg('Isi kalimat atau ungkapan utama terlebih dahulu.')
      return
    }
    const langKey = (languageCode || 'ja').toLowerCase()
    setLoading(true)
    setStatusMsg(null)
    try {
      let dbWords = wordCacheRef.current.get(langKey)
      if (!dbWords) {
        const res = await fetch(
          `/api/admin/hiragana-words?all=1&lang=${encodeURIComponent(langKey)}`,
        )
        const json = await res.json()
        dbWords = res.ok && json.ok && Array.isArray(json.data) ? json.data : []
        wordCacheRef.current.set(langKey, dbWords ?? [])
      }

      const words = dbWords ?? []
      const lookup = new Map<string, HiraganaWordRow>()
      for (const w of words) {
        const wKey = w.word?.trim().toLowerCase()
        if (wKey && !lookup.has(wKey)) lookup.set(wKey, w)
        const kKey = w.kanji?.trim().toLowerCase()
        if (kKey && !lookup.has(kKey)) lookup.set(kKey, w)
      }

      const existingMap = new Map<string, WordHintEntry>()
      for (const item of value) {
        const key = item.token.trim().toLowerCase()
        if (key && !existingMap.has(key)) existingMap.set(key, item)
      }

      const tokens = splitTokensWithDb(text, words)
      const kanjiParts = (kanjiSourceText || '')
        .trim()
        .split(/\s+/)
        .map(stripPunctuation)
        .filter(Boolean)

      let matchedCount = 0
      const nextRows: WordHintEntry[] = tokens.map((tok, i) => {
        const key = tok.toLowerCase()
        const existing = existingMap.get(key)
        if (existing && existing.meaning.trim()) {
          matchedCount += 1
          return existing
        }

        const dbHit = lookup.get(key)
        if (dbHit) {
          matchedCount += 1
          return {
            token: tok,
            ...(isJapanese
              ? {
                  kanji:
                    dbHit.kanji?.trim() ||
                    (kanjiParts.length === tokens.length && kanjiParts[i] !== tok
                      ? kanjiParts[i]
                      : ''),
                  furigana: dbHit.furigana?.trim() || '',
                }
              : {}),
            romaji: dbHit.romaji?.trim() || '',
            meaning: dbHit.meaningId?.trim() || '',
            note: dbHit.wordType?.trim() || dbHit.category?.trim() || '',
          }
        }

        return {
          token: tok,
          ...(isJapanese
            ? {
                kanji:
                  kanjiParts.length === tokens.length && kanjiParts[i] !== tok
                    ? kanjiParts[i]
                    : '',
                furigana: '',
              }
            : {}),
          romaji: existing?.romaji ?? '',
          meaning: existing?.meaning ?? '',
          note: existing?.note ?? '',
        }
      })

      setOpen(true)
      onChange(nextRows)
      setStatusTone('info')
      setStatusMsg(
        `${nextRows.length} kata ditemukan (${matchedCount} sudah terisi otomatis). Lengkapi arti yang masih kosong.`,
      )
    } catch {
      setStatusTone('error')
      setStatusMsg('Gagal memuat daftar kosakata. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  const handleAiSplit = async () => {
    const text = sourceText.trim()
    if (!text) {
      setStatusTone('error')
      setStatusMsg('Isi kalimat atau ungkapan utama terlebih dahulu.')
      return
    }
    const langKey = (languageCode || 'ja').toLowerCase()
    setAiLoading(true)
    setStatusTone('info')
    setSuggestedSpacing(null)
    setStatusMsg(
      isJapanese
        ? 'Sedang menyiapkan arti per kata, Kanji, dan Furigana...'
        : 'Sedang menyiapkan arti per kata...',
    )
    try {
      const res = await fetch('/api/admin/word-hints/ai-split', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: langKey,
          sourceText: text,
          kanjiSourceText: kanjiSourceText?.trim() || undefined,
          meaningContext: meaningContext?.trim() || undefined,
          model: selectedModel,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !Array.isArray(json.data)) {
        const isBusy = Boolean(json?.busy || res.status === 429)
        setStatusTone(isBusy ? 'busy' : 'error')
        setStatusMsg(
          isBusy
            ? 'Layanan bantuan otomatis sedang ramai atau batas pemakaian sementara telah tercapai. Silakan tunggu sebentar, coba pilihan lain di samping tombol, atau gunakan "Isi dari Kamus Kosakata".'
            : json?.message ||
                'Bantuan otomatis belum berhasil memproses kalimat ini. Silakan coba lagi sebentar lagi.',
        )
        return
      }
      setOpen(true)
      onChange(json.data)

      const suggestedSpaced =
        typeof json.spacedSentence === 'string' && json.spacedSentence.trim()
          ? json.spacedSentence.trim()
          : null
      const suggestedKanji =
        typeof json.kanjiSentence === 'string' && json.kanjiSentence.trim()
          ? json.kanjiSentence.trim()
          : null
      const suggestedFurigana =
        typeof json.furigana === 'string' && json.furigana.trim()
          ? json.furigana.trim()
          : null
      if (isJapanese && onAiKanjiSuggested && (suggestedKanji || suggestedFurigana)) {
        onAiKanjiSuggested({
          kanjiSentence: suggestedKanji,
          furigana: suggestedFurigana,
        })
      }
      if (
        suggestedSpaced &&
        suggestedSpaced.replace(/\s+/g, '') === text.replace(/\s+/g, '') &&
        suggestedSpaced !== text &&
        onAiKanjiSuggested
      ) {
        setSuggestedSpacing(suggestedSpaced)
      }

      const filledExtras: string[] = []
      if (isJapanese && suggestedKanji) filledExtras.push('Kanji')
      if (isJapanese && suggestedFurigana) filledExtras.push('Furigana')
      const extraNote =
        filledExtras.length > 0 ? ` beserta ${filledExtras.join(' dan ')}` : ''
      const fallbackNote = json.usedFallback
        ? ' Pilihan utama sedang ramai, jadi kami alihkan otomatis.'
        : ''

      setStatusTone('info')
      setStatusMsg(
        `Berhasil! ${json.data.length} kata sudah dilengkapi${extraNote}.${fallbackNote} Silakan tinjau sebelum menyimpan.`,
      )
    } catch {
      setStatusTone('error')
      setStatusMsg('Koneksi bermasalah. Silakan coba lagi beberapa saat.')
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <div className="sm:col-span-2 rounded-2xl border border-[#f0dce0] bg-[#fffafb]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#fff2f4] transition cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpenText className="w-3.5 h-3.5 text-[#7d061d] shrink-0" />
          <span className="text-xs font-bold text-[#2b171b] truncate">
            Arti &amp; Penjelasan Per Kata (Opsional)
          </span>
          <span className="rounded-full bg-[#f9eaed] px-2 py-0.5 text-[10px] font-bold text-[#7d061d] tabular-nums shrink-0">
            {filledCount} kata
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#6f4e56] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#6f4e56] shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-[#f5e6e9]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[#6f4e56]">
              Saat siswa mengetuk kata di soal, akan muncul bacaan, tulisan, dan artinya.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={loading || aiLoading}
                onClick={() => void handleAutoFillFromDb()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3 h-3" />
                {loading ? 'Mencocokkan...' : 'Isi dari Kamus Kosakata'}
              </button>
              <select
                value={selectedModel}
                disabled={aiLoading}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Pilih sumber bantuan otomatis"
                className="rounded-full border border-[#e7cdd2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2b171b] outline-none focus:ring-2 focus:ring-[#7d061d]/15"
              >
                {modelOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loading || aiLoading}
                onClick={() => void handleAiSplit()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#005e5a] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#004a47] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {aiLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Languages className="w-3 h-3" />
                )}
                {aiLoading ? 'Memproses...' : 'Bantu Isi Otomatis (AI)'}
              </button>
              <button
                type="button"
                onClick={addEmptyRow}
                className="inline-flex items-center gap-1 rounded-full bg-[#fff0ef] px-3 py-1.5 text-[11px] font-semibold text-[#251818] hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                Tambah Kata
              </button>
            </div>
          </div>

          {statusMsg && (
            <p
              className={`rounded-xl px-3 py-2 text-[11px] font-semibold ${
                statusTone === 'error'
                  ? 'bg-red-50 text-red-800 border border-red-200/80'
                  : statusTone === 'busy'
                    ? 'bg-amber-50 text-amber-900 border border-amber-200/90'
                    : 'bg-[#f9eaed] text-[#7d061d]'
              }`}
            >
              {statusMsg}
            </p>
          )}

          {suggestedSpacing && onAiKanjiSuggested && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/90 border border-amber-200/90 px-3 py-2 text-[11px] text-amber-900">
              <span>
                Spasi kalimat belum sejajar dengan pecahan kata. Saran:{' '}
                <strong className={isJapanese ? 'font-jp-sans' : ''}>
                  {suggestedSpacing}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  onAiKanjiSuggested({ spacedSentence: suggestedSpacing })
                  setSuggestedSpacing(null)
                  setStatusMsg('Spasi kalimat berhasil diselaraskan dengan daftar kata.')
                }}
                className="rounded-full bg-amber-800 px-3 py-1 text-[10px] font-bold text-white hover:bg-amber-900 cursor-pointer whitespace-nowrap"
              >
                Rapikan Spasi
              </button>
            </div>
          )}

          {value.length === 0 ? (
            <p className="rounded-xl bg-[#faf3f4] px-3 py-3 text-center text-[11px] text-[#6f4e56]">
              Belum ada arti per kata. Jika dikosongkan, aplikasi tetap mencoba mencari artinya otomatis dari daftar kosakata.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {value.map((row, idx) => {
                const isMissingMeaning = !row.meaning.trim()
                return (
                <div
                  key={idx}
                  className={`grid grid-cols-12 gap-1.5 items-center rounded-xl border p-2 transition ${
                    isMissingMeaning
                      ? 'bg-amber-50/70 border-amber-300/80'
                      : 'bg-white border-[#f0dce0]'
                  }`}
                >
                  <div className={isJapanese ? 'col-span-4 sm:col-span-2' : 'col-span-5 sm:col-span-3'}>
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-[#9a737c] mb-0.5">
                      Kata *
                    </label>
                    <input
                      value={row.token}
                      onChange={(e) => updateRow(idx, { token: e.target.value })}
                      placeholder={isJapanese ? 'kata' : 'word'}
                      className={`${fieldCls} ${isJapanese ? 'font-jp-sans' : ''}`}
                    />
                  </div>
                  {isJapanese && (
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[9px] font-bold uppercase tracking-wider text-[#9a737c] mb-0.5">
                        Kanji
                      </label>
                      <input
                        value={row.kanji ?? ''}
                        onChange={(e) => updateRow(idx, { kanji: e.target.value })}
                        placeholder="opsional"
                        className={`${fieldCls} font-jp-serif`}
                      />
                    </div>
                  )}
                  <div className={isJapanese ? 'col-span-4 sm:col-span-2' : 'col-span-5 sm:col-span-3'}>
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-[#9a737c] mb-0.5">
                      {isJapanese ? 'Romaji' : 'Cara Baca'}
                    </label>
                    <input
                      value={row.romaji ?? ''}
                      onChange={(e) => updateRow(idx, { romaji: e.target.value })}
                      placeholder={isJapanese ? 'romaji' : 'pelafalan'}
                      className={fieldCls}
                    />
                  </div>
                  <div className={isJapanese ? 'col-span-6 sm:col-span-3' : 'col-span-6 sm:col-span-3'}>
                    <label
                      className={`block text-[9px] font-bold uppercase tracking-wider mb-0.5 ${
                        isMissingMeaning ? 'text-amber-800' : 'text-[#9a737c]'
                      }`}
                    >
                      Arti Indonesia *{isMissingMeaning ? ' (kosong)' : ''}
                    </label>
                    <input
                      value={row.meaning}
                      onChange={(e) => updateRow(idx, { meaning: e.target.value })}
                      placeholder="isi arti..."
                      className={`${fieldCls} ${isMissingMeaning ? 'bg-white ring-1 ring-amber-300' : ''}`}
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[9px] font-bold uppercase tracking-wider text-[#9a737c] mb-0.5">
                      Catatan
                    </label>
                    <input
                      value={row.note ?? ''}
                      onChange={(e) => updateRow(idx, { note: e.target.value })}
                      placeholder="jenis kata"
                      className={fieldCls}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end pt-3">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      title="Hapus kata"
                      className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                )
              })}
            </div>
          )}

          {filledCount > 0 && (
            <div className="rounded-xl bg-[#fff4f5] border border-[#f0dce0] px-3 py-2.5 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                Pratinjau (ketuk kata untuk melihat arti):
              </p>
              <TappableHintText
                text={value
                  .map((item) => item.token.trim())
                  .filter(Boolean)
                  .join(' ')}
                promptSide="target"
                explicitHints={value.filter(
                  (item) => item.token.trim() && item.meaning.trim(),
                )}
                words={[]}
                chars={[]}
                materials={[]}
                isJapanese={isJapanese}
                showReadingAbove={isJapanese}
                speakOnTap={false}
                size="sm"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
