'use client'

import { AlertTriangle, RotateCcw, ShieldAlert, Trash2, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

export type ConfirmTone = 'danger' | 'warning' | 'primary'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
  jpTag?: string
  icon?: 'trash' | 'reset' | 'warning' | 'shield'
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>

const AdminConfirmContext = createContext<ConfirmFn | null>(null)

export function useAdminConfirm(): ConfirmFn {
  const ctx = useContext(AdminConfirmContext)
  if (!ctx) {
    throw new Error('useAdminConfirm must be used inside <AdminConfirmProvider>')
  }
  return ctx
}

const TONE_STYLES: Record<
  ConfirmTone,
  {
    badgeBg: string
    badgeText: string
    iconBg: string
    iconText: string
    confirmBg: string
    accentBorder: string
    defaultJpTag: string
    defaultConfirmLabel: string
  }
> = {
  danger: {
    badgeBg: 'bg-[#ffe9e8]',
    badgeText: 'text-[#7d061d]',
    iconBg: 'bg-[#ffe9e8]',
    iconText: 'text-[#9e2431]',
    confirmBg: 'bg-[#7d061d] hover:bg-[#9e2431] text-white',
    accentBorder: 'border-[#dfbfbe]',
    defaultJpTag: '確認 • 削除',
    defaultConfirmLabel: 'Ya, Hapus',
  },
  warning: {
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-700',
    confirmBg: 'bg-amber-600 hover:bg-amber-700 text-white',
    accentBorder: 'border-amber-200',
    defaultJpTag: '確認 • 注意',
    defaultConfirmLabel: 'Ya, Lanjutkan',
  },
  primary: {
    badgeBg: 'bg-[#e6f3f2]',
    badgeText: 'text-[#005e5a]',
    iconBg: 'bg-[#e6f3f2]',
    iconText: 'text-[#005e5a]',
    confirmBg: 'bg-[#005e5a] hover:bg-[#004441] text-white',
    accentBorder: 'border-[#b9ddd9]',
    defaultJpTag: '確認 • 設定',
    defaultConfirmLabel: 'Ya, Konfirmasi',
  },
}

export function AdminConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolverRef = useRef<((value: boolean) => void) | null>(null)
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null)

  const settle = useCallback((value: boolean) => {
    const resolve = resolverRef.current
    resolverRef.current = null
    setOptions(null)
    if (resolve) resolve(value)
  }, [])

  const confirm = useCallback<ConfirmFn>((input) => {
    const normalized: ConfirmOptions =
      typeof input === 'string'
        ? {
            title: 'Konfirmasi Aksi',
            message: input,
            tone: 'danger',
          }
        : input
    return new Promise<boolean>((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false)
      }
      resolverRef.current = resolve
      setOptions(normalized)
    })
  }, [])

  useEffect(() => {
    if (!options) return
    const timer = window.setTimeout(() => confirmBtnRef.current?.focus(), 20)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        settle(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [options, settle])

  useEffect(() => {
    return () => {
      if (resolverRef.current) {
        resolverRef.current(false)
        resolverRef.current = null
      }
    }
  }, [])

  const tone: ConfirmTone = options?.tone ?? 'danger'
  const styles = TONE_STYLES[tone]
  const iconKind =
    options?.icon ??
    (tone === 'warning' ? 'warning' : tone === 'primary' ? 'shield' : 'trash')

  return (
    <AdminConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2b171b]/50 backdrop-blur-[3px] p-4 animate-[fadeIn_140ms_ease-out]"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-title"
          aria-describedby="admin-confirm-desc"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) settle(false)
          }}
        >
          <div
            className={`w-full max-w-md rounded-3xl border ${styles.accentBorder} bg-[#fffafb] shadow-[0_24px_60px_-20px_rgba(74,18,25,0.45)] overflow-hidden`}
          >
            {/* Header Sakura Dojo */}
            <div className="flex items-start justify-between gap-3 border-b border-[#f0dce0] bg-[#fff5f6] px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${styles.iconBg} ${styles.iconText}`}
                >
                  {iconKind === 'reset' ? (
                    <RotateCcw className="h-5 w-5" />
                  ) : iconKind === 'warning' ? (
                    <AlertTriangle className="h-5 w-5" />
                  ) : iconKind === 'shield' ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : (
                    <Trash2 className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${styles.badgeBg} ${styles.badgeText}`}
                  >
                    {options.jpTag ?? styles.defaultJpTag}
                  </span>
                  <h3
                    id="admin-confirm-title"
                    className="mt-1 text-base font-bold text-[#2b171b] leading-snug"
                  >
                    {options.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => settle(false)}
                aria-label="Tutup dialog konfirmasi"
                className="rounded-xl bg-[#f9eaed] p-2 text-[#6f4e56] hover:bg-[#f0d3d9] hover:text-[#2b171b] transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5">
              <p
                id="admin-confirm-desc"
                className="text-sm leading-relaxed text-[#584141] whitespace-pre-line"
              >
                {options.message}
              </p>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#f0dce0] bg-[#fff8f7] px-6 py-4">
              <button
                type="button"
                onClick={() => settle(false)}
                className="inline-flex items-center justify-center rounded-full border border-[#dfbfbe] bg-white px-5 py-2.5 text-xs font-semibold text-[#251818] transition hover:bg-[#fff0ef] cursor-pointer"
              >
                {options.cancelLabel ?? 'Batal'}
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                onClick={() => settle(true)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold shadow-sm transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#9e2431]/40 ${styles.confirmBg}`}
              >
                {options.confirmLabel ?? styles.defaultConfirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminConfirmContext.Provider>
  )
}
