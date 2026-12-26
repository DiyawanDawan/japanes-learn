import { Suspense } from 'react'
import AdminDashboard from '@/components/admin/AdminDashboard'
import JapanLoading from '@/components/admin/JapanLoading'

export const metadata = {
  title: 'Super Admin Dashboard — AwanNippon (ひらがな道場)',
  robots: 'noindex, nofollow',
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <JapanLoading
          variant="fullscreen"
          message="Memuat Dashboard Super Admin..."
          submessage="読み込み中 • ひらがな道場"
        />
      }
    >
      <AdminDashboard />
    </Suspense>
  )
}
