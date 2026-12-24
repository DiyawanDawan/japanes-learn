'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'

interface AdminPaginationProps {
  page: number
  totalPages: number
  total: number
  limit: number
  loading?: boolean
  onPageChange: (nextPage: number) => void
  onLimitChange?: (nextLimit: number) => void
}

export default function AdminPagination({
  page,
  totalPages,
  total,
  limit,
  loading = false,
  onPageChange,
  onLimitChange,
}: AdminPaginationProps) {
  const safeTotalPages = Math.max(1, totalPages)
  const start = total === 0 ? 0 : (page - 1) * limit + 1
  const end = Math.min(total, page * limit)

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#f0dce0] bg-white px-4 py-2.5 text-xs text-[#6f4e56]">
      <div className="flex items-center gap-3">
        <span>
          Menampilkan <strong className="text-[#2b171b] tabular-nums">{start}–{end}</strong> dari{' '}
          <strong className="text-[#2b171b] tabular-nums">{total}</strong> data
        </span>
        {onLimitChange && (
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            disabled={loading}
            className="rounded-lg border border-[#e7cdd2] bg-[#fffafb] px-2 py-1 text-[11px] font-semibold text-[#2b171b]"
            aria-label="Jumlah data per halaman"
          >
            <option value={10}>10 / hal</option>
            <option value={20}>20 / hal</option>
            <option value={50}>50 / hal</option>
          </select>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] px-3 py-1.5 font-semibold text-[#6f4e56] hover:bg-[#f1d5db] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Sebelumnya
        </button>
        <span className="px-2 font-bold text-[#2b171b] tabular-nums">
          {page} / {safeTotalPages}
        </span>
        <button
          type="button"
          disabled={loading || page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] px-3 py-1.5 font-semibold text-[#6f4e56] hover:bg-[#f1d5db] disabled:opacity-40 cursor-pointer"
        >
          Berikutnya
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
