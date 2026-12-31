'use client'

import {
  ArrowLeftRight,
  CheckSquare,
  Keyboard,
  Lock,
  MessageSquareText,
  PenTool,
  Puzzle,
  Save,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { RequestAccessModal } from './AdminCollaboratorsTab'
import JapanLoading from './JapanLoading'
import type { ChallengeConfigRow, LanguagePermissions, LanguageRow } from './types'

type ChallengeToggleKey =
  | 'enableChooseChar'
  | 'enableMatchPairs'
  | 'enableDrawChar'
  | 'enableArrangeWord'
  | 'enableTypeRomaji'
  | 'enableArrangeSentence'

function getChallengeItems(
  isJa: boolean,
  langName: string,
  enableWritingCanvas: boolean,
): Array<{
  key: ChallengeToggleKey
  glyph: string
  icon: typeof CheckSquare
  label: string
  desc: string
  badge: string
}> {
  const items: Array<{
    key: ChallengeToggleKey
    glyph: string
    icon: typeof CheckSquare
    label: string
    desc: string
    badge: string
  }> = [
    {
      key: 'enableChooseChar',
      glyph: '選',
      icon: CheckSquare,
      label: isJa ? 'Pilih Karakter' : 'Pilih Jawaban',
      desc: isJa
        ? 'Tampilkan romaji, pemain memilih 1 dari 4 huruf Hiragana.'
        : `Tampilkan petunjuk/arti, pemain memilih 1 dari 4 opsi ${langName}.`,
      badge: isJa ? 'HURUF' : 'PILIHAN',
    },
    {
      key: 'enableMatchPairs',
      glyph: '組',
      icon: ArrowLeftRight,
      label: isJa ? 'Pasangkan Kartu' : 'Pasangkan Kata & Arti',
      desc: isJa
        ? 'Pasangkan 4–5 huruf Hiragana dengan bacaan romajinya.'
        : `Pasangkan 4–5 kosakata ${langName} dengan artinya.`,
      badge: isJa ? 'HURUF' : 'PASANGAN',
    },
  ]

  if (isJa || enableWritingCanvas) {
    items.push({
      key: 'enableDrawChar',
      glyph: '書',
      icon: PenTool,
      label: 'Kanvas Menulis',
      desc: 'Latih goresan karakter langsung di kanvas dengan koreksi otomatis.',
      badge: 'MENULIS',
    })
  }

  items.push(
    {
      key: 'enableArrangeWord',
      glyph: '語',
      icon: Puzzle,
      label: 'Susun Kata',
      desc: isJa
        ? 'Tampilkan arti + romaji, pemain menyusun potongan huruf menjadi kata (dari bank Kosakata).'
        : `Tampilkan arti Indonesia, pemain menyusun potongan kata ${langName} (dari bank Kosakata).`,
      badge: 'KATA',
    },
    {
      key: 'enableTypeRomaji',
      glyph: '打',
      icon: Keyboard,
      label: isJa ? 'Tulis Romaji' : 'Ketik Jawaban',
      desc: isJa
        ? 'Tampilkan kata/huruf Hiragana, pemain mengetik bacaan romajinya.'
        : `Tampilkan arti Indonesia, pemain mengetik kata ${langName} yang tepat.`,
      badge: isJa ? 'ROMAJI' : 'KETIK',
    },
    {
      key: 'enableArrangeSentence',
      glyph: '文',
      icon: MessageSquareText,
      label: 'Susun Kalimat',
      desc: isJa
        ? 'Tampilkan romaji + arti Indonesia, pemain menyusun potongan kata Jepang (dari bank Kalimat Baca).'
        : `Tampilkan arti Indonesia, pemain menyusun potongan kata menjadi kalimat ${langName} (dari bank Kalimat Baca).`,
      badge: 'KALIMAT',
    },
  )

  return items
}

export default function AdminChallengeTab({
  onNotify,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
}: {
  onNotify: (msg: string, isError?: boolean) => void
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
}) {
  const [form, setForm] = useState<ChallengeConfigRow>({
    id: 'default',
    enableChooseChar: true,
    enableMatchPairs: true,
    enableDrawChar: true,
    enableArrangeWord: true,
    enableTypeRomaji: true,
    enableArrangeSentence: true,
    focusQuestionCount: 10,
    lessonCharCount: 5,
    wordQuestionCount: 2,
    sentenceQuestionCount: 1,
    selectedWordIds: [],
    selectedSentenceIds: [],
  })
  const isJa = selectedLang === 'ja'
  const activeLanguage = languages.find((l) => l.code === selectedLang)
  const langName = activeLanguage?.name ?? (isJa ? 'Bahasa Jepang' : selectedLang.toUpperCase())
  const enableWritingCanvas = activeLanguage?.uiConfig?.enableWritingCanvas ?? isJa
  const challengeItems = getChallengeItems(isJa, langName, enableWritingCanvas)

  const [words, setWords] = useState<Array<{ id: string; word: string; romaji: string; phonetic?: string | null; meaningId: string }>>([])
  const [wordPage, setWordPage] = useState(1)
  const [wordTotal, setWordTotal] = useState(0)
  const [wordTotalPages, setWordTotalPages] = useState(1)
  const [loadingWords, setLoadingWords] = useState(false)

  const [sentences, setSentences] = useState<Array<{ id: string; sentence: string; romaji: string; meaningId: string }>>([])
  const [sentencePage, setSentencePage] = useState(1)
  const [sentenceTotal, setSentenceTotal] = useState(0)
  const [sentenceTotalPages, setSentenceTotalPages] = useState(1)
  const [loadingSentences, setLoadingSentences] = useState(false)

  const [langPermissions, setLangPermissions] = useState<LanguagePermissions | null>(null)
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const [wordSearch, setWordSearch] = useState('')
  const [debouncedWordSearch, setDebouncedWordSearch] = useState('')
  const [sentenceSearch, setSentenceSearch] = useState('')
  const [debouncedSentenceSearch, setDebouncedSentenceSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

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

  useEffect(() => {
    setLoading(true)
    setWordPage(1)
    setSentencePage(1)
    fetch(`/api/admin/challenge-config?lang=${encodeURIComponent(selectedLang)}`)
      .then((r) => r.json())
      .then((cfgJson) => {
        if (cfgJson.ok && cfgJson.data) {
          if (cfgJson.permissions) setLangPermissions(cfgJson.permissions)
          setForm({
            id: cfgJson.data.id || 'default',
            enableChooseChar: Boolean(cfgJson.data.enableChooseChar ?? true),
            enableMatchPairs: Boolean(cfgJson.data.enableMatchPairs ?? true),
            enableDrawChar: Boolean(cfgJson.data.enableDrawChar ?? true),
            enableArrangeWord: Boolean(cfgJson.data.enableArrangeWord ?? true),
            enableTypeRomaji: Boolean(cfgJson.data.enableTypeRomaji ?? true),
            enableArrangeSentence: Boolean(cfgJson.data.enableArrangeSentence ?? true),
            focusQuestionCount: Number(cfgJson.data.focusQuestionCount ?? 10),
            lessonCharCount: Number(cfgJson.data.lessonCharCount ?? 5),
            wordQuestionCount: Number(cfgJson.data.wordQuestionCount ?? 2),
            sentenceQuestionCount: Number(cfgJson.data.sentenceQuestionCount ?? 1),
            selectedWordIds: Array.isArray(cfgJson.data.selectedWordIds) ? cfgJson.data.selectedWordIds : [],
            selectedSentenceIds: Array.isArray(cfgJson.data.selectedSentenceIds) ? cfgJson.data.selectedSentenceIds : [],
          })
        } else {
          onNotify(cfgJson.message || 'Gagal memuat pengaturan challenge.', true)
        }
      })
      .catch(() => onNotify('Gagal terhubung ke server.', true))
      .finally(() => setLoading(false))
  }, [onNotify, selectedLang])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: selectedLang,
      page: String(wordPage),
      limit: '20',
    })
    if (debouncedWordSearch) params.set('q', debouncedWordSearch)
    setLoadingWords(true)
    fetch(`/api/admin/hiragana-words?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.ok) return
        setWords(Array.isArray(json.data) ? json.data : [])
        setWordTotal(Number(json.total ?? 0))
        setWordTotalPages(Number(json.totalPages ?? 1))
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingWords(false)
      })
    return () => controller.abort()
  }, [selectedLang, wordPage, debouncedWordSearch])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({
      lang: selectedLang,
      page: String(sentencePage),
      limit: '20',
    })
    if (debouncedSentenceSearch) params.set('q', debouncedSentenceSearch)
    setLoadingSentences(true)
    fetch(`/api/admin/sentences?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.ok) return
        setSentences(Array.isArray(json.data) ? json.data : [])
        setSentenceTotal(Number(json.total ?? 0))
        setSentenceTotalPages(Number(json.totalPages ?? 1))
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSentences(false)
      })
    return () => controller.abort()
  }, [selectedLang, sentencePage, debouncedSentenceSearch])

  const handleSave = async () => {
    const activeCount = challengeItems.filter((i) => form[i.key]).length
    if (activeCount === 0) {
      onNotify('Minimal satu jenis tantangan harus aktif.', true)
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/challenge-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, lang: selectedLang }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify(`Pengaturan Challenge ${langName} tersimpan & langsung berlaku di aplikasi.`)
      } else {
        onNotify(json.message || 'Gagal menyimpan pengaturan.', true)
      }
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <JapanLoading message={`Memuat pengaturan Challenge ${langName}...`} />
  }

  const enabledCount = challengeItems.filter((i) => form[i.key]).length
  const canEdit = Boolean(langPermissions?.canEditLanguage)

  return (
    <div className="space-y-4">
      {!canEdit && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span className="inline-flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              <strong>Mode Lihat Saja</strong> — Anda belum memiliki izin untuk mengubah pengaturan Challenge bahasa ini.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setRequestAccessOpen(true)}
            className="rounded-full bg-[#7d061d] px-3 py-1 text-xs font-semibold text-white hover:bg-[#9e2431] cursor-pointer"
          >
            Minta Akses Edit
          </button>
        </div>
      )}
      <div className="rounded-3xl border border-[#f0dce0] bg-white p-5 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#9e2431]">
            Pengaturan Sesi Challenge ({langName})
          </p>
          {!canEdit && (
            <span
              title="Akses hanya lihat (Read Only)"
              className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0"
            >
              <Lock className="w-3 h-3" />
              Lihat Saja
            </span>
          )}
        </div>
        <h2 className="text-base font-bold text-[#2b171b]">
          Variasi Tantangan {langName} ({enabledCount}/{challengeItems.length} aktif)
        </h2>
        <p className="text-xs text-[#6f4e56]">
          {isJa
            ? 'Pilih jenis tantangan yang muncul saat pemain menekan Pelajari Karakternya di aplikasi mobile. Isi kata & kalimat diambil langsung dari tab Kosakata dan Kalimat Baca.'
            : `Pilih jenis tantangan yang muncul saat pemain berlatih ${langName} di aplikasi mobile. Isi kata & kalimat diambil dari tab Kosakata dan Kalimat Baca.`}
        </p>
      </div>

      <div className="rounded-3xl border border-[#f0dce0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#9e2431]">
              Pengaturan Jumlah Soal
            </p>
            <h3 className="text-sm font-bold text-[#2b171b]">
              Durasi &amp; Jumlah Soal per Sesi
            </h3>
            <p className="text-xs text-[#6f4e56]">
              {isJa
                ? 'Atur berapa banyak soal yang dibuat saat pemain membuka Challenge 1 Huruf di Tabel Gojūon atau sesi Pelajari Karakternya.'
                : `Atur berapa banyak soal yang dibuat dalam satu sesi latihan ${langName}.`}
            </p>
          </div>
          {!canEdit && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0">
              <Lock className="w-3 h-3" />
              Lihat Saja
            </span>
          )}
        </div>
        <fieldset disabled={!canEdit} className="grid grid-cols-1 md:grid-cols-2 gap-4 disabled:opacity-75">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#2b171b]">
              {isJa ? 'Jumlah Soal Challenge 1 Huruf (1–30)' : 'Jumlah Soal per Sesi Latihan (1–30)'}
            </span>
            <input
              type="number"
              min={1}
              max={30}
              value={form.focusQuestionCount}
              onChange={(e) => {
                const v = Number(e.target.value)
                setForm((prev) => ({
                  ...prev,
                  focusQuestionCount: Number.isFinite(v) ? v : 10,
                }))
              }}
              className="w-full rounded-xl border border-[#e5cfd3] bg-[#fffafb] px-3 py-2 text-sm font-bold text-[#2b171b] outline-none focus:border-[#9e2431]"
            />
            <span className="block text-[11px] text-[#6f4e56]">
              Default: 10 soal (diulang dari jenis tantangan aktif dengan variasi kata &amp; kalimat).
            </span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#2b171b]">
              Jumlah Huruf di Sesi Pelajari Karakter (1–15)
            </span>
            <input
              type="number"
              min={1}
              max={15}
              value={form.lessonCharCount}
              onChange={(e) => {
                const v = Number(e.target.value)
                setForm((prev) => ({
                  ...prev,
                  lessonCharCount: Number.isFinite(v) ? v : 5,
                }))
              }}
              className="w-full rounded-xl border border-[#e5cfd3] bg-[#fffafb] px-3 py-2 text-sm font-bold text-[#2b171b] outline-none focus:border-[#9e2431]"
            />
            <span className="block text-[11px] text-[#6f4e56]">
              Default: 5 huruf per sesi tombol Pelajari Karakternya.
            </span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#2b171b]">
              Jumlah Soal Kata per Sesi (0–15)
            </span>
            <input
              type="number"
              min={0}
              max={15}
              value={form.wordQuestionCount}
              onChange={(e) => {
                const v = Number(e.target.value)
                setForm((prev) => ({
                  ...prev,
                  wordQuestionCount: Number.isFinite(v) ? v : 2,
                }))
              }}
              className="w-full rounded-xl border border-[#e5cfd3] bg-[#fffafb] px-3 py-2 text-sm font-bold text-[#2b171b] outline-none focus:border-[#9e2431]"
            />
            <span className="block text-[11px] text-[#6f4e56]">
              Batas soal Susun Kata &amp; Tulis Romaji dalam satu sesi (default: 2).
            </span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#2b171b]">
              Jumlah Soal Kalimat per Sesi (0–10)
            </span>
            <input
              type="number"
              min={0}
              max={10}
              value={form.sentenceQuestionCount}
              onChange={(e) => {
                const v = Number(e.target.value)
                setForm((prev) => ({
                  ...prev,
                  sentenceQuestionCount: Number.isFinite(v) ? v : 1,
                }))
              }}
              className="w-full rounded-xl border border-[#e5cfd3] bg-[#fffafb] px-3 py-2 text-sm font-bold text-[#2b171b] outline-none focus:border-[#9e2431]"
            />
            <span className="block text-[11px] text-[#6f4e56]">
              Batas soal Susun Kalimat dalam satu sesi (default: 1).
            </span>
          </label>
        </fieldset>
      </div>

      <div className="rounded-3xl border border-[#f0dce0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#9e2431]">
              Rekomendasi &amp; Pilihan Materi
            </p>
            <h3 className="text-sm font-bold text-[#2b171b]">
              Pilih Kata &amp; Kalimat untuk Challenge
            </h3>
            <p className="text-xs text-[#6f4e56]">
              Jika tidak ada yang dicentang, aplikasi otomatis memilih dari seluruh bank Kosakata &amp; Kalimat Baca yang cocok.
            </p>
          </div>
          {!canEdit && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#f4e4e7] px-2.5 py-1 text-[11px] font-semibold text-[#6f4e56] whitespace-nowrap shrink-0">
              <Lock className="w-3 h-3" />
              Lihat Saja
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#f0dce0] bg-[#fffafb] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#2b171b]">
                Kata Pilihan ({form.selectedWordIds.length === 0 ? 'Otomatis semua' : `${form.selectedWordIds.length} dipilih`})
              </p>
              {canEdit && form.selectedWordIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, selectedWordIds: [] }))}
                  className="text-[11px] font-bold text-[#9e2431] hover:underline cursor-pointer"
                >
                  Reset ke Otomatis
                </button>
              )}
            </div>
            <input
              type="text"
              value={wordSearch}
              onChange={(e) => setWordSearch(e.target.value)}
              placeholder="Cari kata atau arti..."
              className="w-full rounded-xl border border-[#e5cfd3] bg-white px-3 py-1.5 text-xs text-[#2b171b] outline-none focus:border-[#9e2431]"
            />
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {words.map((w) => {
                const active = form.selectedWordIds.includes(w.id)
                return (
                  <label
                    key={w.id}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                      canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'
                    } ${
                      active ? 'border-[#9e2431] bg-[#fff0f2]' : 'border-[#efe0e3] bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={active}
                      onChange={() => {
                        if (!canEdit) return
                        setForm((prev) => ({
                          ...prev,
                          selectedWordIds: active
                            ? prev.selectedWordIds.filter((id) => id !== w.id)
                            : [...prev.selectedWordIds, w.id],
                        }))
                      }}
                      className="accent-[#9e2431]"
                    />
                    <span className="font-bold text-[#2b171b]">{w.word}</span>
                    <span className="text-[#6f4e56] truncate">
                      {isJa
                        ? `(${w.romaji}) — ${w.meaningId}`
                        : w.phonetic
                          ? `(${w.phonetic}) — ${w.meaningId}`
                          : `— ${w.meaningId}`}
                    </span>
                  </label>
                )
              })}
              {!loadingWords && words.length === 0 && (
                <p className="text-xs text-[#6f4e56] py-2">Tidak ada kosakata yang cocok.</p>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#6f4e56] tabular-nums">
              <span>{wordTotal.toLocaleString('id-ID')} data</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={loadingWords || wordPage <= 1}
                  onClick={() => setWordPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#e5cfd3] bg-white px-2 py-0.5 font-semibold text-[#2b171b] disabled:opacity-40 cursor-pointer"
                >
                  &lt; Prev
                </button>
                <span className="font-bold">
                  {wordPage} / {Math.max(1, wordTotalPages)}
                </span>
                <button
                  type="button"
                  disabled={loadingWords || wordPage >= wordTotalPages}
                  onClick={() => setWordPage((p) => Math.min(wordTotalPages, p + 1))}
                  className="rounded-lg border border-[#e5cfd3] bg-white px-2 py-0.5 font-semibold text-[#2b171b] disabled:opacity-40 cursor-pointer"
                >
                  Next &gt;
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#f0dce0] bg-[#fffafb] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#2b171b]">
                Kalimat Pilihan ({form.selectedSentenceIds.length === 0 ? 'Otomatis semua' : `${form.selectedSentenceIds.length} dipilih`})
              </p>
              {canEdit && form.selectedSentenceIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, selectedSentenceIds: [] }))}
                  className="text-[11px] font-bold text-[#9e2431] hover:underline cursor-pointer"
                >
                  Reset ke Otomatis
                </button>
              )}
            </div>
            <input
              type="text"
              value={sentenceSearch}
              onChange={(e) => setSentenceSearch(e.target.value)}
              placeholder="Cari kalimat atau arti..."
              className="w-full rounded-xl border border-[#e5cfd3] bg-white px-3 py-1.5 text-xs text-[#2b171b] outline-none focus:border-[#9e2431]"
            />
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {sentences.map((s) => {
                const active = form.selectedSentenceIds.includes(s.id)
                return (
                  <label
                    key={s.id}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                      canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'
                    } ${
                      active ? 'border-[#9e2431] bg-[#fff0f2]' : 'border-[#efe0e3] bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={active}
                      onChange={() => {
                        if (!canEdit) return
                        setForm((prev) => ({
                          ...prev,
                          selectedSentenceIds: active
                            ? prev.selectedSentenceIds.filter((id) => id !== s.id)
                            : [...prev.selectedSentenceIds, s.id],
                        }))
                      }}
                      className="accent-[#9e2431]"
                    />
                    <span className="font-bold text-[#2b171b] truncate">{s.sentence}</span>
                    <span className="text-[#6f4e56] truncate">— {s.meaningId}</span>
                  </label>
                )
              })}
              {!loadingSentences && sentences.length === 0 && (
                <p className="text-xs text-[#6f4e56] py-2">Tidak ada kalimat baca yang cocok.</p>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#6f4e56] tabular-nums">
              <span>{sentenceTotal.toLocaleString('id-ID')} data</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={loadingSentences || sentencePage <= 1}
                  onClick={() => setSentencePage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#e5cfd3] bg-white px-2 py-0.5 font-semibold text-[#2b171b] disabled:opacity-40 cursor-pointer"
                >
                  &lt; Prev
                </button>
                <span className="font-bold">
                  {sentencePage} / {Math.max(1, sentenceTotalPages)}
                </span>
                <button
                  type="button"
                  disabled={loadingSentences || sentencePage >= sentenceTotalPages}
                  onClick={() => setSentencePage((p) => Math.min(sentenceTotalPages, p + 1))}
                  className="rounded-lg border border-[#e5cfd3] bg-white px-2 py-0.5 font-semibold text-[#2b171b] disabled:opacity-40 cursor-pointer"
                >
                  Next &gt;
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {challengeItems.map((item) => {
          const checked = form[item.key]
          const Icon = item.icon
          return (
            <button
              key={item.key}
              type="button"
              disabled={!canEdit}
              onClick={() => {
                if (!canEdit) return
                setForm((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
              }}
              className={`text-left rounded-2xl border p-4 transition flex items-start gap-3 ${
                canEdit ? 'cursor-pointer' : 'cursor-default'
              } ${
                checked
                  ? 'border-[#9e2431]/40 bg-[#fffafb] shadow-sm'
                  : 'border-dashed border-[#e2cfd3] bg-gray-50/70 opacity-75'
              }`}
            >
              <span
                className={`w-10 h-10 rounded-xl ${isJa ? 'font-jp-serif text-lg' : ''} font-bold flex items-center justify-center shrink-0 ${
                  checked ? 'bg-[#9e2431] text-white' : 'bg-[#e9dadc] text-[#6f4e56]'
                }`}
              >
                {isJa ? item.glyph : <Icon className="w-5 h-5" />}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#2b171b]">{item.label}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      checked
                        ? 'bg-[#005e5a]/10 text-[#005e5a]'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {checked ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                </div>
                <p className="text-xs text-[#6f4e56]">{item.desc}</p>
                <span className="inline-block rounded bg-[#f4e4e7] px-1.5 py-0.5 text-[9px] font-bold text-[#6f4e56]">
                  {item.badge}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-[#9e2431] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#821c27] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Challenge'}
          </button>
        </div>
      )}

      <RequestAccessModal
        open={requestAccessOpen}
        onClose={() => setRequestAccessOpen(false)}
        langCode={selectedLang}
        languageName={langName}
        defaultScope="full_language"
        onNotify={onNotify}
      />
    </div>
  )
}
