'use client'

import { getActiveLanguageCode } from '../utils/storage'

import Chart from 'chart.js/auto'
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Clock,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Save,
  Target,
  Timer,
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

interface StudyStatsPageProps {
  playerKey: string
  weakChars?: Record<string, number>
  stopwatchSeconds: number
  stopwatchRunning: boolean
  onToggleStopwatch: () => void
  onResetStopwatch: () => void
  onStopwatchSaved: (xpEarned: number) => void
  onBackHome: () => void
}

function formatClock(totalSeconds: number): string {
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

function StudyStatsPage({
  playerKey,
  weakChars = {},
  stopwatchSeconds,
  stopwatchRunning,
  onToggleStopwatch,
  onResetStopwatch,
  onStopwatchSaved,
  onBackHome,
}: StudyStatsPageProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [streakDays, setStreakDays] = useState(0)
  const [totalDurationSeconds, setTotalDurationSeconds] = useState(0)
  const [dailyStats, setDailyStats] = useState<DailyStudyStat[]>([])
  const [logs, setLogs] = useState<StudyLogRow[]>([])
  const [lineMetric, setLineMetric] = useState<'accuracy' | 'score'>('accuracy')

  const barCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const barChartRef = useRef<Chart | null>(null)
  const doughnutCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const doughnutChartRef = useRef<Chart | null>(null)
  const lineCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const lineChartRef = useRef<Chart | null>(null)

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

  const avgAccuracy =
    logs.length > 0
      ? Math.round(logs.reduce((sum, l) => sum + l.accuracy, 0) / logs.length)
      : 0
  const weakEntries = Object.entries(weakChars)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
  const totalMistakes = weakEntries.reduce((sum, [, count]) => sum + count, 0)

  const correctRate = logs.length > 0 ? avgAccuracy : totalMistakes > 0 ? 0 : 100
  const wrongRate = Math.max(0, 100 - correctRate)

  // 7-day study time + accuracy bar/line chart
  useEffect(() => {
    if (loading || !barCanvasRef.current) return
    if (barChartRef.current) {
      barChartRef.current.destroy()
      barChartRef.current = null
    }

    const labels = dailyStats.map((d) =>
      d.date.length >= 10 ? d.date.slice(5, 10) : d.date,
    )
    const minutesData = dailyStats.map((d) =>
      Number((d.totalSeconds / 60).toFixed(1)),
    )
    const accuracyData = dailyStats.map((d) => d.avgAccuracy)

    barChartRef.current = new Chart(barCanvasRef.current, {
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
          y: { beginAtZero: true, title: { display: true, text: 'Menit' } },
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
      if (barChartRef.current) {
        barChartRef.current.destroy()
        barChartRef.current = null
      }
    }
  }, [loading, dailyStats])

  // Correct vs Wrong Doughnut Chart
  useEffect(() => {
    if (loading || !doughnutCanvasRef.current) return
    if (doughnutChartRef.current) {
      doughnutChartRef.current.destroy()
      doughnutChartRef.current = null
    }

    doughnutChartRef.current = new Chart(doughnutCanvasRef.current, {
      type: 'doughnut',
      data: {
        labels: [`Benar (${correctRate}%)`, `Salah (${wrongRate}%)`],
        datasets: [
          {
            data: [correctRate, wrongRate],
            backgroundColor: ['#10b981', '#e11d48'],
            borderWidth: 2,
            borderColor: '#ffffff',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: { position: 'bottom' },
        },
      },
    })

    return () => {
      if (doughnutChartRef.current) {
        doughnutChartRef.current.destroy()
        doughnutChartRef.current = null
      }
    }
  }, [loading, correctRate, wrongRate])

  // Session History Line Chart (toggle Akurasi % vs Skor)
  useEffect(() => {
    if (loading || !lineCanvasRef.current || logs.length === 0) return
    if (lineChartRef.current) {
      lineChartRef.current.destroy()
      lineChartRef.current = null
    }

    const recent = [...logs].slice(0, 15).reverse()
    const labels = recent.map((l, idx) => `#${idx + 1} ${l.mode.slice(0, 10)}`)
    const values = recent.map((l) => (lineMetric === 'accuracy' ? l.accuracy : l.score))
    const color = lineMetric === 'accuracy' ? '#005e5a' : '#7d061d'
    const fill =
      lineMetric === 'accuracy' ? 'rgba(0, 94, 90, 0.14)' : 'rgba(125, 6, 29, 0.14)'

    lineChartRef.current = new Chart(lineCanvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: lineMetric === 'accuracy' ? 'Akurasi (%)' : 'Skor',
            data: values,
            borderColor: color,
            backgroundColor: fill,
            fill: true,
            tension: 0.35,
            pointRadius: 4,
            pointBackgroundColor: color,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ...(lineMetric === 'accuracy' ? { max: 100 } : {}),
          },
        },
        plugins: {
          legend: { display: false },
        },
      },
    })

    return () => {
      if (lineChartRef.current) {
        lineChartRef.current.destroy()
        lineChartRef.current = null
      }
    }
  }, [lineMetric, loading, logs])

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
        setSaveMessage(`Waktu belajar tersimpan (+${xpBonus} XP)!`)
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fffafb] rounded-3xl p-5 sm:p-6 shadow-[0_12px_35px_-15px_rgba(158,36,49,0.16)]">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            進捗 • Catatan Belajar
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2b171b]">
            Catatan & Waktu Belajar
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#9e2431] text-sm font-bold transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </button>
      </div>

      {/* Stopwatch Card */}
      <div className="rounded-3xl bg-[#fffafb] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_10px_30px_-14px_rgba(158,36,49,0.14)]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#f9eaed] text-[#9e2431] flex items-center justify-center">
            <Timer className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#6f4e56]">
              Stopwatch Belajar
            </p>
            <p className="font-mono text-3xl sm:text-4xl font-extrabold tracking-wider text-[#2b171b]">
              {formatClock(stopwatchSeconds)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleStopwatch}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition cursor-pointer ${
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#f9eaed] text-[#2b171b] hover:bg-[#f2d6dc] disabled:opacity-40 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            disabled={stopwatchSeconds === 0 || saving}
            onClick={handleSaveStopwatch}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />{' '}
            {saving ? 'Menyimpan...' : 'Simpan Sesi'}
          </button>
        </div>
      </div>

      {saveMessage && (
        <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-4 py-2.5 rounded-xl">
          {saveMessage}
        </p>
      )}

      {/* 5 Summary Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-[#fffafb] p-4 shadow-[0_8px_24px_-12px_rgba(158,36,49,0.12)]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9e2431]">
            <Clock className="w-3.5 h-3.5" /> Hari Ini
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#2b171b]">
            {formatReadableDuration(todaySeconds)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#fffafb] p-4 shadow-[0_8px_24px_-12px_rgba(158,36,49,0.12)]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9e2431]">
            <BarChart3 className="w-3.5 h-3.5" /> Total Waktu
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#2b171b]">
            {formatReadableDuration(totalDurationSeconds)}
          </p>
        </div>
        <div className="rounded-2xl bg-amber-50/90 p-4 shadow-[0_8px_24px_-12px_rgba(217,119,6,0.12)]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <Flame className="w-3.5 h-3.5" /> Rutin
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">
            {streakDays} hari
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50/90 p-4 shadow-[0_8px_24px_-12px_rgba(16,185,129,0.12)]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Target className="w-3.5 h-3.5" /> Ketepatan
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-800">
            {correctRate}%
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-rose-50/90 p-4 shadow-[0_8px_24px_-12px_rgba(225,29,72,0.12)]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
            <AlertTriangle className="w-3.5 h-3.5" /> Keliru
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-800">
            {wrongRate}% ({totalMistakes}x)
          </p>
        </div>
      </div>

      {/* 2 Charts Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-3xl bg-[#fffafb] p-5 shadow-[0_10px_30px_-14px_rgba(158,36,49,0.14)]">
          <p className="text-sm font-bold text-[#2b171b] mb-3">
            Aktivitas Belajar 7 Hari Terakhir
          </p>
          {loading ? (
            <p className="text-xs text-[#6f4e56] py-16 text-center">
              Memuat catatan belajar...
            </p>
          ) : (
            <div className="h-64 w-full">
              <canvas ref={barCanvasRef} />
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-3xl bg-[#fffafb] p-5 shadow-[0_10px_30px_-14px_rgba(158,36,49,0.14)]">
          <p className="text-sm font-bold text-[#2b171b] mb-3">
            Perbandingan Benar & Salah
          </p>
          {loading ? (
            <p className="text-xs text-[#6f4e56] py-16 text-center">
              Memuat perbandingan...
            </p>
          ) : (
            <div className="h-64 w-full">
              <canvas ref={doughnutCanvasRef} />
            </div>
          )}
        </div>
      </div>

      {/* Interactive Session Trend Line Chart */}
      <div className="rounded-3xl bg-[#fffafb] p-5 shadow-[0_10px_30px_-14px_rgba(125,6,29,0.14)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-[#2b171b]">
              Tren Riwayat Sesi Belajar (Line Chart)
            </p>
            <p className="text-[11px] text-[#6f4e56]">
              Pantau perkembangan {lineMetric === 'accuracy' ? 'akurasi' : 'skor'} dari 15 sesi terakhir.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] p-1">
            <button
              type="button"
              onClick={() => setLineMetric('accuracy')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                lineMetric === 'accuracy'
                  ? 'bg-[#005e5a] text-white shadow-xs'
                  : 'text-[#6f4e56] hover:bg-[#f0dce0]'
              }`}
            >
              Akurasi %
            </button>
            <button
              type="button"
              onClick={() => setLineMetric('score')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                lineMetric === 'score'
                  ? 'bg-[#7d061d] text-white shadow-xs'
                  : 'text-[#6f4e56] hover:bg-[#f0dce0]'
              }`}
            >
              Skor
            </button>
          </div>
        </div>
        {loading ? (
          <p className="py-12 text-center text-xs text-[#6f4e56]">Memuat grafik tren...</p>
        ) : logs.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#6f4e56]">
            Belum ada riwayat sesi belajar untuk ditampilkan sebagai grafik garis.
          </p>
        ) : (
          <div className="h-56 w-full">
            <canvas ref={lineCanvasRef} />
          </div>
        )}
      </div>

      {/* Weak Chars Mistake Breakdown + Recent Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-3xl bg-[#fffafb] p-5 shadow-[0_10px_30px_-14px_rgba(158,36,49,0.14)]">
          <p className="text-sm font-bold text-[#2b171b] mb-3">
            Huruf yang Sering Keliru ({weakEntries.length} huruf)
          </p>
          {weakEntries.length === 0 ? (
            <p className="text-xs text-emerald-700 font-medium">
              Belum ada huruf yang keliru. Pertahankan!
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weakEntries.slice(0, 15).map(([char, count]) => (
                <span
                  key={char}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#f9eaed] px-3 py-1.5 text-xs font-bold text-[#9e2431]"
                >
                  <span className="font-jp-serif text-base">{char}</span>
                  <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px]">
                    {count}x
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-[#fffafb] p-5 shadow-[0_10px_30px_-14px_rgba(158,36,49,0.14)]">
          <p className="text-sm font-bold text-[#2b171b] mb-3">
            Sesi Belajar Terakhir
          </p>
          {logs.length === 0 ? (
            <p className="text-xs text-[#6f4e56]">Belum ada riwayat sesi belajar.</p>
          ) : (
            <div className="divide-y divide-[#f0d5da]">
              {logs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-[#2b171b]">{log.mode}</p>
                    <p className="text-[#6f4e56]">
                      Skor {log.score} • Benar {log.accuracy}% • Salah{' '}
                      {Math.max(0, 100 - log.accuracy)}%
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
      </div>
    </div>
  )
}

export default StudyStatsPage
