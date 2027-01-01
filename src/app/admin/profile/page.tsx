'use client'

import {
  BookOpen,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  MapPin,
  Plus,
  RotateCw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import AdminShell from '@/components/admin/AdminShell'
import ChangePasswordCard from '@/components/admin/ChangePasswordCard'
import CorporateWaveIdBack from '@/components/admin/CorporateWaveIdBack'
import CorporateWaveIdFront from '@/components/admin/CorporateWaveIdFront'
import JapanLoading from '@/components/admin/JapanLoading'
import LanguageFlagIcon from '@/components/admin/LanguageFlagIcon'
import type { AppUserRole, LanguageRow } from '@/components/admin/types'
import {
  downloadMemberIdCardPdf,
  generateQrDataUrl,
} from '@/lib/idCardPdf'

interface ProfileUser {
  id: string
  name: string
  email: string
  role: AppUserRole
  avatarUrl: string | null
  memberCode: string | null
  createdAt: string | null
  country: string | null
  province: string | null
  city: string | null
  teachingSubjects: string[]
  activeLanguages: string[]
}

function roleInfo(role: AppUserRole) {
  if (role === 'super_admin') {
    return {
      label: 'Admin AwanNippon',
      headerBg: 'bg-[#7d061d]',
      badgeBg: 'bg-[#7d061d] text-white',
      border: 'border-[#7d061d]/40',
    }
  }
  if (role === 'teacher') {
    return {
      label: 'Guru / Pengajar',
      headerBg: 'bg-[#7d061d]',
      badgeBg: 'bg-[#9e2431]/12 text-[#7d061d]',
      border: 'border-[#7d061d]/35',
    }
  }
  return {
    label: 'Pelajar',
    headerBg: 'bg-[#7d061d]',
    badgeBg: 'bg-[#ffe9e8] text-[#7d061d]',
    border: 'border-[#7d061d]/30',
  }
}

function getInitials(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'A'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

const FALLBACK_LANGS: Array<{ code: string; name: string }> = [
  { code: 'ja', name: 'Bahasa Jepang' },
  { code: 'en', name: 'Bahasa Inggris' },
  { code: 'ko', name: 'Bahasa Korea' },
  { code: 'zh', name: 'Bahasa Mandarin' },
  { code: 'de', name: 'Bahasa Jerman' },
]

const SUBJECT_SUGGESTIONS = [
  'Hiragana',
  'Katakana',
  'Kanji Dasar',
  'Tata Bahasa N5',
  'Kosakata',
  'Speaking / Percakapan',
  'Listening',
  'Grammar A1',
]

export default function AdminProfileIdCardPage() {
  const [user, setUser] = useState<ProfileUser | null>(null)
  const [languages, setLanguages] = useState<Array<{ code: string; name: string }>>(FALLBACK_LANGS)
  const [loading, setLoading] = useState(true)
  const [showBack, setShowBack] = useState(false)
  const [isLandscape, setIsLandscape] = useState(false)
  const [qrUrl, setQrUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [busyPdf, setBusyPdf] = useState(false)
  const [busyAvatar, setBusyAvatar] = useState(false)
  const [busySave, setBusySave] = useState(false)
  const [notice, setNotice] = useState<{ msg: string; isError?: boolean } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Editable Profile Form State
  const [nameInput, setNameInput] = useState('')
  const [countryInput, setCountryInput] = useState('')
  const [provinceInput, setProvinceInput] = useState('')
  const [cityInput, setCityInput] = useState('')
  const [selectedLangs, setSelectedLangs] = useState<string[]>([])
  const [subjects, setSubjects] = useState<string[]>([])
  const [subjectDraft, setSubjectDraft] = useState('')

  const notify = (msg: string, isError = false) => {
    setNotice({ msg, isError })
    window.setTimeout(() => setNotice(null), 4000)
  }

  const syncFormFromUser = (u: ProfileUser) => {
    setNameInput(u.name || '')
    setCountryInput(u.country || '')
    setProvinceInput(u.province || '')
    setCityInput(u.city || '')
    setSelectedLangs(Array.isArray(u.activeLanguages) ? u.activeLanguages : [])
    setSubjects(Array.isArray(u.teachingSubjects) ? u.teachingSubjects : [])
  }

  const loadProfile = useCallback(async () => {
    setLoading(true)
    try {
      const [meRes, langRes] = await Promise.all([
        fetch('/api/auth/me').then((r) => r.json()),
        fetch('/api/languages').then((r) => r.json()).catch(() => null),
      ])
      if (meRes?.ok && meRes.user) {
        const u: ProfileUser = {
          ...meRes.user,
          country: meRes.user.country ?? null,
          province: meRes.user.province ?? null,
          city: meRes.user.city ?? null,
          teachingSubjects: Array.isArray(meRes.user.teachingSubjects)
            ? meRes.user.teachingSubjects
            : [],
          activeLanguages: Array.isArray(meRes.user.activeLanguages)
            ? meRes.user.activeLanguages
            : [],
        }
        setUser(u)
        syncFormFromUser(u)
      } else {
        setUser(null)
      }

      const rawLangs: LanguageRow[] = Array.isArray(langRes?.data)
        ? langRes.data
        : Array.isArray(langRes?.languages)
          ? langRes.languages
          : []
      if (rawLangs.length > 0) {
        setLanguages(rawLangs.map((l) => ({ code: l.code, name: l.name })))
      }
    } catch {
      notify('Gagal memuat profil akun.', true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  const memberCode = user
    ? user.memberCode ||
      `AN-${new Date(user.createdAt || Date.now()).getFullYear()}-${user.id.slice(-6).toUpperCase()}`
    : ''
  const verifyPath = `/verify/${encodeURIComponent(memberCode)}`
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://awannippon.vercel.app'
  const verifyFullUrl = `${origin}${verifyPath}`
  const websiteLabel = origin.replace(/^https?:\/\//, '')

  useEffect(() => {
    if (!user || !memberCode) return
    let alive = true
    generateQrDataUrl(verifyFullUrl)
      .then((url) => {
        if (alive) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user, memberCode, verifyFullUrl])

  const toggleLanguage = (code: string) => {
    const c = code.toLowerCase()
    setSelectedLangs((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c],
    )
  }

  const addSubject = (raw: string) => {
    const clean = raw.trim().slice(0, 48)
    if (!clean) return
    setSubjects((prev) => {
      if (prev.some((s) => s.toLowerCase() === clean.toLowerCase())) return prev
      if (prev.length >= 20) return prev
      return [...prev, clean]
    })
    setSubjectDraft('')
  }

  const removeSubject = (target: string) => {
    setSubjects((prev) => prev.filter((s) => s !== target))
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || busySave) return
    setBusySave(true)
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.trim(),
          country: countryInput.trim(),
          province: provinceInput.trim(),
          city: cityInput.trim(),
          activeLanguages: selectedLangs,
          teachingSubjects: subjects,
        }),
      })
      const json = await res.json()
      if (res.ok && json.ok && json.user) {
        setUser(json.user as ProfileUser)
        syncFormFromUser(json.user as ProfileUser)
        notify('Pengaturan profil berhasil disimpan!')
      } else {
        notify(json.message || 'Gagal menyimpan profil.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setBusySave(false)
    }
  }

  const handleUploadAvatar = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      notify('Ukuran foto terlalu besar. Maksimal 2 MB.', true)
      return
    }
    setBusyAvatar(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/profile/avatar', { method: 'POST', body: fd })
      const json = await res.json()
      if (res.ok && json.ok) {
        setUser((prev) => (prev ? { ...prev, avatarUrl: json.avatarUrl } : prev))
        notify('Foto profil berhasil diperbarui.')
      } else {
        notify(json.message || 'Gagal mengunggah foto.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setBusyAvatar(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleRemoveAvatar = async () => {
    setBusyAvatar(true)
    try {
      const res = await fetch('/api/profile/avatar', { method: 'DELETE' })
      const json = await res.json()
      if (res.ok && json.ok) {
        setUser((prev) => (prev ? { ...prev, avatarUrl: null } : prev))
        notify('Foto profil dihapus.')
      } else {
        notify(json.message || 'Gagal menghapus foto.', true)
      }
    } catch {
      notify('Gagal terhubung ke server.', true)
    } finally {
      setBusyAvatar(false)
    }
  }

  const langNamesLabel =
    selectedLangs.length > 0
      ? selectedLangs
          .map((c) => languages.find((l) => l.code.toLowerCase() === c.toLowerCase())?.name || c.toUpperCase())
          .slice(0, 2)
          .join(', ')
      : 'AwanNippon'

  const idCardLanguageValue =
    selectedLangs.length === 1
      ? languages.find((l) => l.code.toLowerCase() === selectedLangs[0].toLowerCase())?.name ||
        selectedLangs[0].toUpperCase()
      : selectedLangs.length > 1
        ? (() => {
            const shortNames = selectedLangs.map((c) => {
              const full =
                languages.find((l) => l.code.toLowerCase() === c.toLowerCase())?.name ||
                c.toUpperCase()
              return full.replace(/^Bahasa\s+/i, '')
            })
            return `${shortNames.slice(0, 2).join(', ')}${shortNames.length > 2 ? ` +${shortNames.length - 2}` : ''}`
          })()
        : langNamesLabel

  const handleDownloadPdf = async () => {
    if (!user || busyPdf) return
    setBusyPdf(true)
    try {
      const joinedYear = new Date(user.createdAt || Date.now()).getFullYear()
      const issuedLabel = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
      await downloadMemberIdCardPdf(
        {
          name: nameInput.trim() || user.name,
          role: user.role,
          memberCode,
          avatarUrl: user.avatarUrl,
          email: user.email,
          languageName: idCardLanguageValue,
          levelLabel: user.role === 'teacher' ? 'Pengajar' : user.role === 'super_admin' ? 'Admin' : 'Pelajar',
          joinedYear,
          issuedDateLabel: issuedLabel,
          verifyUrl: verifyFullUrl,
          websiteLabel,
        },
        isLandscape,
      )
      notify('Kartu PDF berhasil diunduh (2 halaman: Depan & Belakang).')
    } catch {
      notify('Gagal membuat file PDF. Silakan coba lagi.', true)
    } finally {
      setBusyPdf(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(memberCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  const info = roleInfo(user?.role ?? 'teacher')
  const displayName = nameInput.trim() || user?.name || 'Anggota'
  const initials = getInitials(displayName)
  const joinedYear = new Date(user?.createdAt || Date.now()).getFullYear()
  const issuedLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const isStudent = user?.role === 'student'

  return (
    <AdminShell
      activeTab="overview"
      title="Pengaturan & Kartu ID Saya"
      subtitle="Atur foto profil, lokasi, bahasa aktif, materi ajar, dan unduh kartu anggota siap cetak."
      adminEmail={user?.email}
      userRole={user?.role}
      backHref="/admin"
      backLabel="Kembali ke Dashboard"
    >
      {loading ? (
        <JapanLoading message="Memuat profil & kartu anggota..." />
      ) : !user ? (
        <div className="rounded-3xl border border-[#dfbfbe] bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#251818]">Silakan masuk terlebih dahulu.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {notice && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
                notice.isError
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-[#b9ddd9] bg-[#e6f3f2] text-[#005e5a]'
              }`}
            >
              {notice.msg}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12 items-start">
            {/* Left: Interactive 2-Sided Card Preview */}
            <div className="lg:col-span-6 rounded-3xl border border-[#dfbfbe]/70 bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#251818]">
                    Pratinjau Kartu Anggota
                  </h2>
                  <p className="text-xs text-[#584141]">
                    Klik kartu untuk memutar Depan &amp; Belakang
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsLandscape(true)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      isLandscape ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Mendatar
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLandscape(false)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      !isLandscape ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Tegak
                  </button>
                </div>
              </div>

              <div className="flex justify-center py-2">
                <div
                  onClick={() => setShowBack((v) => !v)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setShowBack((v) => !v)
                    }
                  }}
                  className={`cursor-pointer select-none overflow-hidden rounded-[22px] border-2 bg-white shadow-[0_22px_50px_-20px_rgba(74,18,25,0.42)] transition-transform duration-300 hover:scale-[1.015] ${info.border} ${
                    isLandscape
                      ? 'w-full max-w-[420px] aspect-[85.6/53.98]'
                      : 'w-full max-w-[268px] aspect-[53.98/85.6]'
                  } flex flex-col`}
                >
                  {!showBack ? (
                    isLandscape ? (
                      <>
                        <div
                          className={`${info.headerBg} px-4 py-2.5 text-white flex items-center justify-between gap-2`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/logo_awannippon.jpeg"
                              alt="Logo AwanNippon"
                              className="h-7 w-7 rounded-lg object-cover bg-white shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold leading-tight truncate">
                                AwanNippon
                              </p>
                              <p className="text-[9px] font-semibold tracking-wider text-white/80">
                                KARTU ANGGOTA
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
                            会員証
                          </span>
                        </div>

                        <div className="flex-1 p-4 flex flex-row items-center gap-4">
                          {user.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={user.avatarUrl}
                              alt={displayName}
                              className="h-18 w-18 rounded-xl object-cover border border-[#dfbfbe] shrink-0"
                            />
                          ) : (
                            <div
                              className={`h-18 w-18 text-xl rounded-xl font-extrabold flex items-center justify-center shrink-0 ${info.badgeBg}`}
                            >
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-base font-extrabold text-[#251818] truncate">
                              {displayName}
                            </p>
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${info.badgeBg}`}
                            >
                              {info.label}
                            </span>
                            <p className="font-mono text-xs font-bold text-[#584141]">
                              {memberCode}
                            </p>
                          </div>
                        </div>

                        <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-bold text-[#251818] truncate">
                            {langNamesLabel}
                            {selectedLangs.length > 2 ? ` +${selectedLangs.length - 2}` : ''}
                          </span>
                          <span className="font-semibold text-[#584141] shrink-0">
                            Sejak {joinedYear}
                          </span>
                        </div>
                      </>
                    ) : (
                      <CorporateWaveIdFront
                        name={displayName}
                        roleLabel={info.label}
                        memberCode={memberCode}
                        avatarUrl={user.avatarUrl}
                        initials={initials}
                        email={user.email}
                        thirdLabel="Bahasa"
                        thirdValue={idCardLanguageValue}
                      />
                    )
                  ) : isLandscape ? (
                    <>
                      <div className={`${info.headerBg} h-2 w-full`} />
                      <div className="flex-1 p-4 flex flex-row items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 text-left space-y-1.5">
                          <div className="flex items-center gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/logo_awannippon.jpeg"
                              alt="Logo AwanNippon"
                              className="h-6 w-6 rounded-md object-cover bg-white border border-[#dfbfbe] shrink-0"
                            />
                            <p className="text-xs font-extrabold text-[#251818]">AwanNippon</p>
                          </div>
                          <p className="text-[10.5px] leading-relaxed text-[#584141]">
                            Kartu anggota resmi AwanNippon. Apabila menemukan kartu ini, harap kembalikan ke pemilik atau hubungi situs resmi.
                          </p>
                          {subjects.length > 0 && (
                            <p className="text-[10px] font-semibold text-[#7d061d] truncate">
                              {isStudent ? 'Fokus: ' : 'Materi: '}
                              {subjects.slice(0, 3).join(', ')}
                            </p>
                          )}
                          <p className="font-mono text-[10px] font-extrabold text-[#251818]">
                            ID: {memberCode}
                          </p>
                        </div>
                        {qrUrl && (
                          <div className="shrink-0 flex flex-col items-center gap-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={qrUrl}
                              alt="QR Verifikasi Kartu Anggota"
                              className="h-24 w-24 rounded-lg border border-[#dfbfbe] bg-white p-1"
                            />
                            <span className="text-[9px] font-bold text-[#584141]">
                              Pindai Verifikasi
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-bold text-[#7d061d] truncate">{websiteLabel}</span>
                        <span className="text-[#584141] shrink-0">Terbit: {issuedLabel}</span>
                      </div>
                    </>
                  ) : (
                    <CorporateWaveIdBack
                      memberCode={memberCode}
                      qrUrl={qrUrl}
                      websiteLabel={websiteLabel}
                      issuedLabel={issuedLabel}
                      subjects={subjects}
                      isStudent={isStudent}
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowBack((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0ef] px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe9e8] cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  {showBack ? 'Lihat Sisi Depan' : 'Putar Kartu'}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#005e5a]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied ? 'ID Disalin' : 'Salin ID Anggota'}
                </button>
                <a
                  href={verifyPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Verifikasi QR
                </a>
                <button
                  type="button"
                  disabled={busyPdf}
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-5 py-2 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {busyPdf ? 'Menyiapkan PDF...' : 'Unduh Kartu (PDF)'}
                </button>
              </div>
            </div>

            {/* Right: Profile Photo + Detailed Settings Form */}
            <div className="lg:col-span-6 space-y-5">
              {/* Photo Card */}
              <div className="rounded-3xl border border-[#dfbfbe]/70 bg-white p-6 space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#251818]">Foto Profil</h2>
                  <p className="text-xs text-[#584141] mt-0.5">
                    JPG, PNG, atau WebP (maks. 2 MB). Tampil otomatis di kartu ID &amp; halaman verifikasi.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-18 w-18 rounded-2xl object-cover border border-[#dfbfbe] shrink-0"
                    />
                  ) : (
                    <div
                      className={`h-18 w-18 rounded-2xl text-xl font-extrabold flex items-center justify-center shrink-0 ${info.badgeBg}`}
                    >
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyAvatar}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-60 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {busyAvatar ? 'Memproses...' : user.avatarUrl ? 'Ganti Foto' : 'Unggah Foto'}
                      </button>
                      {user.avatarUrl && (
                        <button
                          type="button"
                          disabled={busyAvatar}
                          onClick={handleRemoveAvatar}
                          className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus Foto
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleUploadAvatar(file)
                  }}
                />
              </div>

              {/* Profile Details Form */}
              <form
                onSubmit={handleSaveProfile}
                className="rounded-3xl border border-[#dfbfbe]/70 bg-white p-6 space-y-4"
              >
                <div>
                  <h2 className="text-base font-extrabold text-[#251818]">Detail Profil</h2>
                  <p className="text-xs text-[#584141] mt-0.5">
                    Lengkapi data lokasi, bahasa yang aktif, dan {isStudent ? 'fokus belajar' : 'materi yang diajarkan'}.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#584141]">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Nama yang tampil di kartu anggota"
                    className="w-full rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3.5 py-2.5 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#584141] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#7d061d]" />
                    Domisili (Negara, Provinsi &amp; Kota)
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#584141]">Negara</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={countryInput}
                        onChange={(e) => setCountryInput(e.target.value)}
                        placeholder="Indonesia"
                        className="w-full rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3 py-2 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#584141]">Provinsi</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={provinceInput}
                        onChange={(e) => setProvinceInput(e.target.value)}
                        placeholder="Jawa Barat"
                        className="w-full rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3 py-2 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#584141]">Kota</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={cityInput}
                        onChange={(e) => setCityInput(e.target.value)}
                        placeholder="Bandung"
                        className="w-full rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3 py-2 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#584141] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#7d061d]" />
                    Aktif di Bahasa Apa Saja
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {languages.map((lang) => {
                      const active = selectedLangs.includes(lang.code.toLowerCase())
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => toggleLanguage(lang.code)}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            active
                              ? 'border-[#7d061d] bg-[#7d061d] text-white'
                              : 'border-[#dfbfbe] bg-[#fff8f7] text-[#251818] hover:bg-[#ffe9e8]'
                          }`}
                        >
                          <LanguageFlagIcon code={lang.code} className="w-4 h-3 rounded-[2px] shrink-0" />
                          <span>{lang.name}</span>
                          {active && <Check className="w-3 h-3" />}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#584141] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#7d061d]" />
                    {isStudent ? 'Fokus Materi Belajar' : 'Materi yang Diajarkan'}
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={subjectDraft}
                      maxLength={48}
                      onChange={(e) => setSubjectDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addSubject(subjectDraft)
                        }
                      }}
                      placeholder="Ketik materi (mis. Hiragana, N5, Speaking)..."
                      className="flex-1 rounded-xl border border-[#dfbfbe] bg-[#fff8f7] px-3.5 py-2 text-sm text-[#251818] outline-none focus:border-[#7d061d] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => addSubject(subjectDraft)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#fff0ef] border border-[#dfbfbe] px-3.5 py-2 text-xs font-bold text-[#7d061d] hover:bg-[#ffe9e8] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah
                    </button>
                  </div>

                  {subjects.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {subjects.map((sub) => (
                        <span
                          key={sub}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe9e8] px-3 py-1 text-xs font-bold text-[#7d061d]"
                        >
                          {sub}
                          <button
                            type="button"
                            onClick={() => removeSubject(sub)}
                            aria-label={`Hapus ${sub}`}
                            className="hover:text-[#251818] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {SUBJECT_SUGGESTIONS.filter(
                      (sug) => !subjects.some((s) => s.toLowerCase() === sug.toLowerCase()),
                    )
                      .slice(0, 6)
                      .map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => addSubject(sug)}
                          className="rounded-full border border-dashed border-[#dfbfbe] px-2.5 py-0.5 text-[11px] font-medium text-[#584141] hover:border-[#7d061d] hover:text-[#7d061d] cursor-pointer"
                        >
                          + {sug}
                        </button>
                      ))}
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={busySave}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#7d061d] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {busySave ? 'Menyimpan...' : 'Simpan Pengaturan Profil'}
                  </button>
                </div>
              </form>

              {/* Change Password Card */}
              <ChangePasswordCard onNotify={notify} />
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}
