'use client'

import { CheckCircle2, Pause, Play, Square, Timer } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { enqueueOfflineMutation } from '@/utils/offlineQueue'

function formatStopwatchMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms))
  const hours = Math.floor(safe / 3600000)
  const mins = Math.floor((safe % 3600000) / 60000)
  const secs = Math.floor((safe % 60000) / 1000)
  const centis = Math.floor((safe % 1000) / 10)
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`
}

interface GlobalStopwatchBarProps {
  playerKey: string
  languageCode: string
  onSavedXp?: (xpEarned: number) => void
}

export default function GlobalStopwatchBar({
  playerKey,
  languageCode,
  onSavedXp,
}: GlobalStopwatchBarProps) {
  const [running, setRunning] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const baseMsRef = useRef(0)
  const startedPerfRef = useRef(0)
  const timerRef = useRef<number | null>(null)

  const clearTick = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    if (!running) {
      clearTick()
      return
    }
    startedPerfRef.current = performance.now()
    timerRef.current = window.setInterval(() => {
      const nowElapsed = baseMsRef.current + (performance.now() - startedPerfRef.current)
      setElapsedMs(nowElapsed)
    }, 50)
    return clearTick
  }, [running])

  const handleTogglePlayPause = () => {
    setNotice('')
    if (running) {
      const total = baseMsRef.current + (performance.now() - startedPerfRef.current)
      baseMsRef.current = total
      setElapsedMs(total)
      setRunning(false)
    } else {
      setRunning(true)
    }
  }

  const handleStopAndSave = useCallback(async () => {
    const finalMs = running
      ? baseMsRef.current + (performance.now() - startedPerfRef.current)
      : baseMsRef.current
    setRunning(false)
    baseMsRef.current = 0
    setElapsedMs(0)

    const seconds = Math.floor(finalMs / 1000)
    if (seconds <= 0 || saving) return

    setSaving(true)
    setNotice('')
    const xpBonus = Math.max(5, Math.floor(seconds / 30))
    const payload = {
      playerKey,
      lang: languageCode,
      mode: 'Stopwatch Belajar',
      score: xpBonus,
      accuracy: 100,
      durationSeconds: seconds,
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        enqueueOfflineMutation('studyLog', '/api/study-logs', payload)
        onSavedXp?.(xpBonus)
        setNotice(`Antrean +${xpBonus} XP`)
        window.setTimeout(() => setNotice(''), 3200)
        return
      }
      const res = await fetch('/api/study-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (json?.ok) {
        onSavedXp?.(xpBonus)
        setNotice(`Tersimpan +${xpBonus} XP`)
        window.setTimeout(() => setNotice(''), 3200)
      } else {
        setNotice('Gagal menyimpan')
        window.setTimeout(() => setNotice(''), 2500)
      }
    } catch {
      enqueueOfflineMutation('studyLog', '/api/study-logs', payload)
      onSavedXp?.(xpBonus)
      setNotice(`Antrean +${xpBonus} XP`)
      window.setTimeout(() => setNotice(''), 2500)
    } finally {
      setSaving(false)
    }
  }, [languageCode, onSavedXp, playerKey, running, saving])

  const hasElapsed = elapsedMs > 0 || running

  return (
    <div className="mx-auto w-full max-w-7xl px-3 sm:px-6 mb-3 sm:mb-4">
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#fffafb]/95 px-3.5 py-2 shadow-[0_6px_18px_-10px_rgba(125,6,29,0.18)] ring-1 ring-[#f0dce0]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              running ? 'bg-[#c83e37]/12 text-[#c83e37]' : 'bg-[#f9eaed] text-[#7d061d]'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
          </span>
          <span
            className="font-mono text-sm sm:text-base font-extrabold tracking-wide text-[#2b171b] tabular-nums"
            aria-label="Stopwatch belajar"
          >
            {formatStopwatchMs(elapsedMs)}
          </span>
          <span className="hidden sm:inline text-[11px] font-semibold text-[#6f4e56] truncate">
            {running ? 'Sedang belajar…' : elapsedMs > 0 ? 'Dijeda' : 'Stopwatch Belajar'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {notice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#005e5a]/12 px-2.5 py-0.5 text-[10px] font-extrabold text-[#005e5a]">
              <CheckCircle2 className="h-3 w-3" />
              {notice}
            </span>
          )}

          <button
            type="button"
            onClick={handleTogglePlayPause}
            aria-label={running ? 'Jeda stopwatch' : 'Mulai stopwatch'}
            title={running ? 'Jeda' : 'Mulai'}
            className={`flex h-8 w-8 items-center justify-center rounded-full text-white shadow-xs transition cursor-pointer ${
              running
                ? 'bg-[#c83e37] hover:bg-[#b0342e]'
                : 'bg-[#7d061d] hover:bg-[#610516]'
            }`}
          >
            {running ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            disabled={!hasElapsed || saving}
            onClick={handleStopAndSave}
            aria-label="Stop & simpan otomatis"
            title="Stop & Simpan Otomatis"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f9eaed] text-[#7d061d] ring-1 ring-[#e2c8ce] hover:bg-[#f0dce0] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Square className="h-3 w-3 fill-current" />
          </button>
        </div>
      </div>
    </div>
  )
}
