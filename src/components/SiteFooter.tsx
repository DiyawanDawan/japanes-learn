'use client'

import Link from 'next/link'
import {
  AlertTriangle,
  BarChart3,
  Download,
  Gamepad2,
  Grid,
  Heart,
  Info,
  PenTool,
  ShieldCheck,
  Smartphone,
  Trophy,
} from 'lucide-react'

const DEFAULT_ANDROID_APK_URL =
  'https://drive.google.com/drive/folders/1azofdcqBQP00qiNWNwPfdUK_4wGHSH-Z?usp=sharing'
const DEFAULT_ANDROID_APK_LABEL = 'Download Aplikasi Android'
const DEFAULT_ANDROID_APK_NOTE =
  'Tersedia pilihan file APK sesuai perangkat (arm64-v8a / armeabi-v7a)'

export interface PublicAppDownloadInfo {
  url: string
  label?: string | null
  note?: string | null
  isActive?: boolean
}

function getSafeDownloadUrl(raw?: string | null): string {
  const candidate = raw?.trim()
  if (!candidate) return DEFAULT_ANDROID_APK_URL
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString()
    }
  } catch {
    // fallback to default URL
  }
  return DEFAULT_ANDROID_APK_URL
}

interface SiteFooterProps {
  onNavigate: (level: string | number | null) => void
  onOpenLeaderboard: () => void
  onOpenSupport: () => void
  appDownload?: PublicAppDownloadInfo | null
}

export default function SiteFooter({
  onNavigate,
  onOpenLeaderboard,
  onOpenSupport,
  appDownload,
}: SiteFooterProps) {
  const year = new Date().getFullYear()
  const showAppDownload = appDownload ? appDownload.isActive !== false : true
  const apkUrl = getSafeDownloadUrl(appDownload?.url)
  const apkLabel = appDownload?.label?.trim() || DEFAULT_ANDROID_APK_LABEL
  const apkNote = appDownload?.note?.trim() || DEFAULT_ANDROID_APK_NOTE

  return (
    <footer className="mt-10 border-t border-[#f0dce0] bg-[#fffafb]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate(null)}
              className="inline-flex items-center gap-2.5 text-left cursor-pointer group"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo_awannippon.jpeg"
                alt="Logo AwanNippon"
                className="h-9 w-9 rounded-xl object-cover border border-[#f0dce0] bg-white shadow-sm"
              />
              <div className="leading-tight">
                <p className="text-sm font-extrabold text-[#7d061d] group-hover:text-[#9e2431] transition">
                  AwanNippon
                </p>
                <p className="font-jp-serif text-[11px] font-medium text-[#6f4e56]">
                  ひらがな道場 • Platform Belajar Multi-Bahasa
                </p>
              </div>
            </button>
            <p className="max-w-sm text-xs leading-relaxed text-[#6f4e56]">
              Belajar membaca, menulis, dan menghafal huruf serta kosakata secara terarah melalui Flashcard, Kanvas Menulis, dan Arena Game interaktif gratis.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {showAppDownload && (
                <a
                  href={apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7d061d] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#9e2431]"
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>{apkLabel}</span>
                  <Download className="h-3.5 w-3.5 shrink-0 opacity-90" />
                </a>
              )}
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe9e8] px-3 py-1.5 text-[11px] font-semibold text-[#7d061d]">
                <span>Gratis untuk semua pelajar</span>
              </div>
            </div>
            {showAppDownload && apkNote && (
              <p className="text-[11px] text-[#8c7170]">{apkNote}</p>
            )}
          </div>

          {/* Belajar & Game */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#2b171b]">
              Belajar &amp; Game
            </p>
            <ul className="space-y-2 text-xs text-[#6f4e56]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(null)}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  <span>Beranda Game</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('gojuon')}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <Grid className="h-3.5 w-3.5" />
                  <span>Tabel Gojūon</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('canvas')}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span>Kanvas Menulis</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('remedial')}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Remedial Huruf Lemah</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('stats')}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>Statistik Belajar</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Komunitas & Info */}
          <div className="lg:col-span-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#2b171b]">
              Komunitas &amp; Info
            </p>
            <ul className="space-y-2 text-xs text-[#6f4e56]">
              <li>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Papan Peringkat</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <Info className="h-3.5 w-3.5" />
                  <span>Tentang AwanNippon</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition cursor-pointer"
                >
                  <Heart className="h-3.5 w-3.5" />
                  <span>Dukung Pengembangan (Donasi)</span>
                </button>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 hover:text-[#7d061d] transition"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Portal Guru &amp; Admin</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-[#f0dce0] pt-5 text-[11px] text-[#6f4e56] sm:flex-row">
          <p>&copy; {year} AwanNippon. Semua hak dilindungi.</p>
          <p className="font-jp-serif tracking-wide text-[#8c7170]">
            雲日本 • 学びをもっと楽しく
          </p>
        </div>
      </div>
    </footer>
  )
}
