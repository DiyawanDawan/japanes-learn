'use client'

import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  Globe,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TAB_GROUPS, TAB_ITEMS } from './adminNav'
import AdminHighlightNoteLayer from './AdminHighlightNoteLayer'
import LanguageFlagIcon from './LanguageFlagIcon'
import type { AdminTab, AppUserRole, LanguageRow } from './types'

interface AdminNotificationItem {
  id: string
  type: 'comment_created' | 'comment_resolved' | 'collaborator_invited' | 'collaborator_updated' | string
  title: string
  message: string
  targetType?: string | null
  targetId?: string | null
  href: string
  isRead: boolean
  createdAt?: string
  collaboratorStatus?: 'pending' | 'accepted' | 'rejected' | null
  isAccessRequest?: boolean
}

interface AdminShellProps {
  activeTab: AdminTab
  title: string
  subtitle?: string
  adminEmail?: string
  userRole?: AppUserRole
  languages?: LanguageRow[]
  selectedLang?: string
  onSelectLang?: (code: string) => void
  headerActions?: React.ReactNode
  backHref?: string
  backLabel?: string
  hidePageHeader?: boolean
  onSelectTab?: (tab: AdminTab) => void
  onLogout?: () => void
  children: React.ReactNode
}

export default function AdminShell({
  activeTab,
  title,
  subtitle,
  adminEmail: propAdminEmail,
  userRole: propUserRole,
  languages = [],
  selectedLang = 'ja',
  onSelectLang,
  headerActions,
  backHref,
  backLabel = 'Kembali',
  hidePageHeader = false,
  onSelectTab,
  onLogout,
  children,
}: AdminShellProps) {
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [fetchedUser, setFetchedUser] = useState<{
    name: string
    email: string
    role: AppUserRole
  } | null>(null)
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([])
  const [badgeCount, setBadgeCount] = useState(0)
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifBusyId, setNotifBusyId] = useState<string | null>(null)

  const notifRef = useRef<HTMLDivElement | null>(null)
  const profileRef = useRef<HTMLDivElement | null>(null)

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true)
    try {
      const res = await fetch('/api/admin/notifications')
      const json = await res.json()
      if (res.ok && json.ok) {
        setNotifications(json.items ?? [])
        setBadgeCount(Number(json.unreadCount ?? json.badgeCount) || 0)
      }
    } catch {
      // ignore background notification errors
    } finally {
      setNotifLoading(false)
    }
  }, [])

  const markNotificationRead = async (id: string) => {
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markRead', id }),
      })
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        )
        setBadgeCount((prev) => Math.max(0, prev - 1))
      }
    } catch {
      // ignore
    }
  }

  const markAllNotificationsRead = async () => {
    setNotifBusyId('all')
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markAllRead' }),
      })
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
        setBadgeCount(0)
      }
    } finally {
      setNotifBusyId(null)
    }
  }

  const respondInvitationFromNotif = async (
    notif: AdminNotificationItem,
    decision: 'accepted' | 'rejected',
  ) => {
    if (!notif.targetId) return
    setNotifBusyId(notif.id)
    try {
      const res = await fetch('/api/admin/collaborators', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: notif.targetId,
          action: 'respond',
          status: decision,
        }),
      })
      if (res.ok) {
        if (!notif.isRead) {
          await markNotificationRead(notif.id)
        }
        await loadNotifications()
      }
    } finally {
      setNotifBusyId(null)
    }
  }

  useEffect(() => {
    let active = true
    if (!propAdminEmail || !propUserRole) {
      fetch('/api/auth/me')
        .then((r) => r.json())
        .then((json) => {
          if (active && json?.ok && json?.user) {
            const roleVal =
              json.user.role === 'super_admin'
                ? 'super_admin'
                : json.user.role === 'teacher'
                  ? 'teacher'
                  : 'student'
            setFetchedUser({
              name: String(json.user.name || 'Pengelola'),
              email: String(json.user.email || ''),
              role: roleVal,
            })
          }
        })
        .catch(() => {})
    }
    loadNotifications()
    return () => {
      active = false
    }
  }, [propAdminEmail, propUserRole, loadNotifications])

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false)
        setProfileOpen(false)
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const effectiveRole: AppUserRole = propUserRole ?? fetchedUser?.role ?? 'super_admin'
  const roleLabel =
    effectiveRole === 'super_admin' ? 'Super Admin' : effectiveRole === 'teacher' ? 'Guru' : 'Siswa'
  const displayEmail = propAdminEmail || fetchedUser?.email || roleLabel
  const displayName = fetchedUser?.name || displayEmail.split('@')[0] || roleLabel
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'A'

  const handleLogout = async () => {
    setProfileOpen(false)
    if (onLogout) {
      onLogout()
      return
    }
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/admin')
  }

  const renderNavItems = (closeMobileOnClick: boolean, collapsed = false) =>
    TAB_GROUPS.map((group) => {
      const visibleItems = TAB_ITEMS.filter(
        (i) =>
          i.group === group &&
          !i.sidebarHidden &&
          (!i.allowedRoles || i.allowedRoles.includes(effectiveRole)),
      )
      if (visibleItems.length === 0) return null
      return (
        <div key={group} className="flex flex-col gap-1">
          {!collapsed && (
            <p className="px-3 pt-1 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#584141]">
              {group}
            </p>
          )}
          {visibleItems.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          const cls = `inline-flex shrink-0 items-center ${
            collapsed ? 'justify-center w-10 h-10 mx-auto' : 'gap-3 px-3.5 py-2.5'
          } rounded-full text-[13px] font-semibold transition whitespace-nowrap cursor-pointer ${
            active
              ? 'bg-[#7d061d] text-white shadow-sm'
              : 'text-[#584141] hover:bg-[#fff0ef] hover:text-[#251818]'
          }`

          if (onSelectTab) {
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => {
                  onSelectTab(item.id)
                  if (closeMobileOnClick) setMobileMenuOpen(false)
                }}
                className={cls}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </button>
            )
          }

          return (
            <Link
              key={item.id}
              href={`/admin?tab=${item.id}`}
              title={item.label}
              aria-label={item.label}
              onClick={() => {
                if (closeMobileOnClick) setMobileMenuOpen(false)
              }}
              className={cls}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          )
        })}
      </div>
      )
    })

  return (
    <div className="min-h-screen bg-[#fff8f7] text-[#251818] flex flex-col">
      {/* Sticky Top Admin Bar (Stitch Redesign) */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#dfbfbe]/50 bg-white/95 backdrop-blur-md">
        <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Top-Left: Mobile Hamburger + Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Buka atau tutup menu navigasi"
              className="inline-flex lg:hidden items-center justify-center rounded-full w-9 h-9 bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8] hover:text-[#7d061d] transition cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <Link href="/admin" className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo_awannippon.jpeg"
                alt="Logo AwanNippon"
                className="w-10 h-10 rounded-xl object-cover border border-[#f0dce0] bg-white shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <p className="text-[15px] font-bold text-[#7d061d] truncate">
                  {effectiveRole === 'teacher' ? 'Portal Guru AwanNippon' : 'AwanNippon Admin'}
                </p>
                <p className="hidden sm:block text-xs font-medium text-[#584141]">
                  Panel Kelola Kurikulum &amp; Kolaborasi
                </p>
              </div>
            </Link>
          </div>

          {/* Top-Right: Workflow Pill + Notifications + Profile Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fff0ef] border border-[#dfbfbe]/40 text-xs font-semibold">
              <Link
                href="/admin?tab=curriculum"
                onClick={(e) => {
                  if (onSelectTab) {
                    e.preventDefault()
                    onSelectTab('curriculum')
                  }
                }}
                className={
                  activeTab === 'curriculum'
                    ? 'text-[#7d061d] font-bold'
                    : 'text-[#584141] hover:text-[#7d061d] transition'
                }
              >
                1. Kurikulum
              </Link>
              <span className="text-[#8c7170]">→</span>
              <Link
                href="/admin?tab=units"
                onClick={(e) => {
                  if (onSelectTab) {
                    e.preventDefault()
                    onSelectTab('units')
                  }
                }}
                className={
                  activeTab === 'units'
                    ? 'text-[#7d061d] font-bold'
                    : 'text-[#584141] hover:text-[#7d061d] transition'
                }
              >
                2. Materi Belajar
              </Link>
              <span className="text-[#8c7170]">→</span>
              <Link
                href="/admin?tab=games"
                onClick={(e) => {
                  if (onSelectTab) {
                    e.preventDefault()
                    onSelectTab('games')
                  }
                }}
                className={
                  activeTab === 'games'
                    ? 'text-[#004441] font-bold'
                    : 'text-[#584141] hover:text-[#004441] transition'
                }
              >
                3. Arena Game
              </Link>
            </div>

            {/* Notifications Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false)
                  setNotifOpen((prev) => {
                    const next = !prev
                    if (next) loadNotifications()
                    return next
                  })
                }}
                aria-label="Notifikasi Admin"
                className="relative inline-flex items-center justify-center rounded-full w-10 h-10 bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8] hover:text-[#7d061d] transition cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {badgeCount > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ba1a1a] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-96 max-w-[92vw] rounded-2xl border border-[#f0dce0] bg-[#fffafb] shadow-[0_20px_50px_-15px_rgba(74,18,25,0.28)] overflow-hidden z-50">
                  <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#f0dce0]">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-[#2b171b]">Notifikasi</p>
                      {badgeCount > 0 && (
                        <span className="rounded-full bg-[#fff0ef] px-2 py-0.5 text-[10px] font-bold text-[#7d061d] tabular-nums">
                          {badgeCount} belum dibaca
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      {badgeCount > 0 && (
                        <button
                          type="button"
                          disabled={notifBusyId === 'all'}
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#004441] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCheck className="w-3 h-3" />
                          Tandai semua dibaca
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={loadNotifications}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9e2431] hover:underline cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${notifLoading ? 'animate-spin' : ''}`} />
                        Muat Ulang
                      </button>
                    </div>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-[#f5e6e9]">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-[#6f4e56]">
                        {notifLoading ? 'Memuat notifikasi...' : 'Belum ada notifikasi untuk Anda.'}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 transition ${
                            n.isRead ? 'bg-white/60 hover:bg-[#fdf4f5]' : 'bg-[#fff5f5] hover:bg-[#ffecec]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                n.isRead
                                  ? 'bg-[#dfbfbe]'
                                  : n.type === 'collaborator_invited'
                                    ? 'bg-[#7d061d]'
                                    : n.type === 'comment_resolved'
                                      ? 'bg-[#004441]'
                                      : 'bg-amber-600'
                              }`}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <Link
                                href={n.href}
                                onClick={() => {
                                  if (!n.isRead) void markNotificationRead(n.id)
                                  if (onSelectTab && n.href.startsWith('/admin?')) {
                                    try {
                                      const parsed = new URL(n.href, 'http://localhost')
                                      const targetTab = parsed.searchParams.get('tab') as AdminTab | null
                                      if (targetTab) onSelectTab(targetTab)
                                    } catch {
                                      // ignore invalid href
                                    }
                                  }
                                  setNotifOpen(false)
                                }}
                                className="block"
                              >
                                <p className="text-xs font-bold text-[#2b171b] leading-snug">
                                  {n.title}
                                </p>
                                <p className="text-[11px] text-[#6f4e56] line-clamp-2 mt-0.5">
                                  {n.message}
                                </p>
                              </Link>

                              {n.type === 'collaborator_invited' &&
                                n.collaboratorStatus === 'pending' && (
                                  <div className="flex items-center gap-1.5 pt-1">
                                    <button
                                      type="button"
                                      disabled={notifBusyId === n.id}
                                      onClick={() => void respondInvitationFromNotif(n, 'accepted')}
                                      className="rounded-full bg-[#004441] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#005e5a] disabled:opacity-50 cursor-pointer"
                                    >
                                      {n.isAccessRequest ? 'Setujui' : 'Terima Undangan'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={notifBusyId === n.id}
                                      onClick={() => void respondInvitationFromNotif(n, 'rejected')}
                                      className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                                    >
                                      Tolak
                                    </button>
                                  </div>
                                )}

                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <span className="text-[10px] text-[#8c7170]">
                                  {n.createdAt
                                    ? new Date(n.createdAt).toLocaleString('id-ID', {
                                        day: 'numeric',
                                        month: 'short',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })
                                    : ''}
                                </span>
                                {!n.isRead && (
                                  <button
                                    type="button"
                                    onClick={() => void markNotificationRead(n.id)}
                                    className="text-[10px] font-semibold text-[#7d061d] hover:underline cursor-pointer"
                                  >
                                    Tandai sudah dibaca
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false)
                  setProfileOpen((prev) => !prev)
                }}
                aria-label="Menu profil admin"
                className="inline-flex items-center gap-2 rounded-full border border-[#dfbfbe]/40 bg-[#fff0ef] pl-1.5 pr-3 py-1 hover:bg-[#ffe9e8] transition cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-[#7d061d] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {avatarInitial}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#251818] max-w-[120px] truncate">
                  {displayName}
                </span>
                {languages.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#e7cdd2] px-2 py-0.5 text-[10px] font-bold text-[#9e2431]">
                    <LanguageFlagIcon code={selectedLang} className="w-4 h-3 rounded-[2px] shrink-0" />
                    <span>{selectedLang.toUpperCase()}</span>
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#584141] transition-transform duration-200 ${
                    profileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#f0dce0] bg-[#fffafb] shadow-[0_20px_50px_-15px_rgba(74,18,25,0.28)] overflow-hidden z-50 p-1.5 space-y-1">
                  <div className="px-3 py-2 border-b border-[#f5e6e9]">
                    <p className="text-xs font-bold text-[#2b171b] truncate">{displayName}</p>
                    <p className="text-[11px] text-[#6f4e56] truncate">{displayEmail}</p>
                    <span className="mt-1 inline-block rounded-full bg-[#9e2431]/10 px-2 py-0.5 text-[10px] font-bold text-[#9e2431]">
                      {roleLabel}
                    </span>
                  </div>
                  {languages.length > 0 && onSelectLang && (
                    <div className="px-2 py-1.5 border-b border-[#f5e6e9] space-y-1">
                      <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#6f4e56] flex items-center gap-1">
                        <Globe className="w-3 h-3 text-[#9e2431]" />
                        Bahasa Konten Aktif
                      </p>
                      <div className="max-h-40 overflow-y-auto space-y-0.5">
                        {languages.map((lang) => {
                          const active = lang.code === selectedLang
                          return (
                            <button
                              key={lang.id}
                              type="button"
                              onClick={() => {
                                onSelectLang(lang.code)
                                setProfileOpen(false)
                              }}
                              className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                active
                                  ? 'bg-[#9e2431] text-white'
                                  : 'text-[#2b171b] hover:bg-[#f9eaed]'
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate">
                                <LanguageFlagIcon code={lang.code} className="w-4 h-3 rounded-[2px] shrink-0" />
                                <span className="truncate">{lang.name}</span>
                              </span>
                              {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                  <Link
                    href="/admin/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#7d061d] bg-[#fff0ef]/70 hover:bg-[#ffe9e8]"
                  >
                    <IdCard className="w-3.5 h-3.5" />
                    Pengaturan &amp; Kartu ID Saya
                  </Link>
                  <Link
                    href="/admin?tab=overview"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#2b171b] hover:bg-[#f9eaed]"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#6f4e56]" />
                    Ringkasan Admin
                  </Link>
                  <Link
                    href="/"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#2b171b] hover:bg-[#f9eaed]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#6f4e56]" />
                    Lihat Aplikasi
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Body: Full-Height Attached White Sidebar + Main */}
      <div className="flex-1 flex items-stretch">
        {/* Mobile Animated Slide-Over Drawer */}
        <div
          className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div
            className="fixed inset-0 bg-[#251818]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className={`fixed left-0 top-0 bottom-0 z-10 w-64 max-w-[82vw] overflow-y-auto bg-white p-4 space-y-5 shadow-2xl transform transition-transform duration-300 ease-out ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/logo_awannippon.jpeg"
                  alt="Logo AwanNippon"
                  className="w-9 h-9 rounded-xl object-cover border border-[#f0dce0] bg-white shrink-0"
                />
                <p className="text-sm font-bold text-[#7d061d] truncate">
                  {effectiveRole === 'teacher' ? 'Portal Guru AwanNippon' : 'AwanNippon Admin'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full bg-[#fff0ef] p-2 text-[#584141] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-5">{renderNavItems(true)}</nav>
          </aside>
        </div>

        {/* Desktop Smooth Animated Collapsible Sidebar */}
        <aside
          className={`hidden lg:block shrink-0 bg-white border-r border-[#dfbfbe]/50 transition-all duration-300 ease-in-out ${
            sidebarOpen ? 'w-64' : 'w-16'
          }`}
        >
          <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto overflow-x-hidden p-3 flex flex-col gap-4">
            <div
              className={`flex items-center ${
                sidebarOpen ? 'justify-between px-2' : 'justify-center'
              }`}
            >
              {sidebarOpen && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8c7170]">
                  Navigasi
                </span>
              )}
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label={sidebarOpen ? 'Ciutkan sidebar' : 'Perluas sidebar'}
                title={sidebarOpen ? 'Ciutkan menu' : 'Perluas menu'}
                className="inline-flex items-center justify-center rounded-full w-9 h-9 bg-[#fff0ef] text-[#584141] hover:bg-[#ffe9e8] hover:text-[#7d061d] transition cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
            <nav className={`flex flex-col ${sidebarOpen ? 'gap-5' : 'gap-2.5'}`}>
              {renderNavItems(false, !sidebarOpen)}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6 transition-all duration-300">
          {!hidePageHeader && (
            <div className="flex flex-wrap items-start justify-between gap-3 max-w-6xl">
              <div className="flex items-start gap-3 min-w-0">
                {backHref ? (
                  <Link
                    href={backHref}
                    title={backLabel}
                    aria-label={backLabel}
                    className="mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-full bg-white border border-[#dfbfbe]/60 text-[#251818] hover:bg-[#fff0ef] hover:text-[#7d061d] transition shrink-0 shadow-xs"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                ) : null}
                <div className="min-w-0">
                  <h1 className="text-[22px] font-bold tracking-tight text-[#251818] truncate">{title}</h1>
                  {subtitle ? <p className="mt-0.5 text-sm text-[#584141]">{subtitle}</p> : null}
                </div>
              </div>
              {headerActions ? <div className="flex flex-wrap items-center gap-2">{headerActions}</div> : null}
            </div>
          )}

          <div className="max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Highlight-to-Note Overlay & Deep-Link Note Card */}
      <AdminHighlightNoteLayer activeTab={activeTab} selectedLang={selectedLang} />
    </div>
  )
}
