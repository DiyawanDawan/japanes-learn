import {
  Activity,
  BookOpen,
  FolderKanban,
  Gamepad2,
  Heart,
  Layers,
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  Users,
} from 'lucide-react'
import type { AdminTab } from './types'

export interface TabItemDef {
  id: AdminTab
  label: string
  hint: string
  icon: typeof LayoutDashboard
  group: 'Utama' | 'Kurikulum & Game' | 'Pengguna & Sistem'
}

export const TAB_ITEMS: TabItemDef[] = [
  {
    id: 'overview',
    label: 'Ringkasan',
    hint: 'Statistik pengguna, aktivitas 7 hari terakhir, dan mode terpopuler.',
    icon: LayoutDashboard,
    group: 'Utama',
  },
  {
    id: 'units',
    label: 'Materi Belajar',
    hint: 'Kelola isi pelajaran (kategori, huruf, kosakata, kalimat, dan urutan materi).',
    icon: FolderKanban,
    group: 'Kurikulum & Game',
  },
  {
    id: 'games',
    label: 'Arena Game',
    hint: 'Kelola daftar stage permainan, aturan main, dan materi yang dipakai di tiap stage.',
    icon: Gamepad2,
    group: 'Kurikulum & Game',
  },
  {
    id: 'chars',
    label: 'Huruf',
    hint: 'Tambah, ubah, atau hapus 46 huruf Hiragana dasar dan Dakuten.',
    icon: Sparkles,
    group: 'Kurikulum & Game',
  },
  {
    id: 'words',
    label: 'Kosakata',
    hint: 'Kelola bank kata Hiragana, romaji, arti, dan kategorinya.',
    icon: BookOpen,
    group: 'Kurikulum & Game',
  },
  {
    id: 'sentences',
    label: 'Kalimat Baca',
    hint: 'Kelola latihan kalimat membaca berdasarkan level.',
    icon: MessageSquareText,
    group: 'Kurikulum & Game',
  },
  {
    id: 'levels',
    label: 'Level & Stage',
    hint: 'Atur aturan soal, waktu, skor minimal, dan stage Level 1.',
    icon: Layers,
    group: 'Kurikulum & Game',
  },
  {
    id: 'users',
    label: 'Pengguna & Progres',
    hint: 'Kelola akun, role Super Admin, verifikasi, serta level & XP pemain.',
    icon: Users,
    group: 'Pengguna & Sistem',
  },
  {
    id: 'donation',
    label: 'Donasi',
    hint: 'Atur nama penerima, tautan dukungan resmi, dan pesan donasi.',
    icon: Heart,
    group: 'Pengguna & Sistem',
  },
  {
    id: 'logs',
    label: 'Log & OTP',
    hint: 'Pantau riwayat sesi belajar dan bersihkan OTP email kedaluwarsa.',
    icon: Activity,
    group: 'Pengguna & Sistem',
  },
]

export const TAB_GROUPS: Array<TabItemDef['group']> = [
  'Utama',
  'Kurikulum & Game',
  'Pengguna & Sistem',
]

export function isValidAdminTab(value: string | null | undefined): value is AdminTab {
  if (!value) return false
  return TAB_ITEMS.some((t) => t.id === value)
}
