'use client'

import { CheckCircle2, KeyRound, MessageSquarePlus, Send, X } from 'lucide-react'
import { useState } from 'react'

export type TeacherActionTargetType = 'language' | 'unit' | 'section' | 'topic' | 'material'

interface TeacherActionModalProps {
  mode: 'comment' | 'request-access'
  languageId: string
  languageCode: string
  targetType: TeacherActionTargetType
  targetId: string
  targetTitle: string
  onClose: () => void
}

export default function TeacherActionModal({
  mode,
  languageId,
  languageCode,
  targetType,
  targetId,
  targetTitle,
  onClose,
}: TeacherActionModalProps) {
  const [commentType, setCommentType] = useState<'saran' | 'koreksi' | 'kesalahan' | 'umum'>('saran')
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const isComment = mode === 'comment'
  const accessScope =
    targetType === 'language'
      ? 'full_language'
      : targetType === 'material'
        ? 'topic'
        : targetType

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (isComment && text.trim().length < 3) {
      setError('Isi masukan minimal 3 karakter.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const endpoint = isComment ? '/api/admin/comments' : '/api/admin/collaborators'
      const payload = isComment
        ? {
            languageId,
            lang: languageCode,
            targetType,
            targetId,
            commentType,
            content: text.trim(),
          }
        : {
            action: 'requestAccess',
            languageId,
            lang: languageCode,
            accessScope,
            scopeTargetId: accessScope === 'full_language' ? null : targetId,
            note: text.trim() || undefined,
          }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!json?.ok) {
        setError(json?.message || 'Permintaan gagal dikirim.')
      } else {
        setDone(true)
      }
    } catch {
      setError('Tidak dapat terhubung ke server.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3a0f16]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={isComment ? 'Beri saran atau koreksi' : 'Minta akses edit'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#fffafb] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f9eaed] text-[#7d061d]">
              {isComment ? (
                <MessageSquarePlus className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#9e2431]">
                Aksi Guru • {targetType}
              </p>
              <h3 className="text-base font-extrabold text-[#2b171b] truncate">
                {isComment ? 'Beri Saran / Koreksi' : 'Minta Akses Edit'}
              </h3>
              <p className="text-xs text-[#6f4e56] truncate">{targetTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="space-y-4 py-3 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#005e5a]/12 text-[#005e5a]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#2b171b]">
              {isComment
                ? 'Saran/koreksi berhasil dikirim ke pemilik bahasa & Super Admin.'
                : 'Permintaan akses edit berhasil dikirim dan masuk ke notifikasi pemilik bahasa.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#7d061d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#610516] cursor-pointer"
            >
              Selesai
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isComment && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'saran', label: 'Saran' },
                    { id: 'koreksi', label: 'Koreksi' },
                    { id: 'kesalahan', label: 'Salah Ketik/Data' },
                    { id: 'umum', label: 'Umum' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCommentType(opt.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                      commentType === opt.id
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-[#f9eaed] text-[#6f4e56] hover:bg-[#f0dce0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                isComment
                  ? 'Tuliskan saran perbaikan atau koreksi materi...'
                  : 'Tambahkan catatan singkat alasan meminta akses edit (opsional)...'
              }
              className="w-full rounded-2xl bg-[#fdf4f5] px-3.5 py-2.5 text-xs sm:text-sm text-[#2b171b] ring-1 ring-[#e2c8ce] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#7d061d]"
            />

            {error && (
              <p className="rounded-xl bg-[#c83e37]/10 px-3 py-2 text-[11px] font-semibold text-[#c83e37]">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#f9eaed] px-4 py-2 text-xs font-bold text-[#2b171b] hover:bg-[#f0dce0] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7d061d] px-4 py-2 text-xs font-bold text-white hover:bg-[#610516] disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {submitting
                    ? 'Mengirim...'
                    : isComment
                      ? 'Kirim Masukan'
                      : 'Kirim Permintaan'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
