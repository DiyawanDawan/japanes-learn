'use client'

import {
  Award,
  BarChart3,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  IdCard,
  Info,
  Mail,
  Plus,
  RefreshCw,
  RotateCw,
  Save,
  Settings2,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import CorporateWaveIdBack from '@/components/admin/CorporateWaveIdBack'
import CorporateWaveIdFront from '@/components/admin/CorporateWaveIdFront'
import { downloadMemberIdCardPdf, generateQrDataUrl } from '@/lib/idCardPdf'
import {
  getPublicRoleLabel,
  getShortRoleLabel,
  getUserInitials,
  getUserMemberCode,
  type PublicAuthUser,
} from '@/types/auth'
import type { PublicLanguageOption } from './LanguagePickerModal'
import SoundControl from './SoundControl'

export type ProfileModalTab = 'profile' | 'id-card' | 'settings'

interface ProfileModalProps {
  user: PublicAuthUser
  progress: {
    xp: number
    unlockedLevel: number
    completedLevels: number[]
  }
  languages: PublicLanguageOption[]
  activeLanguage?: PublicLanguageOption | null
  initialTab?: ProfileModalTab
  onUserUpdated: (user: PublicAuthUser) => void
  onOpenStats?: () => void
  onOpenAbout?: () => void
  onOpenLanguagePicker?: () => void
  onClose: () => void
}

const SUBJECT_SUGGESTIONS = [
  'Hiragana',
  'Katakana',
  'Kanji Dasar',
  'Tata Bahasa N5',
  'Kosakata',
  'Speaking',
]

function ProfileModal({
  user,
  progress,
  languages,
  activeLanguage,
  initialTab = 'profile',
  onUserUpdated,
  onOpenStats,
  onOpenAbout,
  onOpenLanguagePicker,
  onClose,
}: ProfileModalProps) {
  const [tab, setTab] = useState<ProfileModalTab>(initialTab)
  const [notice, setNotice] = useState<{ msg: string; isError?: boolean } | null>(null)

  // Editable Profile State
  const [nameInput, setNameInput] = useState(user.name || '')
  const [countryInput, setCountryInput] = useState(user.country || '')
  const [provinceInput, setProvinceInput] = useState(user.province || '')
  const [cityInput, setCityInput] = useState(user.city || '')
  const [selectedLangs, setSelectedLangs] = useState<string[]>(
    Array.isArray(user.activeLanguages) ? user.activeLanguages.map((c) => c.toLowerCase()) : [],
  )
  const [subjects, setSubjects] = useState<string[]>(
    Array.isArray(user.teachingSubjects) ? user.teachingSubjects : [],
  )
  const [subjectDraft, setSubjectDraft] = useState('')
  const [busySave, setBusySave] = useState(false)
  const [busyAvatar, setBusyAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // ID Card State
  const [isLandscape, setIsLandscape] = useState(false)
  const [showBack, setShowBack] = useState(false)
  const [qrUrl, setQrUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [busyPdf, setBusyPdf] = useState(false)

  useEffect(() => {
    setNameInput(user.name || '')
    setCountryInput(user.country || '')
    setProvinceInput(user.province || '')
    setCityInput(user.city || '')
    setSelectedLangs(
      Array.isArray(user.activeLanguages) ? user.activeLanguages.map((c) => c.toLowerCase()) : [],
    )
    setSubjects(Array.isArray(user.teachingSubjects) ? user.teachingSubjects : [])
  }, [user])

  const role = user.role ?? 'student'
  const isStudent = role === 'student'
  const roleLabel = getPublicRoleLabel(role)
  const shortRole = getShortRoleLabel(role)
  const displayName = nameInput.trim() || user.name || 'Anggota'
  const initials = getUserInitials(displayName)
  const memberCode = getUserMemberCode(user)
  const joinedYear = user.createdAt ? new Date(user.createdAt).getFullYear() : new Date().getFullYear()
  const issuedLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  const verifyPath = `/verify/${encodeURIComponent(memberCode)}`
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://awannippon.vercel.app'
  const verifyFullUrl = `${origin}${verifyPath}`
  const websiteLabel = origin.replace(/^https?:\/\//, '')

  useEffect(() => {
    if (tab !== 'id-card') return
    let alive = true
    generateQrDataUrl(verifyFullUrl)
      .then((url) => {
        if (alive) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [tab, verifyFullUrl])

  const notify = (msg: string, isError = false) => {
    setNotice({ msg, isError })
    window.setTimeout(() => setNotice(null), 3800)
  }

  const toggleLanguage = (code: string) => {
    const c = code.toLowerCase()
    setSelectedLangs((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c],
    )
  }

  const addSubject = (raw: string) => {
    const cleaned = raw.trim()
    if (!cleaned) return
    if (subjects.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSubjectDraft('')
      return
    }
    if (subjects.length >= 15) {
      notify('Maksimal 15 fokus materi.', true)
      return
    }
    setSubjects((prev) => [...prev, cleaned.slice(0, 48)])
    setSubjectDraft('')
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busySave) return
    if (!nameInput.trim()) {
      notify('Nama lengkap wajib diisi.', true)
      return
    }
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
        onUserUpdated(json.user as PublicAuthUser)
        notify(json.message || 'Pengaturan profil berhasil disimpan.')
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
        onUserUpdated({ ...user, avatarUrl: json.avatarUrl })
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
        onUserUpdated({ ...user, avatarUrl: null })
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

  const idCardLanguageValue =
    selectedLangs.length === 1
      ? languages.find((l) => l.code.toLowerCase() === selectedLangs[0])?.name ||
        selectedLangs[0].toUpperCase()
      : selectedLangs.length > 1
        ? (() => {
            const shortNames = selectedLangs.map((c) => {
              const full =
                languages.find((l) => l.code.toLowerCase() === c)?.name || c.toUpperCase()
              return full.replace(/^Bahasa\s+/i, '')
            })
            return `${shortNames.slice(0, 2).join(', ')}${shortNames.length > 2 ? ` +${shortNames.length - 2}` : ''}`
          })()
        : activeLanguage?.name || 'Bahasa Jepang'

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(memberCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failure
    }
  }

  const handleDownloadPdf = async () => {
    if (busyPdf) return
    setBusyPdf(true)
    try {
      await downloadMemberIdCardPdf(
        {
          name: displayName,
          role,
          memberCode,
          avatarUrl: user.avatarUrl,
          email: user.email,
          languageName: idCardLanguageValue,
          levelLabel: isStudent ? `Level ${progress.unlockedLevel}` : shortRole,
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

  const inputCls =
    'w-full rounded-xl border border-[#dfbfbe] bg-[#faf3f4] px-3 py-2 text-xs text-[#251818] outline-none transition focus:border-[#7d061d] focus:bg-white'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#4a1219]/60 backdrop-blur-sm p-3 sm:p-4"
    >
      <section className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-[#fffafb] shadow-[0_25px_60px_-15px_rgba(15,28,48,0.45)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#f0dce0] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#9e2431]">
              AwanNippon • {shortRole}
            </span>
            <h2 id="profile-title" className="text-lg font-extrabold text-[#2b171b] leading-tight">
              Profil &amp; Kartu Anggota
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f9eaed] text-[#2b171b] transition hover:bg-[#f2d6dc] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Tabs */}
        <div className="flex gap-1.5 border-b border-[#f0dce0] bg-[#fdf4f5] px-5 py-2 sm:px-6">
          {[
            { id: 'profile' as const, label: 'Profil', icon: User },
            { id: 'id-card' as const, label: 'Kartu ID', icon: IdCard },
            { id: 'settings' as const, label: 'Pengaturan', icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#7d061d] text-white shadow-sm'
                    : 'bg-white text-[#584141] hover:bg-[#ffe9e8]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
          {notice && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                notice.isError
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-[#b9ddd9] bg-[#e6f3f2] text-[#005e5a]'
              }`}
            >
              {notice.msg}
            </div>
          )}

          {/* TAB: PROFIL */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Avatar + Summary */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#f9eaed] p-3.5">
                <div className="relative h-14 w-14 shrink-0">
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-14 w-14 rounded-2xl object-cover border-2 border-[#7d061d]/30 bg-white"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffe9e8] text-lg font-extrabold text-[#7d061d] border-2 border-[#7d061d]/25">
                      {initials}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-[#2b171b]">{displayName}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#6f4e56]">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) void handleUploadAvatar(file)
                      }}
                    />
                    <button
                      type="button"
                      disabled={busyAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full bg-[#7d061d] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                    >
                      <Camera className="h-3 w-3" />
                      {busyAvatar ? 'Mengunggah...' : 'Ganti Foto'}
                    </button>
                    {user.avatarUrl && (
                      <button
                        type="button"
                        disabled={busyAvatar}
                        onClick={handleRemoveAvatar}
                        className="inline-flex items-center gap-1 rounded-full border border-[#dfbfbe] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#c83e37] hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* XP & Level Compact Strip */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#7d061d] px-3.5 py-2.5 text-white">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#f9d7de]">
                    <Award className="h-3.5 w-3.5" />
                    <span>XP Terkumpul</span>
                  </div>
                  <p className="mt-0.5 text-lg font-extrabold">{progress.xp}</p>
                </div>
                <div className="rounded-2xl bg-[#fff0ef] border border-[#f0dce0] px-3.5 py-2.5 text-[#7d061d]">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#8c7170]">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Level Terbuka</span>
                  </div>
                  <p className="mt-0.5 text-lg font-extrabold">{progress.unlockedLevel} / 3</p>
                </div>
              </div>

              {/* Compact Form Fields */}
              <div className="space-y-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#584141]">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    maxLength={80}
                    className={inputCls}
                    placeholder="Nama lengkap kamu"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#584141]">
                      Negara
                    </label>
                    <input
                      type="text"
                      value={countryInput}
                      onChange={(e) => setCountryInput(e.target.value)}
                      maxLength={80}
                      className={inputCls}
                      placeholder="Indonesia"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#584141]">
                      Provinsi
                    </label>
                    <input
                      type="text"
                      value={provinceInput}
                      onChange={(e) => setProvinceInput(e.target.value)}
                      maxLength={80}
                      className={inputCls}
                      placeholder="Jawa Barat"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#584141]">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    maxLength={80}
                    className={inputCls}
                    placeholder="Bandung"
                  />
                </div>

                {/* Active Languages Chips */}
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#584141]">Bahasa Aktif</p>
                  <div className="flex flex-wrap gap-1.5">
                    {languages.map((lang) => {
                      const code = lang.code.toLowerCase()
                      const selected = selectedLangs.includes(code)
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => toggleLanguage(code)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                            selected
                              ? 'border-[#7d061d] bg-[#7d061d]/10 text-[#7d061d]'
                              : 'border-[#dfbfbe] bg-white text-[#584141] hover:bg-[#fff0ef]'
                          }`}
                        >
                          <span>{lang.flagEmoji}</span>
                          <span>{lang.name.replace(/^Bahasa\s+/i, '')}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Focus / Teaching Subjects */}
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#584141]">
                    {isStudent ? 'Fokus Materi Belajar' : 'Materi yang Diajarkan'}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={subjectDraft}
                      onChange={(e) => setSubjectDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addSubject(subjectDraft)
                        }
                      }}
                      className={inputCls}
                      placeholder="Contoh: Hiragana, N5, Speaking"
                    />
                    <button
                      type="button"
                      onClick={() => addSubject(subjectDraft)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#f9eaed] px-3 py-2 text-xs font-bold text-[#7d061d] hover:bg-[#f2d6dc] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah
                    </button>
                  </div>
                  {subjects.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {subjects.map((sub) => (
                        <span
                          key={sub}
                          className="inline-flex items-center gap-1 rounded-full bg-[#7d061d]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#7d061d]"
                        >
                          {sub}
                          <button
                            type="button"
                            onClick={() => setSubjects((prev) => prev.filter((s) => s !== sub))}
                            className="hover:text-red-700 cursor-pointer"
                            aria-label={`Hapus ${sub}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {SUBJECT_SUGGESTIONS.filter(
                      (sug) => !subjects.some((s) => s.toLowerCase() === sug.toLowerCase()),
                    ).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => addSubject(sug)}
                        className="rounded-full border border-[#dfbfbe] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#6f4e56] hover:bg-[#fff0ef] cursor-pointer"
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busySave}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#7d061d] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {busySave ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
                {onOpenStats && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenStats()
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2.5 text-xs font-bold text-[#2b171b] hover:bg-[#fff0ef] cursor-pointer"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[#005e5a]" />
                    Statistik
                  </button>
                )}
                {onOpenAbout && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenAbout()
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-4 py-2.5 text-xs font-bold text-[#2b171b] hover:bg-[#fff0ef] cursor-pointer"
                  >
                    <Info className="h-3.5 w-3.5 text-[#7d061d]" />
                    Tentang
                  </button>
                )}
              </div>
            </form>
          )}

          {/* TAB: KARTU ID */}
          {tab === 'id-card' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#6f4e56]">
                  Klik kartu untuk memutar Depan &amp; Belakang
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsLandscape(false)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                      !isLandscape ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Tegak
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLandscape(true)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                      isLandscape ? 'bg-[#7d061d] text-white' : 'bg-[#f9eaed] text-[#6f4e56]'
                    }`}
                  >
                    Mendatar
                  </button>
                </div>
              </div>

              <div className="flex justify-center">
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
                  className={`cursor-pointer select-none overflow-hidden rounded-[22px] border-2 border-[#7d061d]/35 bg-white shadow-[0_22px_50px_-20px_rgba(74,18,25,0.42)] transition-transform duration-300 hover:scale-[1.01] ${
                    isLandscape
                      ? 'w-full max-w-[400px] aspect-[85.6/53.98]'
                      : 'w-full max-w-[262px] aspect-[53.98/85.6]'
                  } flex flex-col`}
                >
                  {!showBack ? (
                    isLandscape ? (
                      <>
                        <div className="bg-[#7d061d] px-4 py-2.5 text-white flex items-center justify-between gap-2">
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
                        <div className="flex-1 p-4 flex items-center gap-3.5">
                          {user.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={user.avatarUrl}
                              alt={displayName}
                              className="h-16 w-16 rounded-xl object-cover border border-[#dfbfbe] shrink-0"
                            />
                          ) : (
                            <div className="h-16 w-16 rounded-xl bg-[#ffe9e8] text-[#7d061d] text-lg font-extrabold flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-sm font-extrabold text-[#251818] truncate">
                              {displayName}
                            </p>
                            <span className="inline-block rounded-full bg-[#ffe9e8] px-2.5 py-0.5 text-[10px] font-bold text-[#7d061d]">
                              {roleLabel}
                            </span>
                            <p className="font-mono text-[11px] font-bold text-[#584141]">
                              {memberCode}
                            </p>
                          </div>
                        </div>
                        <div className="border-t border-[#f0dce0] bg-[#fff8f7] px-4 py-2 flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-bold text-[#251818] truncate">
                            {idCardLanguageValue}
                          </span>
                          <span className="font-semibold text-[#584141] shrink-0">
                            Sejak {joinedYear}
                          </span>
                        </div>
                      </>
                    ) : (
                      <CorporateWaveIdFront
                        name={displayName}
                        roleLabel={roleLabel}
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
                      <div className="bg-[#7d061d] h-2 w-full" />
                      <div className="flex-1 p-4 flex items-center justify-between gap-3">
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
                          <p className="text-[10px] leading-relaxed text-[#584141]">
                            Kartu anggota resmi AwanNippon. Apabila menemukan kartu ini, harap kembalikan ke pemilik atau hubungi situs resmi.
                          </p>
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
                              className="h-20 w-20 rounded-lg border border-[#dfbfbe] bg-white p-1"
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

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBack((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0ef] px-3.5 py-2 text-xs font-semibold text-[#251818] hover:bg-[#ffe9e8] cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  {showBack ? 'Lihat Depan' : 'Putar Kartu'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-3.5 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef] cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#005e5a]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Disalin' : 'Salin ID'}
                </button>
                <a
                  href={verifyPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dfbfbe] bg-white px-3.5 py-2 text-xs font-semibold text-[#251818] hover:bg-[#fff0ef]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Verifikasi
                </a>
              </div>

              <button
                type="button"
                disabled={busyPdf}
                onClick={handleDownloadPdf}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#7d061d] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {busyPdf ? 'Menyiapkan PDF...' : 'Unduh Kartu (PDF)'}
              </button>
            </div>
          )}

          {/* TAB: PENGATURAN */}
          {tab === 'settings' && (
            <div className="space-y-4">
              {activeLanguage && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#f0dce0] bg-[#fdf4f5] p-3.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl">{activeLanguage.flagEmoji}</span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6f4e56]">
                        Bahasa Belajar Aktif
                      </p>
                      <p className="text-xs font-bold text-[#2b171b] truncate">
                        {activeLanguage.name} ({activeLanguage.nativeName})
                      </p>
                    </div>
                  </div>
                  {onOpenLanguagePicker && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onOpenLanguagePicker()
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs font-bold text-[#9e2431] hover:bg-[#f9eaed] cursor-pointer shrink-0"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Ganti
                    </button>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-[#f0dce0] bg-white p-4 space-y-2.5">
                <p className="text-xs font-bold text-[#2b171b]">Suara &amp; Pelafalan</p>
                <p className="text-[11px] text-[#6f4e56]">
                  Atur volume efek, suara bawaan perangkat, dan uji pelafalan bahasa.
                </p>
                <SoundControl />
              </div>

              {onOpenAbout && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenAbout()
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#f0dce0] bg-[#fdf4f5] p-3.5 text-left transition hover:bg-[#f9eaed] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#7d061d]/10 text-[#7d061d]">
                      <Info className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2b171b]">Tentang AwanNippon</p>
                      <p className="text-[11px] text-[#6f4e56] truncate">
                        Info aplikasi, pengembang &amp; sumber belajar
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#6f4e56]" />
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export default ProfileModal
