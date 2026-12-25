import type { Metadata } from 'next'
import AdminClientProvider from '@/components/admin/AdminClientProvider'

export const metadata: Metadata = {
  title: 'Dashboard Admin — AwanNippon',
  description: 'Panel internal pengelolaan kurikulum, bahasa, dan game AwanNippon.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminClientProvider>{children}</AdminClientProvider>
}
