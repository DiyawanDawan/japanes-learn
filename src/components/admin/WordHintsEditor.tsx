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
import type { HiraganaWordRow } from './types'

const FREE_AI_MODELS = [
  { id: '', label: 'AI: Otomatis (Gratis)' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra 550B' },
  { id: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B A4B' },
  { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL' },
  { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3' },
  { id: 'particle-ai/particle-1:free', label: 'Particle-1' },
  { id: 'nvidia/nemotron-3.5-lightning:free', label: 'Nemotron 3.5 Lightning' },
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
  sourceText,
  languageCode,
  kanjiSourceText,
  meaningContext,
}: {
  value: WordHintEntry[]
  onChange: (next: WordHintEntry[]) => void
  sourceText: string
  languageCode?: string
  kanjiSourceText?: string
  meaningContext?: string
}) {
  const isJapanese = (languageCode || '').toLowerCase() === 'ja'
  const [open, setOpen] = useState(value.length > 0)
  const [loading, setLoading] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [selectedModel, setSelectedModel] = useState('')
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [statusIsError, setStatusIsError] = useState(false)
  const [previewIdx, setPreviewIdx] = useState<number | null>(null)
  const wordCacheRef = useRef<Map<string, HiraganaWordRow[]>>(new Map())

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
    if (previewIdx === idx) setPreviewIdx(null)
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
      setPreviewIdx(null)
      setStatusIsError(false)
      setStatusMsg(
        `${nextRows.length} token terdeteksi (${matchedCount} terisi otomatis dari DB). Lengkapi arti yang masih kosong.`,
      )
    } catch {
      setStatusIsError(true)
      setStatusMsg('Gagal mengambil kamus kosakata DB.')
    } finally {
      setLoading(false)
    }
  }

  const handleAiSplit = async () => {
    const text = sourceText.trim()
    if (!text) {
      setStatusIsError(true)
      setStatusMsg('Isi kalimat atau ungkapan utama terlebih dahulu.')
      return
    }
    const langKey = (languageCode || 'ja').toLowerCase()
    setAiLoading(true)
    setStatusIsError(false)
    setStatusMsg('Meminta bantuan OpenRouter AI sambil mencocokkan tabel kosakata DB...')
    try {
      const res = await fetch('/api/admin/word-hints/ai-split', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: langKey,
          sourceText: text,
          kanjiSourceText: kanjiSourceText?.trim() || undefined,
          meaningContext: meaningContext?.trim() || undefined,
          model: selectedModel || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok || !Array.isArray(json.data)) {
        setStatusIsError(true)
        setStatusMsg(json.message || 'Gagal memecah hint dengan AI.')
        return
      }
      setOpen(true)
      onChange(json.data)
      setPreviewIdx(null)
      const modelShort = String(json.modelUsed || '').split('/').pop() || json.modelUsed
      const stats = json.stats as { total?: number; dbMatched?: number; aiGenerated?: number } | undefined
      setStatusIsError(false)
      setStatusMsg(
        `${stats?.total ?? json.data.length} token selesai (${stats?.dbMatched ?? 0} cocok DB, ${stats?.aiGenerated ?? 0} dilengkapi AI • ${modelShort}). Silakan tinjau sebelum menyimpan.`,
      )
    } catch {
      setStatusIsError(true)
      setStatusMsg('Gagal terhubung ke endpoint AI OpenRouter.')
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <div className="sm:col-span-2 rounded-2xl border border-[#f0dce0] bg-[#fffafb] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#fff2f4] transition cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpenText className="w-3.5 h-3.5 text-[#7d061d] shrink-0" />
          <span className="text-xs font-bold text-[#2b171b] truncate">
            Petunjuk Arti Per Kata (Opsional — Gaya Duolingo)
          </span>
          <span className="rounded-full bg-[#f9eaed] px-2 py-0.5 text-[10px] font-bold text-[#7d061d] tabular-nums shrink-0">
            {filledCount} token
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
              Saat siswa mengetuk kata di soal, popover akan menampilkan bacaan, tulisan, dan artinya.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={loading || aiLoading}
                onClick={() => void handleAutoFillFromDb()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3 h-3" />
                {loading ? 'Mencocokkan...' : 'Pecah & Isi Otomatis dari Kosakata DB'}
              </button>
              <select
                value={selectedModel}
                disabled={aiLoading}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Pilih model OpenRouter gratis"
                className="rounded-full border border-[#e7cdd2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2b171b] outline-none focus:ring-2 focus:ring-[#7d061d]/15"
              >
                {FREE_AI_MODELS.map((m) => (
                  <option key={m.id || 'auto'} value={m.id}>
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
                {aiLoading ? 'Memproses AI...' : 'Bantu Pecah (AI)'}
              </button>
              <button
                type="button"
                onClick={addEmptyRow}
                className="inline-flex items-center gap-1 rounded-full bg-[#fff0ef] px-3 py-1.5 text-[11px] font-semibold text-[#251818] hover:bg-[#ffe4e2] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                Tambah Token
              </button>
            </div>
          </div>

          {statusMsg && (
            <p
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
                statusIsError
                  ? 'bg-red-50 text-red-800 border border-red-200/80'
                  : 'bg-[#f9eaed] text-[#7d061d]'
              }`}
            >
              {statusMsg}
            </p>
          )}

          {value.length === 0 ? (
            <p className="rounded-xl bg-[#faf3f4] px-3 py-3 text-center text-[11px] text-[#6f4e56]">
              Belum ada petunjuk manual. Jika dikosongkan, aplikasi tetap mencoba mencocokkan kata otomatis dari Kosakata DB.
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
                      Token *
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
                      title="Hapus token"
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
                Pratinjau Popover (klik kata untuk melihat arti):
              </p>
              <div className="flex flex-wrap items-end gap-2">
                {value.map((item, idx) => {
                  if (!item.token.trim()) return null
                  const hasMeaning = Boolean(item.meaning.trim())
                  const isActive = previewIdx === idx
                  return (
                    <div key={idx} className="relative inline-flex flex-col items-center">
                      {item.romaji?.trim() && (
                        <span className="text-[9px] font-semibold text-[#6f4e56] leading-none mb-0.5">
                          {item.romaji.trim()}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={!hasMeaning}
                        onClick={() => setPreviewIdx(isActive ? null : idx)}
                        className={`px-1 py-0.5 text-sm font-bold leading-tight transition ${
                          isJapanese ? 'font-jp-sans' : ''
                        } ${
                          hasMeaning
                            ? `border-b-2 border-dashed cursor-pointer ${
                                isActive
                                  ? 'border-[#7d061d] text-[#7d061d] bg-[#7d061d]/10 rounded-t'
                                  : 'border-[#9a737c] text-[#2b171b] hover:border-[#7d061d] hover:text-[#7d061d]'
                              }`
                            : 'text-[#6f4e56] cursor-default'
                        }`}
                      >
                        {item.token}
                      </button>
                      {isActive && hasMeaning && (
                        <div className="absolute left-1/2 top-full z-20 mt-2 w-56 max-w-[80vw] -translate-x-1/2 rounded-xl border border-[#e7cdd2] bg-white p-2.5 text-center shadow-lg">
                          <div className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-[#e7cdd2] bg-white" />
                          {item.romaji?.trim() && (
                            <p className="text-[10px] font-semibold text-[#6f4e56]">
                              {item.romaji.trim()}
                            </p>
                          )}
                          <p className={`text-base font-extrabold text-[#2b171b] ${isJapanese ? 'font-jp-sans' : ''}`}>
                            {item.token}
                            {isJapanese && item.kanji?.trim() && item.kanji.trim() !== item.token.trim() && (
                              <span className="ml-1 text-xs font-semibold text-[#7d061d]">
                                ({item.kanji.trim()})
                              </span>
                            )}
                          </p>
                          <div className="my-1.5 h-px bg-[#f0dce0]" />
                          <p className="text-xs font-bold text-[#005e5a]">
                            {item.meaning.trim()}
                          </p>
                          {item.note?.trim() && (
                            <p className="mt-0.5 text-[10px] text-[#6f4e56]">
                              {item.note.trim()}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
