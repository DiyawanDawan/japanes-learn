'use client'

import { AdminConfirmProvider } from '@/components/admin/AdminConfirmDialog'

export default function AdminClientProvider({ children }: { children: React.ReactNode }) {
  return <AdminConfirmProvider>{children}</AdminConfirmProvider>
}
