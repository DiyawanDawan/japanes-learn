import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  Flame,
  Gamepad2,
  Gift,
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
  Zap,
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

type OpenMenuId = 'latihan' | 'progres' | 'settings' | null

interface DropdownItem {
  id: string
  label: string
  desc: string
  icon: typeof BookOpen
  badge?: number
  isActive: boolean
  onSelect: () => void
}

function Navbar({
  activeLevel,
  xp,
  weakCount = 0,
  streakDays = 0,
  energy = 25,
  stopwatchLabel = '',
  authUser,
  activeLanguage,
  uiConfig,
  onOpenLanguagePicker,
  onOpenAuth,
  onOpenProfile,
  onOpenIdCard,
  onOpenStreak,
  onOpenSupport,
  onOpenLeaderboard,
  onLogout,
  onNavigate,
}: {
  activeLevel: string | number | null
  xp: number
  weakCount?: number
  streakDays?: number
  energy?: number
  stopwatchLabel?: string
  authUser: PublicAuthUser | null
  activeLanguage?: PublicLanguageOption | null
  uiConfig?: LanguageUiConfig
  onOpenLanguagePicker?: () => void
  onOpenAuth: () => void
  onOpenProfile: () => void
  onOpenIdCard?: () => void
  onOpenStreak?: () => void
  onOpenSupport: () => void
  onOpenLeaderboard: () => void
  onLogout: () => void
  onNavigate: (level: string | number | null) => void
}) {
  const [openMenu, setOpenMenu] = useState<OpenMenuId>(null)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const navRef = useRef<HTMLElement>(null)
  const canUsePortal = Boolean(authUser && isPortalRole(authUser.role))

  // Non-realtime notification badge fetch (on mount / page change / menu open)
  useEffect(() => {
    if (!canUsePortal) {
      setUnreadNotifications(0)
      return
    }
    let cancelled = false
    fetch('/api/admin/notifications?unreadOnly=true')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.ok) {
          setUnreadNotifications(Number(json.unreadCount ?? 0))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [canUsePortal, activeLevel, openMenu])

  useEffect(() => {
    if (!openMenu) return

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) {
        setOpenMenu(null)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [openMenu])

  const toggleMenu = (menu: Exclude<OpenMenuId, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu))
  }

  const handleNavigate = (target: string | number | null) => {
    setOpenMenu(null)
    onNavigate(target)
  }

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
    activeLevel !== 'quests' &&
    activeLevel !== 'about' &&
    activeLevel !== 'remedial' &&
    activeLevel !== 'stats'

  const latihanItems: DropdownItem[] = [
    ...(uiConfig?.enableWritingCanvas !== false
      ? [
          {
            id: 'canvas',
            label: 'Menulis',
            desc: 'Latih goresan huruf di kanvas',
            icon: PenTool,
            isActive: activeLevel === 'canvas',
            onSelect: () => handleNavigate('canvas'),
          },
        ]
      : []),
    {
      id: 'remedial',
      label: 'Remedial',
      desc: 'Ulangi huruf yang sering keliru',
      icon: AlertTriangle,
      badge: weakCount > 0 ? weakCount : undefined,
      isActive: activeLevel === 'remedial',
      onSelect: () => handleNavigate('remedial'),
    },
  ]

  const progresItems: DropdownItem[] = [
    {
      id: 'leaderboard',
      label: 'Peringkat',
      desc: 'Top pemain & streak mingguan',
      icon: Trophy,
      isActive: false,
      onSelect: () => {
        setOpenMenu(null)
        onOpenLeaderboard()
      },
    },
    {
      id: 'stats',
      label: stopwatchLabel ? `Statistik (${stopwatchLabel})` : 'Statistik',
      desc: 'Grafik tren akurasi & riwayat sesi',
      icon: BarChart3,
      isActive: activeLevel === 'stats',
      onSelect: () => handleNavigate('stats'),
    },
  ]

  const isLatihanActive = latihanItems.some((item) => item.isActive)
  const isProgresActive = progresItems.some((item) => item.isActive)

  const renderDropdownPanel = (items: DropdownItem[], align: 'left' | 'right' = 'left') => (
    <div
      role="menu"
      className={`absolute top-full z-40 mt-2 w-64 rounded-2xl border border-[#f0dce0] bg-[#fffafb] p-1.5 shadow-[0_18px_45px_-10px_rgba(125,6,29,0.22)] ${
        align === 'right' ? 'right-0' : 'left-0'
      }`}
    >
      {items.map((item) => {
        const Icon = item.icon
        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            onClick={item.onSelect}
            className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
              item.isActive
                ? 'bg-[#7d061d] text-white'
                : 'text-[#2b171b] hover:bg-[#f9eaed]'
            }`}
          >
            <span
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                item.isActive
                  ? 'bg-white/15 text-white'
                  : 'bg-[#f9eaed] text-[#7d061d]'
              }`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <span className="truncate">{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                      item.isActive
                        ? 'bg-white text-[#7d061d]'
                        : 'bg-[#c83e37] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
              <span
                className={`mt-0.5 block text-[11px] leading-snug ${
                  item.isActive ? 'text-[#f9d7de]' : 'text-[#6f4e56]'
                }`}
              >
                {item.desc}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )

  return (
    <nav
      ref={navRef}
      className="sticky top-0 z-30 bg-[#fffafb]/95 backdrop-blur-md shadow-[0_8px_30px_-12px_rgba(125,6,29,0.14)] mb-4 sm:mb-6"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNavigate(null)}
          className="flex items-center gap-2 text-left cursor-pointer group shrink-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#c83e37] text-white font-jp-serif font-bold text-base sm:text-lg flex items-center justify-center shadow-sm group-hover:bg-[#b0342e] transition">
            {!activeLanguage || activeLanguage.code === 'ja' ? 'あ' : activeLanguage.flagEmoji}
          </span>
          <div>
            <p className="font-jp-serif text-xs sm:text-sm font-bold text-[#7d061d] leading-tight">
              {!activeLanguage || activeLanguage.code === 'ja' ? 'ひらがな道場' : activeLanguage.name}
            </p>
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#6f4e56] leading-tight">
              AwanNippon
            </p>
          </div>
        </button>

        {/* Grouped Navigation Links (no horizontal clipping — dropdowns work cleanly on all viewports!) */}
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-1 sm:gap-1.5 order-3 lg:order-2 w-full lg:w-auto lg:flex-1">
          {/* Primary Direct Links */}
          <button
            type="button"
            onClick={() => handleNavigate(null)}
            className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              isLearnActive
                ? 'bg-[#7d061d] text-white shadow-sm'
                : 'bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Belajar</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('games')}
            className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              isGameActive
                ? 'bg-[#7d061d] text-white shadow-sm'
                : 'bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b]'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Game</span>
          </button>

          {uiConfig?.enableQuests !== false && (
            <button
              type="button"
              onClick={() => handleNavigate('quests')}
              className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeLevel === 'quests'
                  ? 'bg-[#7d061d] text-white shadow-sm'
                  : 'bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b]'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Misi</span>
            </button>
          )}

          {/* Group 1: Latihan (Menulis + Remedial) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('latihan')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'latihan'}
              className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isLatihanActive || openMenu === 'latihan'
                  ? 'bg-[#7d061d] text-white shadow-sm'
                  : 'bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Latihan</span>
              {weakCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                    isLatihanActive || openMenu === 'latihan'
                      ? 'bg-white text-[#7d061d]'
                      : 'bg-[#c83e37] text-white'
                  }`}
                >
                  {weakCount}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  openMenu === 'latihan' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openMenu === 'latihan' && renderDropdownPanel(latihanItems, 'left')}
          </div>

          {/* Group 2: Progres (Peringkat + Statistik) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('progres')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'progres'}
              className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isProgresActive || openMenu === 'progres'
                  ? 'bg-[#7d061d] text-white shadow-sm'
                  : 'bg-[#f9eaed] hover:bg-[#f0dce0] text-[#2b171b]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Progres</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  openMenu === 'progres' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openMenu === 'progres' && renderDropdownPanel(progresItems, 'left')}
          </div>

          {/* Direct Donation Button on Top Nav */}
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null)
              onOpenSupport()
            }}
            className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ffe9e8] hover:bg-[#fbd5d3] text-[#c83e37] transition cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Donasi</span>
          </button>
        </div>

        {/* Right Cluster: Language, Status Badges, XP & Account */}
        <div className="flex items-center gap-1.5 order-2 lg:order-3 shrink-0">
          {onOpenLanguagePicker && activeLanguage && (
            <button
              type="button"
              onClick={onOpenLanguagePicker}
              title="Ganti bahasa belajar"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#e7cdd2] bg-white hover:bg-[#f9eaed] text-[11px] font-bold text-[#2b171b] transition cursor-pointer whitespace-nowrap"
            >
              <span>{activeLanguage.flagEmoji}</span>
              <span className="uppercase">{activeLanguage.code}</span>
              <ChevronDown className="w-3 h-3 text-[#6f4e56]" />
            </button>
          )}
          {uiConfig?.enableStreakFreeze !== false && (
            <button
              type="button"
              onClick={onOpenStreak}
              title="Daily Streak & Pelindung Streak"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#ffe9e8] hover:bg-[#fbd5d3] text-[11px] font-extrabold text-[#c83e37] transition cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{streakDays}</span>
            </button>
          )}
          {uiConfig?.enableEnergySystem !== false && (
            <span
              title="Energi belajar"
              className="hidden xl:inline-flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#f9eaed] text-[11px] font-extrabold text-[#7d061d] whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 fill-current text-[#c83e37]" />
              <span>{energy}</span>
            </span>
          )}
          {canUsePortal && (
            <Link
              href="/admin?tab=overview"
              title="Notifikasi Portal Guru (non-realtime)"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#f9eaed] text-[#7d061d] hover:bg-[#f0dce0] transition"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#c83e37] px-1 text-[9px] font-extrabold text-white">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </Link>
          )}
          <div className="hidden sm:block px-2.5 py-1.5 rounded-full bg-[#f9eaed] text-[11px] font-semibold text-[#7d061d] whitespace-nowrap">
            XP: <span className="font-extrabold text-[#c83e37]">{xp}</span>
          </div>

          {/* Account / Settings Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('settings')}
              aria-haspopup="dialog"
              aria-expanded={openMenu === 'settings'}
              aria-controls="navbar-settings"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#7d061d] hover:bg-[#610516] text-white text-xs font-semibold shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="w-4 h-4" />
              <span className="hidden sm:inline">Akun</span>
              <ChevronDown
                className={`hidden sm:inline w-3.5 h-3.5 transition-transform ${
                  openMenu === 'settings' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openMenu === 'settings' && (
              <section
                id="navbar-settings"
                role="dialog"
                aria-label="Pengaturan pengguna"
                className="absolute right-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-1.5rem))] space-y-3.5 rounded-2xl border border-[#f0dce0] bg-[#fffafb] p-4 shadow-[0_18px_45px_-10px_rgba(125,6,29,0.25)]"
              >
                {/* Mobile XP & Streak quick stats */}
                <div className="flex sm:hidden items-center justify-between gap-2 rounded-xl bg-[#f9eaed] px-3 py-2 text-[11px] font-bold">
                  <span className="text-[#7d061d]">XP: {xp}</span>
                  {uiConfig?.enableStreakFreeze !== false && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null)
                        onOpenStreak?.()
                      }}
                      className="inline-flex items-center gap-1 text-[#c83e37]"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      {streakDays} hari
                    </button>
                  )}
                  {uiConfig?.enableEnergySystem !== false && (
                    <span className="inline-flex items-center gap-0.5 text-[#7d061d]">
                      <Zap className="h-3.5 w-3.5 fill-current text-[#c83e37]" />
                      {energy}
                    </span>
                  )}
                </div>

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
                          setOpenMenu(null)
                          onOpenProfile()
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7d061d]/10 px-3 py-2 text-xs font-semibold text-[#7d061d] transition hover:bg-[#7d061d]/15 cursor-pointer"
                      >
                        <User className="h-3.5 w-3.5" />
                        Profil
                      </button>
                      {onOpenIdCard ? (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu(null)
                            onOpenIdCard()
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f9eaed] px-3 py-2 text-xs font-semibold text-[#2b171b] transition hover:bg-[#f0dce0] cursor-pointer"
                        >
                          <IdCard className="h-3.5 w-3.5" />
                          Kartu ID
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu(null)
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
                        onClick={() => setOpenMenu(null)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#7d061d]/25 bg-[#fff0ef] px-3 py-2 text-xs font-bold text-[#7d061d] transition hover:bg-[#ffe4e2]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {authUser.role === 'teacher' ? 'Portal Guru' : 'Portal Guru & Admin'}
                          {unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
                        </span>
                      </Link>
                    )}

                    {onOpenIdCard && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null)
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
                      setOpenMenu(null)
                      onOpenAuth()
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7d061d] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#610516] cursor-pointer"
                  >
                    <LogIn className="h-4 w-4" />
                    Masuk atau buat akun
                  </button>
                )}
                <div className="border-t border-[#f2d6dc] pt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate('about')}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      activeLevel === 'about'
                        ? 'bg-[#7d061d] text-white'
                        : 'bg-[#f9eaed] text-[#2b171b] hover:bg-[#f0dce0]'
                    }`}
                  >
                    <Info className="h-3.5 w-3.5" />
                    <span>Tentang AwanNippon</span>
                  </button>
                </div>
                <div className="border-t border-[#f2d6dc] pt-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#6f4e56]">
                    Suara
                  </p>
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
