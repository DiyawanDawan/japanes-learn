import {
  BookMarked,
  BookOpen,
  ChartNoAxesCombined,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  Languages,
  Layers,
  LayoutGrid,
  MessageSquareHeart,
  MessageSquareText,
  SlidersHorizontal,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import type { AdminTab, AppUserRole } from './types'

export interface TabItemDef {
  id: AdminTab
  label: string
  hint: string
  icon: typeof LayoutGrid
  group: 'Utama' | 'Kurikulum & Game' | 'Pengguna & Sistem'
  sidebarHidden?: boolean
  allowedRoles?: AppUserRole[]
}

export const TAB_ITEMS: TabItemDef[] = [
  {
    id: 'overview',
    label: 'Ringkasan',
    hint: 'Statistik pengguna, aktivitas 7 hari terakhir, dan mode terpopuler.',
    icon: LayoutGrid,
    group: 'Utama',
  },
  {
    id: 'languages',
    label: 'Kelola Bahasa',
    hint: 'Tambah, ubah, aktifkan/nonaktifkan bahasa pembelajaran, dan atur urutannya.',
    icon: Globe,
    group: 'Kurikulum & Game',
  },
  {
    id: 'curriculum',
    label: 'Kurikulum',
    hint: 'Susun Bahasa → Level (A1/N5) → Unit → Bagian (Node Peta) & Ujian Kelulusan.',
    icon: GraduationCap,
    group: 'Kurikulum & Game',
  },
  {
    id: 'units',
    label: 'Materi Belajar',
    hint: 'Isi Pembahasan (Segmen Ring), jenis latihan, dan banyak Materi pada tiap Bagian.',
    icon: BookOpen,
    group: 'Kurikulum & Game',
  },
  {
    id: 'collaborators',
    label: 'Kolaborator',
    hint: 'Undang guru lain untuk membantu mengelola kurikulum atau tanggapi undangan masuk.',
    icon: UserPlus,
    group: 'Kurikulum & Game',
  },
  {
    id: 'comments',
    label: 'Komentar & Masukan',
    hint: 'Lihat saran, koreksi, dan laporan kesalahan dari sesama guru pada kurikulum.',
    icon: MessageSquareHeart,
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
    id: 'quests',
    label: 'Misi & Hadiah',
    hint: 'Atur misi harian, misi bulanan, hadiah XP, peti hadiah, dan pembeku runtunan untuk semua bahasa.',
    icon: Trophy,
    group: 'Kurikulum & Game',
  },
  {
    id: 'chars',
    label: 'Huruf',
    hint: 'Tambah, ubah, atau hapus huruf/karakter pembelajaran untuk bahasa beraksara khusus.',
    icon: Languages,
    group: 'Kurikulum & Game',
  },
  {
    id: 'words',
    label: 'Kosakata',
    hint: 'Kelola bank kosakata, pelafalan/romaji, arti, dan kategorinya per bahasa.',
    icon: BookMarked,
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
    label: 'Aturan Kuis (Lv.1–3)',
    hint: 'Atur aturan soal, waktu, skor minimal, dan stage kuis cepat Level 1–3.',
    icon: Layers,
    group: 'Kurikulum & Game',
  },
  {
    id: 'challenge',
    label: 'Pengaturan Challenge',
    hint: 'Aktifkan/nonaktifkan jenis tantangan dan atur jumlah soal sesuai bahasa yang dipilih.',
    icon: SlidersHorizontal,
    group: 'Kurikulum & Game',
  },
  {
    id: 'users',
    label: 'Pengguna & Progres',
    hint: 'Kelola akun, peran Siswa/Guru/Super Admin, verifikasi, serta level & XP pemain.',
    icon: Users,
    group: 'Pengguna & Sistem',
    allowedRoles: ['super_admin'],
  },
  {
    id: 'donation',
    label: 'Donasi & Aplikasi',
    hint: 'Atur nama penerima, tautan dukungan resmi, serta link download aplikasi Android (APK).',
    icon: Heart,
    group: 'Pengguna & Sistem',
    allowedRoles: ['super_admin'],
  },
  {
    id: 'logs',
    label: 'Log & OTP',
    hint: 'Pantau riwayat sesi belajar dan bersihkan OTP email kedaluwarsa.',
    icon: ChartNoAxesCombined,
    group: 'Pengguna & Sistem',
    allowedRoles: ['super_admin'],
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
