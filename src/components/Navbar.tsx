import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  Gamepad2,
  Heart,
  IdCard,
  Info,
  LogIn,
  LogOut,
  PenTool,
  Settings2,
  ShieldCheck,
  Trophy,
  User,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  getShortRoleLabel,
  getUserInitials,
  isPortalRole,
  type PublicAuthUser,
} from '@/types/auth'
import type { LanguageUiConfig } from '@/types/curriculum'
import type { PublicLanguageOption } from './LanguagePickerModal'
import SoundControl from './SoundControl'

function Navbar({
  activeLevel,
  xp,
  weakCount = 0,
  stopwatchLabel = '',
  authUser,
  activeLanguage,
  uiConfig,
  onOpenLanguagePicker,
  onOpenAuth,
  onOpenProfile,
  onOpenIdCard,
  onOpenSupport,
  onOpenLeaderboard,
  onLogout,
  onNavigate,
}: {
  activeLevel: string | number | null
  xp: number
  weakCount?: number
  stopwatchLabel?: string
  authUser: PublicAuthUser | null
  activeLanguage?: PublicLanguageOption | null
  uiConfig?: LanguageUiConfig
  onOpenLanguagePicker?: () => void
  onOpenAuth: () => void
  onOpenProfile: () => void
  onOpenIdCard?: () => void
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

  const gameViews = new Set<string | number>([
    'games',
    1,
    2,
    3,
    'weak',
    'matching',
    'shooter',
    'kotoblade',
    'vocabulary',
    'writing-quiz',
    'listening',
  ])
  const isGameActive = activeLevel !== null && gameViews.has(activeLevel)
  const isLearnActive =
    !isGameActive &&
    activeLevel !== 'canvas' &&
    activeLevel !== 'about' &&
    activeLevel !== 'remedial' &&
    activeLevel !== 'stats'

  const navItems = [
    {
      id: null,
      label: 'Belajar',
      icon: BookOpen,
      isActive: isLearnActive,
    },
    {
      id: 'games',
      label: 'Game',
      icon: Gamepad2,
      isActive: isGameActive,
    },
    ...(uiConfig?.enableWritingCanvas !== false
      ? [{ id: 'canvas', label: 'Menulis', icon: PenTool, isActive: activeLevel === 'canvas' }]
      : []),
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
                    <div className="flex items-center gap-2.5 min-w-0">
                      {authUser.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={authUser.avatarUrl}
                          alt={authUser.name}
                          className="h-9 w-9 rounded-full object-cover border border-[#f0dce0] shrink-0"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-[#ffe9e8] text-[#7d061d] text-xs font-extrabold flex items-center justify-center shrink-0">
                          {getUserInitials(authUser.name)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#2b171b]">{authUser.name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="inline-block rounded-full bg-[#7d061d]/10 px-2 py-0.5 text-[10px] font-bold text-[#7d061d]">
                            {getShortRoleLabel(authUser.role)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsOpen(false)
                          onOpenProfile()
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9e2431]/10 px-3 py-2 text-xs font-semibold text-[#9e2431] transition hover:bg-[#9e2431]/15 cursor-pointer"
                      >
                        <User className="h-3.5 w-3.5" />
                        Profil
                      </button>
                      {onOpenIdCard ? (
                        <button
                          type="button"
                          onClick={() => {
                            setIsSettingsOpen(false)
                            onOpenIdCard()
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f9eaed] px-3 py-2 text-xs font-semibold text-[#2b171b] transition hover:bg-[#f2d6dc] cursor-pointer"
                        >
                          <IdCard className="h-3.5 w-3.5" />
                          Kartu ID
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsSettingsOpen(false)
                            onLogout()
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c83e37]/15 px-3 py-2 text-xs font-semibold text-[#c83e37] transition hover:bg-[#c83e37]/25 cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Keluar
                        </button>
                      )}
                    </div>

                    {isPortalRole(authUser.role) && (
                      <Link
                        href="/admin"
                        onClick={() => setIsSettingsOpen(false)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#7d061d]/25 bg-[#fff0ef] px-3 py-2 text-xs font-bold text-[#7d061d] transition hover:bg-[#ffe4e2]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {authUser.role === 'teacher' ? 'Portal Guru' : 'Portal Guru & Admin'}
                        </span>
                      </Link>
                    )}

                    {onOpenIdCard && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsOpen(false)
                          onLogout()
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#c83e37]/12 px-3 py-2 text-xs font-semibold text-[#c83e37] transition hover:bg-[#c83e37]/20 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Keluar Akun
                      </button>
                    )}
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
