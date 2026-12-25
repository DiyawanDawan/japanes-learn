'use client'

import { getActiveLanguageCode } from '../utils/storage'

import Chart from 'chart.js/auto'
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Save,
  Target,
  Timer,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

interface DailyStudyStat {
  date: string
  totalSeconds: number
  sessions: number
  avgAccuracy: number
}

interface StudyLogRow {
  id: string
  mode: string
  score: number
  accuracy: number
  durationSeconds?: number
  createdAt: string
}

interface StudyStatsModalProps {
  playerKey: string
  weakChars?: Record<string, number>
  stopwatchSeconds: number
  stopwatchRunning: boolean
  onToggleStopwatch: () => void
  onResetStopwatch: () => void
  onStopwatchSaved: (xpEarned: number) => void
  onClose: () => void
}

export function formatStopwatchClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
}

function formatReadableDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0m'
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  if (h > 0) return `${h}j ${m}m`
  if (m > 0) return `${m}m ${s}d`
  return `${s}d`
}

function StudyStatsModal({
  playerKey,
  weakChars = {},
  stopwatchSeconds,
  stopwatchRunning,
  onToggleStopwatch,
  onResetStopwatch,
  onStopwatchSaved,
  onClose,
}: StudyStatsModalProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [streakDays, setStreakDays] = useState(0)
  const [totalDurationSeconds, setTotalDurationSeconds] = useState(0)
  const [dailyStats, setDailyStats] = useState<DailyStudyStat[]>([])
  const [logs, setLogs] = useState<StudyLogRow[]>([])

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chartInstanceRef = useRef<Chart | null>(null)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(
        `/api/study-logs?playerKey=${encodeURIComponent(playerKey)}&lang=${encodeURIComponent(getActiveLanguageCode())}`,
      )
      const json = await res.json()
      if (json?.ok) {
        setStreakDays(Number(json.streakDays) || 0)
        setTotalDurationSeconds(Number(json.totalDurationSeconds) || 0)
        setDailyStats(Array.isArray(json.dailyStats) ? json.dailyStats : [])
        setLogs(Array.isArray(json.logs) ? json.logs : [])
      }
    } catch {
      // Ignore network error
    } finally {
      setLoading(false)
    }
  }, [playerKey])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  useEffect(() => {
    if (loading || !canvasRef.current) return
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy()
      chartInstanceRef.current = null
    }

    const labels = dailyStats.map((d) =>
      d.date.length >= 10 ? d.date.slice(5, 10) : d.date,
    )
    const minutesData = dailyStats.map((d) =>
      Number((d.totalSeconds / 60).toFixed(1)),
    )
    const accuracyData = dailyStats.map((d) => d.avgAccuracy)

    chartInstanceRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Menit Belajar',
            data: minutesData,
            backgroundColor: 'rgba(158, 36, 49, 0.85)',
            borderRadius: 8,
            yAxisID: 'y',
          },
          {
            type: 'line',
            label: 'Akurasi (%)',
            data: accuracyData,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.2)',
            tension: 0.35,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Menit' },
          },
          y1: {
            beginAtZero: true,
            max: 100,
            position: 'right',
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Akurasi %' },
          },
        },
      },
    })

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy()
        chartInstanceRef.current = null
      }
    }
  }, [loading, dailyStats])

  const handleSaveStopwatch = async () => {
    if (stopwatchSeconds <= 0 || saving) return
    setSaving(true)
    setSaveMessage('')
    const xpBonus = Math.max(5, Math.floor(stopwatchSeconds / 30))
    try {
      const res = await fetch('/api/study-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerKey,
          mode: 'Stopwatch Belajar',
          score: xpBonus,
          accuracy: 100,
          durationSeconds: stopwatchSeconds,
        }),
      })
      const json = await res.json()
      if (json?.ok) {
        onResetStopwatch()
        onStopwatchSaved(xpBonus)
        setSaveMessage(`Tersimpan ke Supabase (+${xpBonus} XP)!`)
        await fetchStats()
      } else {
        setSaveMessage(json?.message || 'Gagal menyimpan waktu belajar.')
      }
    } catch {
      setSaveMessage('Gagal terhubung ke server.')
    } finally {
      setSaving(false)
    }
  }

  const todayKey = new Date().toISOString().slice(0, 10)
  const todaySeconds =
    dailyStats.find((d) => d.date === todayKey)?.totalSeconds ?? 0
  const avgAccuracy =
    logs.length > 0
      ? Math.round(logs.reduce((sum, l) => sum + l.accuracy, 0) / logs.length)
      : 0
  const weakEntries = Object.entries(weakChars)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
  const totalMistakes = weakEntries.reduce((sum, [, count]) => sum + count, 0)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/60 backdrop-blur-sm p-3 sm:p-4"
    >
      <section className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fffafb] p-5 sm:p-7 shadow-[0_25px_60px_-15px_rgba(15,28,48,0.45)] space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup statistik"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] hover:bg-[#f2d6dc] transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="pr-10">
          <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            進捗 • Indikator & Waktu Belajar
          </span>
          <h2 id="stats-modal-title" className="text-2xl font-bold text-[#2b171b]">
            Statistik & Stopwatch Belajar
          </h2>
        </header>

        {/* Stopwatch Card */}
        <div className="rounded-2xl border border-[#f0d5da] bg-white p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#f9eaed] text-[#9e2431] flex items-center justify-center">
              <Timer className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#6f4e56]">Stopwatch Belajar</p>
              <p className="font-mono text-3xl font-extrabold tracking-wider text-[#2b171b]">
                {formatStopwatchClock(stopwatchSeconds)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleStopwatch}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition cursor-pointer ${
                stopwatchRunning
                  ? 'bg-amber-500 hover:bg-amber-600'
                  : 'bg-[#9e2431] hover:bg-[#821d28]'
              }`}
            >
              {stopwatchRunning ? (
                <>
                  <Pause className="w-4 h-4" /> Jeda
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Mulai
                </>
              )}
            </button>
            <button
              type="button"
              disabled={stopwatchSeconds === 0 || saving}
              onClick={onResetStopwatch}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#f9eaed] text-[#2b171b] hover:bg-[#f2d6dc] disabled:opacity-40 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              disabled={stopwatchSeconds === 0 || saving}
              onClick={handleSaveStopwatch}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />{' '}
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>

        {saveMessage && (
          <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">
            {saveMessage}
          </p>
        )}

        {/* 5 Summary Indicators */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-[#f9eaed] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9e2431]">
              <Clock className="w-3.5 h-3.5" /> Hari Ini
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#2b171b]">
              {formatReadableDuration(todaySeconds)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#f9eaed] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9e2431]">
              <BarChart3 className="w-3.5 h-3.5" /> Total Waktu
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#2b171b]">
              {formatReadableDuration(totalDurationSeconds)}
            </p>
          </div>
          <div className="rounded-2xl bg-amber-50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <Flame className="w-3.5 h-3.5" /> Streak
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-amber-800">
              {streakDays} hari
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Target className="w-3.5 h-3.5" /> Akurasi
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-emerald-800">
              {avgAccuracy}%
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-rose-50 border border-rose-200/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
              <AlertTriangle className="w-3.5 h-3.5" /> Kesalahan
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-rose-800">
              {totalMistakes}x
            </p>
            <p className="text-[11px] font-medium text-rose-600">
              {weakEntries.length} huruf lemah
            </p>
          </div>
        </div>

        {/* Weak Chars Mistake Breakdown */}
        <div className="rounded-2xl border border-[#f0d5da] bg-white p-4">
          <p className="text-sm font-bold text-[#2b171b] mb-2">
            Indikator Kesalahan Huruf
          </p>
          {weakEntries.length === 0 ? (
            <p className="text-xs text-emerald-700 font-medium">
              Belum ada kesalahan huruf yang tercatat. Mantap!
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weakEntries.slice(0, 12).map(([char, count]) => (
                <span
                  key={char}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-800"
                >
                  <span className="font-jp-serif text-base">{char}</span>
                  <span className="rounded-full bg-rose-200/80 px-1.5 py-0.5 text-[10px]">
                    {count}x salah
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Chart.js 7-Day Chart */}
        <div className="rounded-2xl border border-[#f0d5da] bg-white p-4">
          <p className="text-sm font-bold text-[#2b171b] mb-3">
            Chart Perkembangan Belajar (7 Hari Terakhir — Chart.js)
          </p>
          {loading ? (
            <p className="text-xs text-[#6f4e56] py-12 text-center">
              Memuat grafik dari Supabase...
            </p>
          ) : (
            <div className="h-60 w-full">
              <canvas ref={canvasRef} />
            </div>
          )}
        </div>

        {/* Recent Logs */}
        <div className="space-y-2">
          <p className="text-sm font-bold text-[#2b171b]">Riwayat Sesi Terbaru</p>
          {logs.length === 0 ? (
            <p className="text-xs text-[#6f4e56]">Belum ada riwayat sesi belajar.</p>
          ) : (
            <div className="divide-y divide-[#f0d5da] rounded-2xl border border-[#f0d5da] bg-white px-4">
              {logs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-[#2b171b]">{log.mode}</p>
                    <p className="text-[#6f4e56]">
                      Skor {log.score} • Akurasi {log.accuracy}%
                    </p>
                  </div>
                  <span className="font-bold text-[#9e2431]">
                    {log.durationSeconds && log.durationSeconds > 0
                      ? formatReadableDuration(log.durationSeconds)
                      : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export default StudyStatsModal
