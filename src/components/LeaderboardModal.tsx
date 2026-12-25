'use client'

import { Clock, Flame, RefreshCw, Trophy, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getActiveLanguageCode } from '../utils/storage'

interface LeaderItem {
  rank: number
  playerKey: string
  isCurrentUser?: boolean
  playerName: string
  totalScore: number
  xp: number
  unlockedLevel: number
  completedCount: number
  writtenCount: number
}

interface StudyLogItem {
  id: string
  mode: string
  score: number
  accuracy: number
  createdAt: string
}

interface LeaderboardModalProps {
  playerKey: string
  onClose: () => void
}

function LeaderboardModal({ playerKey, onClose }: LeaderboardModalProps) {
  const [tab, setTab] = useState<'leaderboard' | 'history'>('leaderboard')
  const [leaders, setLeaders] = useState<LeaderItem[]>([])
  const [logs, setLogs] = useState<StudyLogItem[]>([])
  const [streakDays, setStreakDays] = useState(0)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const lang = encodeURIComponent(getActiveLanguageCode())
      const [lbRes, logRes] = await Promise.all([
        fetch(`/api/leaderboard?playerKey=${encodeURIComponent(playerKey)}&lang=${lang}`).then((r) => r.json()),
        fetch(`/api/study-logs?playerKey=${encodeURIComponent(playerKey)}&lang=${lang}`).then((r) => r.json()),
      ])

      if (lbRes?.ok && Array.isArray(lbRes.leaders)) {
        setLeaders(lbRes.leaders)
      }
      if (logRes?.ok) {
        setLogs(Array.isArray(logRes.logs) ? logRes.logs : [])
        setStreakDays(typeof logRes.streakDays === 'number' ? logRes.streakDays : 0)
      }
    } catch {
      // Ignore network errors
    } finally {
      setLoading(false)
    }
  }, [playerKey])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl bg-[#fffafb] rounded-3xl p-6 sm:p-7 shadow-[0_25px_60px_-15px_rgba(74,18,25,0.45)] space-y-5 relative max-h-[88dvh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center justify-between pr-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#c83e37]">
              番付・記録 • Peringkat &amp; Riwayat
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[#2b171b]">
              Dojo Leaderboard &amp; Streak
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#c83e37]/15 text-[#c83e37] text-xs font-bold">
            <Flame className="w-4 h-4" />
            <span>{streakDays} Hari</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#f9eaed] p-1 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'leaderboard'
                ? 'bg-[#9e2431] text-white shadow-sm'
                : 'text-[#6f4e56] hover:text-[#2b171b]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Top 10 Pemain</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'history'
                ? 'bg-[#c83e37] text-white shadow-sm'
                : 'text-[#6f4e56] hover:text-[#2b171b]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Riwayat Belajar</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#6f4e56] flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-[#9e2431]" />
              <span>Memuat data dari Supabase...</span>
            </div>
          ) : tab === 'leaderboard' ? (
            leaders.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#6f4e56]">
                Belum ada data peringkat tersimpan.
              </p>
            ) : (
              leaders.map((item) => {
                const isMe = Boolean(item.isCurrentUser || item.playerKey === playerKey)
                return (
                  <div
                    key={item.playerKey}
                    className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-[#9e2431] text-white shadow-md' : 'bg-[#f9eaed] text-[#2b171b]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          item.rank === 1
                            ? 'bg-[#c83e37] text-white'
                            : item.rank <= 3
                              ? 'bg-[#b83b4a] text-white'
                              : isMe
                                ? 'bg-white/20 text-white'
                                : 'bg-[#fffafb] text-[#9e2431]'
                        }`}
                      >
                        #{item.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">
                          {item.playerName} {isMe ? '(Kamu)' : ''}
                        </p>
                        <p
                          className={`text-[11px] ${
                            isMe ? 'text-[#f9d7de]' : 'text-[#6f4e56]'
                          }`}
                        >
                          Level {item.unlockedLevel} • {item.writtenCount} huruf ditulis
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold">{item.totalScore} pts</p>
                      <p className={`text-[10px] ${isMe ? 'text-[#e79ca8]' : 'text-[#6f4e56]'}`}>
                        {item.xp} XP
                      </p>
                    </div>
                  </div>
                )
              })
            )
          ) : logs.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6f4e56]">
              Belum ada riwayat sesi belajar. Selesaikan 1 tahap atau game untuk mencatat riwayat!
            </p>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl bg-[#f9eaed] p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-[#2b171b]">{log.mode}</p>
                  <p className="text-[11px] text-[#6f4e56]">
                    {new Date(log.createdAt).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-[#9e2431]">+{log.score} pts</p>
                  <p className="text-[11px] font-semibold text-[#b83b4a]">
                    Akurasi {log.accuracy}%
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default LeaderboardModal
