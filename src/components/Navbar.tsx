import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  Gamepad2,
  Heart,
  Info,
  LogIn,
  LogOut,
  PenTool,
  Settings2,
  Trophy,
  User,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PublicLanguageOption } from './LanguagePickerModal'
import SoundControl from './SoundControl'

function Navbar({
  activeLevel,
  xp,
  weakCount = 0,
  stopwatchLabel = '',
  authUser,
  activeLanguage,
  onOpenLanguagePicker,
  onOpenAuth,
  onOpenProfile,
  onOpenSupport,
  onOpenLeaderboard,
  onLogout,
  onNavigate,
}: {
  activeLevel: string | number | null
  xp: number
  weakCount?: number
  stopwatchLabel?: string
  authUser: { id: string; name: string; email: string } | null
  activeLanguage?: PublicLanguageOption | null
  onOpenLanguagePicker?: () => void
  onOpenAuth: () => void
  onOpenProfile: () => void
  onOpenSupport: () => void
  onOpenLeaderboard: () => void
  onLogout: () => void
  onNavigate: (level: string | number | null) => void
}) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const settingsMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isSettingsOpen) return

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !settingsMenuRef.current?.contains(event.target)) {
        setIsSettingsOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSettingsOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isSettingsOpen])

  const navItems = [
    {
      id: null,
      label: 'Game',
      icon: Gamepad2,
      isActive: activeLevel !== 'canvas' && activeLevel !== 'about' && activeLevel !== 'remedial',
    },
    { id: 'canvas', label: 'Menulis', icon: PenTool, isActive: activeLevel === 'canvas' },
    {
      id: 'remedial',
      label: 'Remedial',
      icon: AlertTriangle,
      badge: weakCount > 0 ? weakCount : undefined,
      isActive: activeLevel === 'remedial',
    },
    { id: 'leaderboard', label: 'Peringkat', icon: Trophy, isActive: false, onClick: onOpenLeaderboard },
    {
      id: 'stats',
      label: stopwatchLabel ? `Statistik (${stopwatchLabel})` : 'Statistik',
      icon: BarChart3,
      isActive: activeLevel === 'stats',
    },
    { id: 'about', label: 'Tentang', icon: Info, isActive: activeLevel === 'about' },
    { id: 'donation', label: 'Donasi', icon: Heart, isActive: false, onClick: onOpenSupport },
  ]

  return (
    <nav className="sticky top-0 z-30 bg-[#fffafb]/95 backdrop-blur-md shadow-[0_8px_30px_-12px_rgba(158,36,49,0.14)] mb-4 sm:mb-8">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate(null)}
          className="flex items-center gap-2 text-left cursor-pointer group shrink-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#c83e37] text-white font-jp-serif font-bold text-base sm:text-lg flex items-center justify-center shadow-sm group-hover:bg-[#b0342e] transition">
            {!activeLanguage || activeLanguage.code === 'ja' ? 'あ' : activeLanguage.flagEmoji}
          </span>
          <div>
            <p className="font-jp-serif text-xs sm:text-sm font-bold text-[#9e2431] leading-tight">
              {!activeLanguage || activeLanguage.code === 'ja' ? 'ひらがな道場' : activeLanguage.name}
            </p>
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#6f4e56] leading-tight">
              AwanNippon
            </p>
          </div>
        </button>

        {/* Navigation Links */}
        <div className="flex items-center gap-1 sm:gap-2 order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:justify-center overflow-x-auto lg:overflow-visible bg-[#f9eaed] lg:bg-transparent p-1 lg:p-0 rounded-xl">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick || (() => onNavigate(item.id))}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 rounded-lg lg:rounded-xl text-xs font-semibold transition cursor-pointer ${
                  item.isActive
                    ? 'bg-[#9e2431] text-white shadow-sm'
                    : 'bg-transparent md:bg-[#f9eaed] hover:bg-[#f2d6dc] text-[#2b171b]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      item.isActive ? 'bg-white text-[#9e2431]' : 'bg-[#c83e37] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* XP and user settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 order-2 lg:order-3">
          {onOpenLanguagePicker && activeLanguage && (
            <button
              type="button"
              onClick={onOpenLanguagePicker}
              title="Ganti bahasa belajar"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#e7cdd2] bg-white hover:bg-[#f9eaed] text-[11px] sm:text-xs font-bold text-[#2b171b] transition cursor-pointer whitespace-nowrap"
            >
              <span>{activeLanguage.flagEmoji}</span>
              <span className="uppercase">{activeLanguage.code}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6f4e56]" />
            </button>
          )}
          <div className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#f9eaed] text-[11px] sm:text-xs font-semibold text-[#9e2431] whitespace-nowrap">
            XP: <span className="font-bold text-[#c83e37]">{xp}</span>
          </div>
          <div className="relative" ref={settingsMenuRef}>
            <button
              type="button"
              onClick={() => setIsSettingsOpen((open) => !open)}
              aria-haspopup="dialog"
              aria-expanded={isSettingsOpen}
              aria-controls="navbar-settings"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#9e2431] hover:bg-[#861e29] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              <span>Pengaturan</span>
            </button>
            {isSettingsOpen && (
              <section
                id="navbar-settings"
                role="dialog"
                aria-label="Pengaturan pengguna"
                className="absolute right-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-1.5rem))] space-y-4 rounded-2xl bg-[#fffafb] p-4 shadow-[0_18px_45px_-10px_rgba(158,36,49,0.25)]"
              >
                {authUser ? (
                  <div className="space-y-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#6f4e56]">Akun</p>
                      <p className="truncate text-sm font-semibold text-[#2b171b]">{authUser.name}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsOpen(false)
                          onOpenProfile()
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#9e2431]/10 px-3 py-2 text-xs font-semibold text-[#9e2431] transition hover:bg-[#9e2431]/15"
                      >
                        <User className="h-4 w-4" />
                        Profil
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsOpen(false)
                          onLogout()
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c83e37]/15 px-3 py-2 text-xs font-semibold text-[#c83e37] transition hover:bg-[#c83e37]/25"
                      >
                        <LogOut className="h-4 w-4" />
                        Keluar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false)
                      onOpenAuth()
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#9e2431] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#861e29]"
                  >
                    <LogIn className="h-4 w-4" />
                    Masuk atau buat akun
                  </button>
                )}
                <div className="border-t border-[#f2d6dc] pt-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#6f4e56]">Suara</p>
                  <SoundControl />
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}

export default Navbar
