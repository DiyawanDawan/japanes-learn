'use client'

import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  User,
  UserPlus,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { PublicAuthUser } from '@/types/auth'

interface AuthModalProps {
  onClose: () => void
  onSuccess: (user: PublicAuthUser, remoteProgress?: unknown, isNewAccount?: boolean) => void
}

function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'verify' | 'forgot' | 'reset'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const body = mode === 'login' ? { email, password } : { name, email, password }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()

      if (json.requiresVerification) {
        if (json.email) setEmail(json.email)
        setOtpCode('')
        setMode('verify')
        setCooldown(typeof json.cooldownSeconds === 'number' ? json.cooldownSeconds : 60)
        if (res.ok) {
          setInfoMsg(json.message || 'Kode OTP telah dikirim ke email kamu.')
        } else {
          setErrorMsg(json.message || 'Akun belum diaktivasi.')
        }
        setLoading(false)
        return
      }

      if (!res.ok || !json.ok) {
        setErrorMsg(json.message || 'Terjadi kesalahan. Coba lagi.')
        setLoading(false)
        return
      }

      onSuccess(json.user, json.progress, false)
    } catch {
      setErrorMsg('Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    const cleanedOtp = otpCode.replace(/\D/g, '')
    if (cleanedOtp.length !== 6) {
      setErrorMsg('Masukkan tepat 6 digit kode OTP.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: cleanedOtp }),
      })
      const json = await res.json()

      if (!res.ok || !json.ok) {
        setErrorMsg(json.message || 'Kode OTP tidak valid.')
        setLoading(false)
        return
      }

      onSuccess(json.user, json.progress, true)
    } catch {
      setErrorMsg('Gagal memverifikasi kode OTP.')
    } finally {
      setLoading(false)
    }
  }

  const handleRequestForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const json = await res.json()

      if (!res.ok || !json.ok) {
        if (typeof json.cooldownRemaining === 'number') {
          setCooldown(json.cooldownRemaining)
          setMode('reset')
        }
        setErrorMsg(json.message || 'Gagal mengirim OTP reset password.')
        setLoading(false)
        return
      }

      setOtpCode('')
      setNewPassword('')
      setCooldown(typeof json.cooldownSeconds === 'number' ? json.cooldownSeconds : 60)
      setInfoMsg(json.message || 'Kode OTP reset password telah dikirim ke email kamu.')
      setMode('reset')
    } catch {
      setErrorMsg('Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    const cleanedOtp = otpCode.replace(/\D/g, '')
    if (cleanedOtp.length !== 6) {
      setErrorMsg('Masukkan tepat 6 digit kode OTP.')
      return
    }
    if (newPassword.length < 6) {
      setErrorMsg('Password baru minimal 6 karakter.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: cleanedOtp, newPassword }),
      })
      const json = await res.json()

      if (!res.ok || !json.ok) {
        setErrorMsg(json.message || 'Gagal mereset password.')
        setLoading(false)
        return
      }

      setPassword('')
      setOtpCode('')
      setNewPassword('')
      setMode('login')
      setInfoMsg(json.message || 'Password berhasil diubah! Silakan masuk.')
    } catch {
      setErrorMsg('Gagal mereset password.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async (endpoint: '/api/auth/resend-otp' | '/api/auth/forgot-password') => {
    if (cooldown > 0 || resending) return
    setErrorMsg('')
    setInfoMsg('')
    setResending(true)

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const json = await res.json()

      if (!res.ok || !json.ok) {
        if (typeof json.cooldownRemaining === 'number') {
          setCooldown(json.cooldownRemaining)
        }
        setErrorMsg(json.message || 'Gagal mengirim ulang OTP.')
        return
      }

      setCooldown(typeof json.cooldownSeconds === 'number' ? json.cooldownSeconds : 60)
      setInfoMsg(json.message || 'Kode OTP baru telah dikirim.')
    } catch {
      setErrorMsg('Gagal terhubung ke server.')
    } finally {
      setResending(false)
    }
  }

  const titleMap: Record<typeof mode, string> = {
    login: 'Masuk ke Akun',
    register: 'Daftar Akun Baru',
    verify: 'Aktivasi Akun (OTP)',
    forgot: 'Lupa Password',
    reset: 'Buat Password Baru',
  }

  const subtitleMap: Record<typeof mode, string> = {
    login: 'Simpan progres belajar, skor, dan latihan menulis kamu secara online.',
    register: 'Simpan progres belajar, skor, dan latihan menulis kamu secara online.',
    verify: `Masukkan 6 digit kode OTP yang dikirim ke ${email}`,
    forgot: 'Masukkan email terdaftar untuk menerima kode OTP reset password.',
    reset: `Masukkan kode OTP dari ${email} dan password baru kamu.`,
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#fffafb] rounded-3xl p-6 sm:p-8 shadow-[0_25px_60px_-15px_rgba(74,18,25,0.45)] space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo_awannippon.jpeg"
            alt="Logo AwanNippon"
            className="mx-auto w-12 h-12 rounded-2xl object-cover border border-[#f0dce0] bg-white shadow-sm mb-1"
          />
          <span className="block text-xs font-bold uppercase tracking-widest text-[#c83e37]">
            道場アカウント • Akun Dojo
          </span>
          <h2 className="text-2xl font-bold text-[#2b171b]">{titleMap[mode]}</h2>
          <p className="text-xs text-[#6f4e56]">{subtitleMap[mode]}</p>
        </div>

        {/* Mode Tabs (only for login/register) */}
        {(mode === 'login' || mode === 'register') && (
          <div className="grid grid-cols-2 gap-1.5 bg-[#f9eaed] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setErrorMsg('')
                setInfoMsg('')
              }}
              className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#9e2431] text-white shadow-sm'
                  : 'text-[#6f4e56] hover:text-[#2b171b]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setErrorMsg('')
                setInfoMsg('')
              }}
              className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#c83e37] text-white shadow-sm'
                  : 'text-[#6f4e56] hover:text-[#2b171b]'
              }`}
            >
              Daftar Baru
            </button>
          </div>
        )}

        {/* Mode: Verify Activation OTP */}
        {mode === 'verify' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-otp" className="block text-xs font-semibold text-[#2b171b]">
                Kode OTP 6 Digit
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#f9eaed] font-mono text-xl font-bold tracking-[0.4em] text-center text-[#9e2431] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                />
              </div>
            </div>

            {infoMsg && (
              <div className="rounded-xl bg-[#b83b4a]/15 text-[#b83b4a] px-3.5 py-2.5 text-xs font-semibold text-center">
                {infoMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl bg-[#c83e37]/15 text-[#c83e37] px-3.5 py-2.5 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] disabled:opacity-60 text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Memverifikasi...' : 'Verifikasi & Aktifkan Akun'}</span>
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrorMsg('')
                  setInfoMsg('')
                }}
                className="text-[#6f4e56] hover:text-[#2b171b] font-semibold cursor-pointer"
              >
                ← Kembali ke Login
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => handleResendOtp('/api/auth/resend-otp')}
                className="inline-flex items-center gap-1 font-semibold text-[#c83e37] disabled:text-[#9e7a82] cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                <span>
                  {cooldown > 0 ? `Kirim Ulang (${cooldown}s)` : 'Kirim Ulang OTP'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Mode: Forgot Password (Request OTP) */}
        {mode === 'forgot' && (
          <form onSubmit={handleRequestForgotOtp} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="forgot-email" className="block text-xs font-semibold text-[#2b171b]">
                Email Akun
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f9eaed] text-sm text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-[#c83e37]/15 text-[#c83e37] px-3.5 py-2.5 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] disabled:opacity-60 text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>{loading ? 'Mengirim OTP...' : 'Kirim OTP Reset Password'}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrorMsg('')
                  setInfoMsg('')
                }}
                className="text-xs text-[#6f4e56] hover:text-[#2b171b] font-semibold cursor-pointer"
              >
                ← Kembali ke Login
              </button>
            </div>
          </form>
        )}

        {/* Mode: Reset Password (Enter OTP + New Password + Resend OTP) */}
        {mode === 'reset' && (
          <form onSubmit={handleResetPassword} className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="reset-otp" className="block text-xs font-semibold text-[#2b171b]">
                Kode OTP 6 Digit
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reset-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f9eaed] font-mono text-lg font-bold tracking-[0.35em] text-center text-[#9e2431] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reset-password" className="block text-xs font-semibold text-[#2b171b]">
                Password Baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reset-password"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f9eaed] text-sm text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                />
              </div>
            </div>

            {infoMsg && (
              <div className="rounded-xl bg-[#b83b4a]/15 text-[#b83b4a] px-3.5 py-2.5 text-xs font-semibold text-center">
                {infoMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl bg-[#c83e37]/15 text-[#c83e37] px-3.5 py-2.5 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#b83b4a] hover:bg-[#9c2d3b] disabled:opacity-60 text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Menyimpan...' : 'Simpan Password Baru'}</span>
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrorMsg('')
                  setInfoMsg('')
                }}
                className="text-[#6f4e56] hover:text-[#2b171b] font-semibold cursor-pointer"
              >
                ← Kembali ke Login
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => handleResendOtp('/api/auth/forgot-password')}
                className="inline-flex items-center gap-1 font-semibold text-[#c83e37] disabled:text-[#9e7a82] cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                <span>
                  {cooldown > 0 ? `Kirim Ulang (${cooldown}s)` : 'Kirim Ulang OTP'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Mode: Login / Register */}
        {(mode === 'login' || mode === 'register') && (
          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[#2b171b]">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama panggilanmu..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f9eaed] text-sm text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#2b171b]">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f9eaed] text-sm text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#2b171b]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot')
                      setErrorMsg('')
                      setInfoMsg('')
                    }}
                    className="text-[11px] font-semibold text-[#c83e37] hover:underline cursor-pointer"
                  >
                    Lupa Password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9e7a82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f9eaed] text-sm text-[#2b171b] placeholder:text-[#9e7a82] focus:outline-none focus:ring-2 focus:ring-[#9e2431]/30"
                />
              </div>
            </div>

            {infoMsg && (
              <div className="rounded-xl bg-[#b83b4a]/15 text-[#b83b4a] px-3.5 py-2.5 text-xs font-semibold text-center">
                {infoMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl bg-[#c83e37]/15 text-[#c83e37] px-3.5 py-2.5 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] disabled:opacity-60 text-white font-semibold text-sm shadow-md transition cursor-pointer"
            >
              {mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? 'Memproses...' : 'Masuk Sekarang'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{loading ? 'Mengirim OTP...' : 'Daftar & Kirim OTP'}</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default AuthModal
