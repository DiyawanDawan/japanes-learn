'use client'

import { X } from 'lucide-react'
import { useEffect } from 'react'

interface AdminModalProps {
  open: boolean
  title: string
  subtitle?: string
  maxWidthClass?: string
  onClose: () => void
  children: React.ReactNode
}

export default function AdminModal({
  open,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  onClose,
  children,
}: AdminModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b171b]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-3xl border border-[#f0dce0] bg-[#fffafb] shadow-[0_24px_60px_-20px_rgba(74,18,25,0.4)]`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#f0dce0] bg-[#fffafb]/95 px-6 py-4 backdrop-blur">
          <div>
            <h3 className="text-base font-bold text-[#2b171b]">{title}</h3>
            {subtitle && <p className="text-xs text-[#6f4e56] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-xl bg-[#f9eaed] p-2 text-[#6f4e56] hover:bg-[#f0d3d9] hover:text-[#2b171b] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
