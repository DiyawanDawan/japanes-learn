'use client'

import { ArrowLeft, Brain, CheckCircle2, Clock3, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HIRAGANA_WORDS, shuffleArray } from '../data/hiraganaData'
import type { HiraganaWordItem } from '../data/hiraganaData'
import { speakJapanese } from '../utils/sound'
import {
  getNextEasyIntervalDays,
  getReviewableWords,
  getVocabularyReviewStorageKey,
  parseVocabularyReviewRecords,
  scheduleVocabularyReview,
  VOCABULARY_REVIEW_SESSION_SIZE,
  type VocabularyReviewRating,
  type VocabularyReviewRecords,
} from '../utils/vocabularyReview'

function formatInterval(days: number) {
  return days === 1 ? '1 hari' : `${days} hari`
}

interface VocabularyReviewProps {
  playerKey: string
  isJapanese?: boolean
  onBackHome: () => void
}

function VocabularyReview({ playerKey, isJapanese = true, onBackHome }: VocabularyReviewProps) {
  const [records, setRecords] = useState<VocabularyReviewRecords>({})
  const [isLoaded, setIsLoaded] = useState(false)
  const [view, setView] = useState<'home' | 'card' | 'complete'>('home')
  const [queue, setQueue] = useState<HiraganaWordItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [easyCount, setEasyCount] = useState(0)
  const [againCount, setAgainCount] = useState(0)
  const [storageMessage, setStorageMessage] = useState('')
  const [sessionMessage, setSessionMessage] = useState('')

  const storageKey = getVocabularyReviewStorageKey(playerKey)

  useEffect(() => {
    setIsLoaded(false)
    setView('home')
    setShowAnswer(false)
    setStorageMessage('')

    try {
      setRecords(parseVocabularyReviewRecords(window.localStorage.getItem(storageKey)))
    } catch {
      setRecords({})
      setStorageMessage('Progres pengulangan tidak dapat dibaca; latihan tetap bisa digunakan.')
    }

    setIsLoaded(true)
  }, [storageKey])

  const unseenCount = HIRAGANA_WORDS.filter((word) => !records[word.word]).length
  const reviewedCount = HIRAGANA_WORDS.length - unseenCount
  const learnedCount = HIRAGANA_WORDS.filter(
    (word) => (records[word.word]?.repetitions ?? 0) >= 3,
  ).length
  const currentWord = queue[currentIndex]
  const nextEasyInterval = currentWord
    ? getNextEasyIntervalDays(records[currentWord.word])
    : 1

  const startSession = (includeAll = false) => {
    const available = includeAll
      ? shuffleArray(HIRAGANA_WORDS)
      : getReviewableWords(HIRAGANA_WORDS, records)
    const nextQueue = available.slice(0, VOCABULARY_REVIEW_SESSION_SIZE)

    if (nextQueue.length === 0) {
      setSessionMessage(
        'Belum ada kata baru atau yang waktunya diulang. Gunakan latihan acak untuk berlatih lagi.',
      )
      return
    }

    setSessionMessage('')
    setQueue(nextQueue)
    setCurrentIndex(0)
    setShowAnswer(false)
    setEasyCount(0)
    setAgainCount(0)
    setView('card')
  }

  const rateCurrentWord = (rating: VocabularyReviewRating) => {
    if (!currentWord) return

    const nextRecords = {
      ...records,
      [currentWord.word]: scheduleVocabularyReview(
        records[currentWord.word],
        rating,
      ),
    }

    setRecords(nextRecords)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextRecords))
      setStorageMessage('')
    } catch {
      setStorageMessage('Browser tidak dapat menyimpan progres; hasil ini hanya berlaku sementara.')
    }

    if (rating === 'easy') setEasyCount((count) => count + 1)
    else setAgainCount((count) => count + 1)

    if (currentIndex + 1 >= queue.length) {
      setView('complete')
    } else {
      setCurrentIndex((index) => index + 1)
      setShowAnswer(false)
    }
  }

  if (!isLoaded) {
    return (
      <div className="max-w-2xl mx-auto rounded-3xl bg-[#fffafb] p-8 text-center text-sm text-[#6f4e56]">
        Memuat progres kosakata...
      </div>
    )
  }

  if (view === 'complete') {
    return (
      <div className="max-w-2xl mx-auto rounded-3xl bg-[#fffafb] p-6 sm:p-8 text-center shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#b83b4a]/15 text-[#b83b4a] flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-widest text-[#b83b4a]">
            復習 • Sesi selesai
          </p>
          <h2 className="text-2xl font-bold text-[#2b171b]">Bagus, latihan selesai!</h2>
          <p className="text-sm text-[#6f4e56]">
            Kata yang sulit dijadwalkan ulang 10 menit lagi; kata yang mudah akan muncul lagi bertahap.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#b83b4a]/10 p-4">
            <p className="text-xs text-[#6f4e56]">Sudah hafal</p>
            <p className="text-2xl font-bold text-[#b83b4a]">{easyCount}</p>
          </div>
          <div className="rounded-2xl bg-[#c83e37]/10 p-4">
            <p className="text-xs text-[#6f4e56]">Perlu diulang</p>
            <p className="text-2xl font-bold text-[#c83e37]">{againCount}</p>
          </div>
        </div>
        {storageMessage && (
          <p role="status" className="text-xs text-[#c83e37]">{storageMessage}</p>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setView('home')}
            className="flex-1 rounded-xl bg-[#9e2431] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#821c27]"
          >
            Lihat Progres
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="flex-1 rounded-xl bg-[#f2d6dc] px-4 py-3 text-sm font-semibold text-[#2b171b] transition hover:bg-[#e8c2ca]"
          >
            Kembali ke Dojo
          </button>
        </div>
      </div>
    )
  }

  if (view === 'card' && currentWord) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView('home')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f2d6dc] px-3 py-2 text-xs font-semibold text-[#2b171b] transition hover:bg-[#e8c2ca]"
          >
            <ArrowLeft className="w-4 h-4" />
            Simpan &amp; keluar
          </button>
          <span className="rounded-full bg-[#9e2431] px-3 py-1.5 text-xs font-semibold text-white">
            Kata {currentIndex + 1}/{queue.length}
          </span>
        </div>

        <section className="rounded-3xl bg-[#fffafb] p-6 sm:p-9 text-center shadow-[0_20px_50px_-15px_rgba(158,36,49,0.16)] space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
              Kosakata • Ingat artinya
            </p>
            <h2
              className={
                isJapanese
                  ? 'font-jp-serif text-6xl sm:text-7xl font-bold text-[#9e2431]'
                  : 'text-4xl sm:text-5xl font-extrabold text-[#9e2431]'
              }
            >
              {currentWord.word}
            </h2>
            {currentWord.wordType && (
              <span className="inline-block rounded-full bg-[#f9eaed] px-3 py-0.5 text-xs font-bold text-[#9e2431]">
                {currentWord.wordType}
              </span>
            )}
            <p className="text-sm text-[#6f4e56]">
              Coba ingat arti dan cara bacanya sebelum membuka jawaban.
            </p>
          </div>

          <button
            type="button"
            onClick={() => speakJapanese(currentWord.word)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#b83b4a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9c2d3b]"
          >
            <Volume2 className="w-4 h-4" />
            Dengarkan
          </button>

          {showAnswer ? (
            <div className="rounded-2xl bg-[#f9eaed] p-5 space-y-1">
              <p className="text-2xl font-bold text-[#2b171b]">{currentWord.meaningId}</p>
              <p className="text-lg font-semibold text-[#c83e37]">{currentWord.romaji}</p>
              <p className="text-xs text-[#6f4e56]">{currentWord.category}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowAnswer(true)}
              className="w-full rounded-xl bg-[#9e2431] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#821c27]"
            >
              Tampilkan jawaban
            </button>
          )}

          {showAnswer && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => rateCurrentWord('again')}
                className="rounded-xl bg-[#c83e37]/10 px-4 py-3 text-sm font-semibold text-[#c83e37] transition hover:bg-[#c83e37]/20"
              >
                Sulit • ulang 10 menit
              </button>
              <button
                type="button"
                onClick={() => rateCurrentWord('easy')}
                className="rounded-xl bg-[#b83b4a]/10 px-4 py-3 text-sm font-semibold text-[#b83b4a] transition hover:bg-[#b83b4a]/20"
              >
                Mudah • ulang {formatInterval(nextEasyInterval)}
              </button>
            </div>
          )}
        </section>
        {storageMessage && (
          <p role="status" className="rounded-xl bg-[#c83e37]/10 px-4 py-3 text-center text-xs text-[#c83e37]">
            {storageMessage}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="page-container space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#f2d6dc] px-3 py-2 text-xs font-semibold text-[#2b171b] transition hover:bg-[#e8c2ca]"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Dojo
        </button>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fffafb] px-3 py-1.5 text-xs font-semibold text-[#6f4e56]">
          <Clock3 className="w-3.5 h-3.5" />
          Ulang bertahap
        </span>
      </div>

      <section className="rounded-3xl bg-[#9e2431] p-6 sm:p-8 text-white shadow-[0_20px_50px_-15px_rgba(158,36,49,0.3)] space-y-5">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-white/10 p-3">
            <Brain className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#e79ca8]">
              言葉の復習 • Latihan Kosakata
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold">Ingat kata lebih lama</h1>
            <p className="mt-2 max-w-xl text-sm text-[#f9d7de]">
              Tebak arti dulu, dengarkan pelafalannya, lalu tandai apakah kata itu sudah hafal.
              Kata sulit akan lebih sering muncul.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl bg-white/10 p-3 text-center">
            <p className="text-[11px] text-[#f9d7de]">Sudah dipelajari</p>
            <p className="mt-1 text-xl font-bold">{reviewedCount}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center">
            <p className="text-[11px] text-[#f9d7de]">Sudah hafal</p>
            <p className="mt-1 text-xl font-bold">{learnedCount}/{HIRAGANA_WORDS.length}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center">
            <p className="text-[11px] text-[#f9d7de]">Koleksi kata</p>
            <p className="mt-1 text-xl font-bold">{HIRAGANA_WORDS.length}</p>
          </div>
        </div>
      </section>

      {storageMessage && (
        <p role="status" className="rounded-xl bg-[#c83e37]/10 px-4 py-3 text-xs text-[#c83e37]">
          {storageMessage} Progres disimpan di browser ini, bukan di akun cloud.
        </p>
      )}

      <section className="rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_14px_40px_-14px_rgba(158,36,49,0.14)] space-y-4">
        <h2 className="text-lg font-bold text-[#2b171b]">Mulai sesi singkat</h2>
        <p className="text-sm text-[#6f4e56]">
          Sesi mengambil maksimal {VOCABULARY_REVIEW_SESSION_SIZE} kata baru atau yang sudah waktunya diulang.
        </p>
        {sessionMessage && (
          <p role="status" className="rounded-xl bg-[#f9eaed] px-4 py-3 text-xs text-[#6f4e56]">
            {sessionMessage}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={HIRAGANA_WORDS.length === 0}
            onClick={() => startSession()}
            className="flex-1 rounded-xl bg-[#c83e37] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#b0342e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mulai pengulangan
          </button>
          <button
            type="button"
            disabled={HIRAGANA_WORDS.length === 0}
            onClick={() => startSession(true)}
            className="flex-1 rounded-xl bg-[#b83b4a] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#9c2d3b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Latihan acak semua kata
          </button>
        </div>
        <p className="text-[11px] text-[#9e7a82]">
          Pengulangan tersimpan per ID pemain di browser ini. Progresnya belum tersinkron ke perangkat lain.
        </p>
      </section>
    </div>
  )
}

export default VocabularyReview
