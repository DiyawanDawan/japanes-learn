import { Gamepad2, Heart, Info, LogIn, LogOut, PenTool, User } from 'lucide-react'
import SoundControl from './SoundControl'

function Navbar({
  activeLevel,
  xp,
  authUser,
  onOpenAuth,
  onOpenProfile,
  onOpenSupport,
  onLogout,
  onNavigate,
}) {
  const navItems = [
    {
      id: null,
      label: 'Game',
      icon: Gamepad2,
      isActive: activeLevel !== 'canvas' && activeLevel !== 'about',
    },
    { id: 'canvas', label: 'Menulis', icon: PenTool, isActive: activeLevel === 'canvas' },
    { id: 'about', label: 'Tentang', icon: Info, isActive: activeLevel === 'about' },
    { id: 'donation', label: 'Donasi', icon: Heart, isActive: false, onClick: onOpenSupport },
  ]

  return (
    <nav className="sticky top-0 z-30 bg-[#fffdf8]/95 backdrop-blur-md shadow-[0_8px_30px_-12px_rgba(29,53,87,0.14)] mb-4 sm:mb-8">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate(null)}
          className="flex items-center gap-2 text-left cursor-pointer group shrink-0"
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#c83e37] text-white font-jp-serif font-bold text-base sm:text-lg flex items-center justify-center shadow-sm group-hover:bg-[#b0342e] transition">
            あ
          </span>
          <div>
            <p className="font-jp-serif text-xs sm:text-sm font-bold text-[#1d3557] leading-tight">
              ひらがな道場
            </p>
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#5d6473] leading-tight">
              Hiragana Dojo
            </p>
          </div>
        </button>

        {/* Navigation Links */}
        <div className="grid grid-cols-4 md:flex items-center gap-1.5 sm:gap-2 order-3 md:order-2 w-full md:w-auto bg-[#f6f1e7] md:bg-transparent p-1 md:p-0 rounded-xl">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick || (() => onNavigate(item.id))}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg md:rounded-xl text-xs font-semibold transition cursor-pointer ${
                  item.isActive
                    ? 'bg-[#1d3557] text-white shadow-sm'
                    : 'bg-transparent md:bg-[#f6f1e7] hover:bg-[#e9e1d2] text-[#1f2430]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        {/* Right Controls: XP + Sound + Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2 order-2 md:order-3">
          <div className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#f6f1e7] text-[11px] sm:text-xs font-semibold text-[#1d3557] whitespace-nowrap">
            XP: <span className="font-bold text-[#c83e37]">{xp}</span>
          </div>
          <SoundControl />
          {authUser ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Lihat profil"
                onClick={onOpenProfile}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1d3557]/10 hover:bg-[#1d3557]/15 text-[#1d3557] text-xs font-semibold max-w-[140px] transition cursor-pointer"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{authUser.name}</span>
              </button>
              <button
                type="button"
                title="Keluar"
                onClick={onLogout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#c83e37]/15 hover:bg-[#c83e37]/25 text-[#c83e37] text-[11px] sm:text-xs font-semibold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#c83e37] hover:bg-[#b0342e] text-white text-[11px] sm:text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Masuk</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}

export default Navbar
