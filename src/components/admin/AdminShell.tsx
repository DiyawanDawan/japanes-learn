'use client'

import {
  Bell,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TAB_GROUPS, TAB_ITEMS } from './adminNav'
import type { AdminTab } from './types'

interface AdminNotificationItem {
  id: string
  type: 'warning' | 'user' | 'activity'
  title: string
  desc: string
  href: string
  time?: string
}

interface AdminShellProps {
  activeTab: AdminTab
  title: string
  subtitle?: string
  adminEmail?: string
  headerActions?: React.ReactNode
  onSelectTab?: (tab: AdminTab) => void
  onLogout?: () => void
  children: React.ReactNode
}

export default function AdminShell({
  activeTab,
  title,
  subtitle,
  adminEmail: propAdminEmail,
  headerActions,
  onSelectTab,
  onLogout,
  children,
}: AdminShellProps) {
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [fetchedUser, setFetchedUser] = useState<{ name: string; email: string } | null>(null)
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([])
  const [badgeCount, setBadgeCount] = useState(0)
  const [notifLoading, setNotifLoading] = useState(false)

  const notifRef = useRef<HTMLDivElement | null>(null)
  const profileRef = useRef<HTMLDivElement | null>(null)

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true)
    try {
      const res = await fetch('/api/admin/notifications')
      const json = await res.json()
      if (res.ok && json.ok) {
        setNotifications(json.items ?? [])
        setBadgeCount(Number(json.badgeCount) || 0)
      }
    } catch {
      // ignore background notification errors
    } finally {
      setNotifLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!propAdminEmail) {
      fetch('/api/auth/me')
        .then((r) => r.json())
        .then((json) => {
          if (active && json?.ok && json?.user) {
            setFetchedUser({
              name: String(json.user.name || 'Super Admin'),
              email: String(json.user.email || ''),
            })
          }
        })
        .catch(() => {})
    }
    loadNotifications()
    return () => {
      active = false
    }
  }, [propAdminEmail, loadNotifications])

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

  const displayEmail = propAdminEmail || fetchedUser?.email || 'Super Admin'
  const displayName = fetchedUser?.name || displayEmail.split('@')[0] || 'Admin'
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

  const renderNavItems = (closeMobileOnClick: boolean) =>
    TAB_GROUPS.map((group) => (
      <div key={group} className="flex flex-col gap-1">
        <p className="px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#a07680]">
          {group}
        </p>
        {TAB_ITEMS.filter((i) => i.group === group).map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          const cls = `inline-flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
            active
              ? 'bg-[#9e2431] text-white shadow-sm'
              : 'text-[#6f4e56] hover:bg-[#f9eaed] hover:text-[#2b171b]'
          }`

          if (onSelectTab) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id)
                  if (closeMobileOnClick) setMobileMenuOpen(false)
                }}
                className={cls}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            )
          }

          return (
            <Link
              key={item.id}
              href={`/admin?tab=${item.id}`}
              onClick={() => {
                if (closeMobileOnClick) setMobileMenuOpen(false)
              }}
              className={cls}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    ))

  return (
    <div className="min-h-screen bg-washi flex flex-col">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#f0dce0] bg-[#fffafb]/95 backdrop-blur-md">
        <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Top-Left: Hamburger + Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Sembunyikan sidebar' : 'Tampilkan sidebar'}
              title={sidebarOpen ? 'Tutup menu' : 'Buka menu'}
              className="hidden lg:inline-flex items-center justify-center rounded-xl border border-[#e7cdd2] bg-white p-2 text-[#6f4e56] hover:bg-[#f9eaed] hover:text-[#9e2431] transition cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Buka atau tutup menu navigasi"
              className="inline-flex lg:hidden items-center justify-center rounded-xl border border-[#e7cdd2] bg-white p-2 text-[#6f4e56] hover:bg-[#f9eaed] hover:text-[#9e2431] transition cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#9e2431] text-white flex items-center justify-center shrink-0 shadow-sm">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-sm font-bold text-[#9e2431] font-jp-serif truncate">
                  AwanJapan Admin
                </p>
                <p className="hidden sm:block text-[10px] font-semibold text-[#6f4e56]">
                  Panel Kelola Kurikulum &amp; Game
                </p>
              </div>
            </Link>
          </div>

          {/* Top-Right: Notifications + Profile Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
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
                className="relative inline-flex items-center justify-center rounded-xl border border-[#e7cdd2] bg-white p-2.5 text-[#6f4e56] hover:bg-[#f9eaed] hover:text-[#9e2431] transition cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {badgeCount > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c83e37] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#f0dce0] bg-[#fffafb] shadow-[0_20px_50px_-15px_rgba(74,18,25,0.28)] overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#f0dce0]">
                    <p className="text-xs font-bold text-[#2b171b]">Notifikasi</p>
                    <button
                      type="button"
                      onClick={loadNotifications}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9e2431] hover:underline cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${notifLoading ? 'animate-spin' : ''}`} />
                      Segarkan
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#f5e6e9]">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-[#6f4e56]">
                        {notifLoading ? 'Memuat notifikasi...' : 'Tidak ada notifikasi baru.'}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => setNotifOpen(false)}
                          className="block px-4 py-3 hover:bg-[#fdf4f5] transition"
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                                n.type === 'warning'
                                  ? 'bg-amber-500'
                                  : n.type === 'user'
                                    ? 'bg-[#9e2431]'
                                    : 'bg-[#005e5a]'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#2b171b] truncate">{n.title}</p>
                              <p className="text-[11px] text-[#6f4e56] truncate">{n.desc}</p>
                            </div>
                          </div>
                        </Link>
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
                className="inline-flex items-center gap-2 rounded-xl border border-[#e7cdd2] bg-white pl-1.5 pr-2.5 py-1.5 hover:bg-[#f9eaed] transition cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-[#9e2431] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                  {avatarInitial}
                </span>
                <div className="hidden md:block text-left leading-tight max-w-[140px]">
                  <p className="text-xs font-bold text-[#2b171b] truncate">{displayName}</p>
                  <p className="text-[10px] text-[#6f4e56] truncate">{displayEmail}</p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#6f4e56] transition-transform duration-200 ${
                    profileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#f0dce0] bg-[#fffafb] shadow-[0_20px_50px_-15px_rgba(74,18,25,0.28)] overflow-hidden z-50 p-1.5 space-y-1">
                  <div className="px-3 py-2 border-b border-[#f5e6e9]">
                    <p className="text-xs font-bold text-[#2b171b] truncate">{displayName}</p>
                    <p className="text-[11px] text-[#6f4e56] truncate">{displayEmail}</p>
                    <span className="mt-1 inline-block rounded-full bg-[#9e2431]/10 px-2 py-0.5 text-[10px] font-bold text-[#9e2431]">
                      Super Admin
                    </span>
                  </div>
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

      {/* Body: Animated Sidebar + Main */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex items-start gap-0 lg:gap-0">
        {/* Mobile Animated Slide-Over Drawer */}
        <div
          className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div
            className="fixed inset-0 bg-[#2b171b]/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className={`fixed left-0 top-0 bottom-0 z-10 w-72 max-w-[82vw] overflow-y-auto bg-[#fdf4f5] p-4 space-y-4 shadow-2xl transform transition-transform duration-300 ease-out ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#9e2431] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <p className="text-sm font-bold text-[#9e2431] font-jp-serif truncate">
                  AwanJapan Admin
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="rounded-xl bg-white p-2 text-[#6f4e56] border border-[#f0dce0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-3 rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-3 shadow-sm">
              {renderNavItems(true)}
            </nav>
          </aside>
        </div>

        {/* Desktop Smooth Animated Collapsible Sidebar */}
        <aside
          className={`hidden lg:block sticky top-22 shrink-0 overflow-hidden transition-all duration-300 ease-in-out ${
            sidebarOpen
              ? 'w-60 opacity-100 mr-6 translate-x-0'
              : 'w-0 opacity-0 mr-0 -translate-x-4 pointer-events-none'
          }`}
        >
          <nav className="w-60 flex flex-col gap-3 rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-3 shadow-sm">
            {renderNavItems(false)}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 space-y-5 transition-all duration-300">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-[#2b171b] truncate">{title}</h1>
              {subtitle ? <p className="mt-0.5 text-xs text-[#6f4e56]">{subtitle}</p> : null}
            </div>
            {headerActions ? <div className="flex flex-wrap items-center gap-2">{headerActions}</div> : null}
          </div>

          {children}
        </main>
      </div>
    </div>
  )
}
