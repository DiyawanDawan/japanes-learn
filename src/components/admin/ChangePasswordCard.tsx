'use client'

import { CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react'
import { useState } from 'react'

export default function ChangePasswordCard({
  onNotify,
}: {
  onNotify?: (msg: string, isError?: boolean) => void
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null)

  const minLenOk = newPassword.length === 0 || newPassword.length >= 6
  const matchOk = confirmPassword.length === 0 || newPassword === confirmPassword
  const sameAsOld =
    currentPassword.length > 0 &&
    newPassword.length > 0 &&
    currentPassword === newPassword
  const canSubmit =
    !busy &&
    currentPassword.length > 0 &&
    newPassword.length >= 6 &&
    newPassword.length <= 100 &&
    newPassword === confirmPassword &&
    !sameAsOld

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return

    setBusy(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok) {
        const msg = json.message || 'Password berhasil diperbarui!'
        setFeedback({ msg, isError: false })
        onNotify?.(msg, false)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setShowCurrent(false)
        setShowNew(false)
        setShowConfirm(false)
      } else {
        const msg = json.message || 'Gagal mengubah password.'
        setFeedback({ msg, isError: true })
        onNotify?.(msg, true)
      }
    } catch {
      const msg = 'Gagal terhubung ke server.'
      setFeedback({ msg, isError: true })
      onNotify?.(msg, true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-[#dfbfbe]/70 bg-white p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#fff0ef] text-[#7d061d]">
          <KeyRound className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-extrabold text-[#251818]">Ubah Password</h2>
          <p className="text-xs text-[#584141] mt-0.5">
            Gunakan minimal 6 karakter dan pastikan berbeda dari password saat ini.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold ${
            feedback.isError
              ? 'bg-red-50 border border-red-200 text-red-800'
              : 'bg-[#005e5a]/10 border border-[#005e5a]/25 text-[#004441]'
          }`}
        >
          {!feedback.isError && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="space-y-1">
        <label
          htmlFor="current-password"
          className="text-xs font-bold text-[#584141] flex items-center gap-1.5"
        >
          <Lock className="w-3.5 h-3.5 text-[#7d061d]" />
          Password Saat Ini
        </label>
        <div className="relative">
          <input
            id="current-password"
            type={showCurrent ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Masukkan password saat ini"
            className="w-full rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3.5 py-2.5 pr-10 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white"
          />
          <button
            type="button"
            onClick={() => setShowCurrent((v) => !v)}
            aria-label={showCurrent ? 'Sembunyikan password saat ini' : 'Lihat password saat ini'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6f4e56] hover:text-[#7d061d] cursor-pointer"
          >
            {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="new-password" className="text-xs font-bold text-[#584141]">
            Password Baru
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={showNew ? 'text' : 'password'}
              required
              minLength={6}
              maxLength={100}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className={`w-full rounded-xl border bg-[#fff8f7] px-3.5 py-2.5 pr-10 text-sm text-[#251818] outline-none focus:bg-white ${
                !minLenOk || sameAsOld
                  ? 'border-red-300 focus:border-red-500'
                  : 'border-[#dfbfbe] focus:border-[#7d061d]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'Sembunyikan password baru' : 'Lihat password baru'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6f4e56] hover:text-[#7d061d] cursor-pointer"
            >
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {!minLenOk && (
            <p className="text-[11px] font-semibold text-red-700">
              Password baru minimal 6 karakter.
            </p>
          )}
          {sameAsOld && (
            <p className="text-[11px] font-semibold text-red-700">
              Password baru harus berbeda dari password saat ini.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="confirm-password" className="text-xs font-bold text-[#584141]">
            Konfirmasi Password Baru
          </label>
          <div className="relative">
            <input
              id="confirm-password"
              type={showConfirm ? 'text' : 'password'}
              required
              minLength={6}
              maxLength={100}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className={`w-full rounded-xl border bg-[#fff8f7] px-3.5 py-2.5 pr-10 text-sm text-[#251818] outline-none focus:bg-white ${
                !matchOk
                  ? 'border-red-300 focus:border-red-500'
                  : 'border-[#dfbfbe] focus:border-[#7d061d]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={
                showConfirm
                  ? 'Sembunyikan konfirmasi password'
                  : 'Lihat konfirmasi password'
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6f4e56] hover:text-[#7d061d] cursor-pointer"
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {!matchOk && (
            <p className="text-[11px] font-semibold text-red-700">
              Konfirmasi password belum cocok.
            </p>
          )}
        </div>
      </div>

      <div className="pt-1 flex justify-end">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" />
          {busy ? 'Menyimpan...' : 'Ubah Password'}
        </button>
      </div>
    </form>
  )
}
