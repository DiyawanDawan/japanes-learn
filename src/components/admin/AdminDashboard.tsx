'use client'

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  LogOut,
  QrCode,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CharsTab,
  LevelsAndStagesTab,
  SentencesTab,
  UsersTab,
  WordsTab,
} from './AdminContentTabs'
import AdminChallengeTab from './AdminChallengeTab'
import AdminCollaboratorsTab from './AdminCollaboratorsTab'
import AdminCommentsPanel from './AdminCommentsPanel'
import { useAdminConfirm } from './AdminConfirmDialog'
import AdminCurriculumTab from './AdminCurriculumTab'
import AdminLanguagesTab from './AdminLanguagesTab'
import AdminMaterialsTab, { type MaterialFocusTarget } from './AdminMaterialsTab'
import AdminPagination from './AdminPagination'
import AdminQuestsTab from './AdminQuestsTab'
import AdminUnitsTab from './AdminUnitsTab'
import JapanLoading from './JapanLoading'
import LanguageFlagIcon from './LanguageFlagIcon'
import { isValidAdminTab, TAB_ITEMS } from './adminNav'
import AdminShell from './AdminShell'
import type {
  AdminTab,
  AdminUser,
  DonationConfigRow,
  EmailOtpAdminRow,
  LanguageRow,
  OverviewData,
  StudyLogAdminRow,
} from './types'

function WeeklyActivityChart({
  data,
}: {
  data: Array<{ date: string; sessions: number; minutes: number }>
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let active = true
    let chartInstance: { destroy: () => void } | null = null

    import('chart.js/auto').then(({ default: Chart }) => {
      if (!active || !canvasRef.current) return
      chartInstance = new Chart(canvasRef.current, {
        type: 'bar',
        data: {
          labels: data.map((d) =>
            new Date(`${d.date}T00:00:00Z`).toLocaleDateString('id-ID', {
              weekday: 'short',
              day: 'numeric',
            }),
          ),
          datasets: [
            {
              label: 'Sesi Belajar',
              data: data.map((d) => d.sessions),
              backgroundColor: '#9e2431',
              borderRadius: 8,
            },
            {
              label: 'Menit Belajar',
              data: data.map((d) => d.minutes),
              backgroundColor: '#005e5a',
              borderRadius: 8,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' },
          },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } },
          },
        },
      })
    })

    return () => {
      active = false
      chartInstance?.destroy()
    }
  }, [data])

  return (
    <div className="h-64 w-full">
      <canvas ref={canvasRef} />
    </div>
  )
}

const DEFAULT_APK_URL =
  'https://drive.google.com/drive/folders/1azofdcqBQP00qiNWNwPfdUK_4wGHSH-Z?usp=sharing'
const DEFAULT_APK_LABEL = 'Download Aplikasi Android'
const DEFAULT_APK_NOTE =
  'Tersedia pilihan file APK sesuai perangkat (arm64-v8a / armeabi-v7a)'

function DonationTab({ onNotify }: { onNotify: (msg: string, isError?: boolean) => void }) {
  const [form, setForm] = useState<DonationConfigRow>({
    id: 'default',
    recipient: '',
    channel: '',
    supportUrl: '',
    qrImageUrl: null,
    message: '',
    isActive: true,
    appDownloadUrl: DEFAULT_APK_URL,
    appDownloadLabel: DEFAULT_APK_LABEL,
    appDownloadNote: DEFAULT_APK_NOTE,
    appDownloadActive: true,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingQr, setUploadingQr] = useState(false)
  const [loadError, setLoadError] = useState('')
  const qrFileInputRef = useRef<HTMLInputElement | null>(null)

  const loadDonation = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const r = await fetch('/api/admin/donation-config')
      const json = await r.json()
      if (!r.ok || !json.ok) {
        setLoadError(json.message || 'Gagal memuat konfigurasi donasi & aplikasi.')
        return
      }
      if (json.data) {
        setForm({
          id: 'default',
          recipient: json.data.recipient ?? '',
          channel: json.data.channel ?? '',
          supportUrl: json.data.supportUrl ?? '',
          qrImageUrl: json.data.qrImageUrl ?? null,
          message: json.data.message ?? '',
          isActive: Boolean(json.data.isActive),
          appDownloadUrl: json.data.appDownloadUrl ?? DEFAULT_APK_URL,
          appDownloadLabel: json.data.appDownloadLabel ?? DEFAULT_APK_LABEL,
          appDownloadNote: json.data.appDownloadNote ?? DEFAULT_APK_NOTE,
          appDownloadActive:
            typeof json.data.appDownloadActive === 'boolean'
              ? json.data.appDownloadActive
              : true,
        })
      }
    } catch {
      setLoadError('Gagal terhubung ke server saat memuat pengaturan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDonation()
  }, [loadDonation])

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      onNotify('Format gambar QR harus PNG, JPG, atau WebP.', true)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      onNotify('Ukuran file maksimal 5 MB.', true)
      return
    }
    setUploadingQr(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
        reader.onload = () => {
          const raw = String(reader.result || '')
          const img = new window.Image()
          img.onerror = () => reject(new Error('Gambar tidak valid.'))
          img.onload = () => {
            const maxDim = 640
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
            const w = Math.max(1, Math.round(img.width * scale))
            const h = Math.max(1, Math.round(img.height * scale))
            const canvas = document.createElement('canvas')
            canvas.width = w
            canvas.height = h
            const ctx = canvas.getContext('2d')
            if (!ctx) {
              resolve(raw)
              return
            }
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, w, h)
            ctx.drawImage(img, 0, 0, w, h)
            let out = canvas.toDataURL('image/png')
            if (out.length > 750_000) {
              out = canvas.toDataURL('image/jpeg', 0.88)
            }
            resolve(out)
          }
          img.src = raw
        }
        reader.readAsDataURL(file)
      })
      setForm((prev) => ({ ...prev, qrImageUrl: dataUrl }))
      onNotify('Gambar QR siap disimpan. Klik "Simpan Pengaturan Donasi & Aplikasi" untuk menerapkan.')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses gambar QR.', true)
    } finally {
      setUploadingQr(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/admin/donation-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const json = await res.json()
      if (res.ok && json.ok) onNotify('Pengaturan donasi & link download aplikasi tersimpan.')
      else onNotify(json.message || 'Gagal menyimpan pengaturan.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#f0dce0] bg-white p-6">
        <JapanLoading message="Memuat pengaturan donasi & aplikasi..." />
      </div>
    )
  }
  if (loadError) {
    return (
      <div className="max-w-xl rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-3 text-xs text-red-800">
        <span>{loadError}</span>
        <button
          type="button"
          onClick={loadDonation}
          className="rounded-xl bg-white px-3 py-1.5 font-bold text-red-800 border border-red-200 hover:bg-red-100/50 cursor-pointer shrink-0"
        >
          Coba Lagi
        </button>
      </div>
    )
  }

  const previewApkUrl = form.appDownloadUrl?.trim() || ''
  const canPreviewApk = /^https?:\/\//i.test(previewApkUrl)

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Pengaturan Donasi */}
        <div className="rounded-2xl border border-[#f0dce0] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#f0dce0]">
            <span className="h-9 w-9 rounded-xl bg-[#ffe9e8] text-[#7d061d] flex items-center justify-center shrink-0">
              <Heart className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#2b171b]">Donasi &amp; Dukungan</h3>
              <p className="text-[11px] text-[#6f4e56]">
                Konfigurasi tombol dan tautan dukungan resmi di website &amp; aplikasi.
              </p>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-[#6f4e56]">Nama Penerima</label>
            <input
              required
              value={form.recipient}
              onChange={(e) => setForm({ ...form, recipient: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#6f4e56]">Kanal Pembayaran</label>
            <input
              required
              value={form.channel}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#6f4e56]">URL Dukungan Resmi</label>
            <input
              required
              type="url"
              value={form.supportUrl}
              onChange={(e) => setForm({ ...form, supportUrl: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
          </div>

          {/* Pengaturan Gambar QR Donasi (Web & Mobile) */}
          <div className="rounded-2xl border border-[#f0dce0] bg-[#fffafb] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#7d061d]" />
                <div>
                  <p className="text-xs font-bold text-[#2b171b]">
                    Gambar QR Donasi (Web &amp; Mobile)
                  </p>
                  <p className="text-[11px] text-[#6f4e56]">
                    Upload gambar QRIS / Saweria atau tempel URL gambar. Jika kosong, pakai QR otomatis.
                  </p>
                </div>
              </div>
              {form.qrImageUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, qrImageUrl: null }))}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="h-28 w-28 shrink-0 rounded-xl border border-[#e7cdd2] bg-white p-1.5 flex items-center justify-center overflow-hidden">
                {form.qrImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.qrImageUrl}
                    alt="Pratinjau QR Donasi"
                    className="h-full w-full object-contain rounded-lg"
                  />
                ) : (
                  <div className="text-center text-[#8c7170] space-y-1 px-1">
                    <ImageIcon className="h-6 w-6 mx-auto opacity-60" />
                    <p className="text-[10px] leading-tight">QR Default</p>
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2">
                <input
                  ref={qrFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleQrFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingQr}
                  onClick={() => qrFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7d061d] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingQr ? 'Memproses...' : 'Upload Gambar QR'}
                </button>
                <input
                  type="text"
                  placeholder="Atau tempel URL gambar QR (https://...)"
                  value={form.qrImageUrl?.startsWith('data:image/') ? '' : (form.qrImageUrl ?? '')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      qrImageUrl: e.target.value.trim() ? e.target.value.trim() : null,
                    })
                  }
                  className="w-full rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs"
                />
                {form.qrImageUrl?.startsWith('data:image/') && (
                  <p className="text-[10px] font-semibold text-[#005e5a]">
                    ✓ Gambar QR terunggah siap disimpan &amp; langsung sinkron ke Website &amp; Android.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#6f4e56]">Pesan Pendukung</label>
            <textarea
              rows={3}
              value={form.message ?? ''}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#2b171b] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Tampilkan dukungan aktif di aplikasi
          </label>
        </div>

        {/* Card 2: Pengaturan Link Download Aplikasi Android */}
        <div className="rounded-2xl border border-[#f0dce0] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-[#f0dce0]">
            <span className="h-9 w-9 rounded-xl bg-[#7d061d] text-white flex items-center justify-center shrink-0">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#2b171b]">
                Link Download Aplikasi (Android)
              </h3>
              <p className="text-[11px] text-[#6f4e56]">
                Atur tautan folder/file rilis APK yang tampil di footer website AwanNippon.
              </p>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-[#6f4e56]">
              URL Download APK / Folder Rilis
            </label>
            <input
              type="url"
              placeholder="https://drive.google.com/drive/folders/..."
              value={form.appDownloadUrl ?? ''}
              onChange={(e) => setForm({ ...form, appDownloadUrl: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
            {canPreviewApk && (
              <a
                href={previewApkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7d061d] hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Uji buka link download
              </a>
            )}
          </div>
          <div>
            <label className="text-xs font-bold text-[#6f4e56]">Teks Tombol Download</label>
            <input
              value={form.appDownloadLabel ?? ''}
              placeholder="Download Aplikasi Android"
              onChange={(e) => setForm({ ...form, appDownloadLabel: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#6f4e56]">
              Keterangan File / Arsitektur
            </label>
            <textarea
              rows={2}
              value={form.appDownloadNote ?? ''}
              placeholder="Tersedia pilihan file APK sesuai perangkat (arm64-v8a / armeabi-v7a)"
              onChange={(e) => setForm({ ...form, appDownloadNote: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#e7cdd2] px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#2b171b] cursor-pointer">
            <input
              type="checkbox"
              checked={form.appDownloadActive}
              onChange={(e) => setForm({ ...form, appDownloadActive: e.target.checked })}
            />
            Tampilkan tombol download APK di footer website
          </label>

          {/* Pratinjau tombol langsung */}
          <div className="rounded-xl bg-[#fffafb] border border-[#f0dce0] p-3.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8c7170]">
              Pratinjau Tombol Website
            </p>
            {form.appDownloadActive ? (
              <>
                <span className="inline-flex items-center gap-2 rounded-xl bg-[#7d061d] px-4 py-2 text-xs font-bold text-white shadow-sm">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>{form.appDownloadLabel?.trim() || DEFAULT_APK_LABEL}</span>
                  <Download className="h-3.5 w-3.5 shrink-0 opacity-90" />
                </span>
                {form.appDownloadNote?.trim() && (
                  <p className="text-[11px] text-[#8c7170]">{form.appDownloadNote.trim()}</p>
                )}
              </>
            ) : (
              <p className="text-xs text-[#8c7170] italic">
                Tombol download disembunyikan dari website.
              </p>
            )}
          </div>
        </div>
      </div>

      <div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#7d061d] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer shadow-sm"
        >
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan Donasi & Aplikasi'}
        </button>
      </div>
    </form>
  )
}

function LogsAndOtpTab({
  onNotify,
  languages = [],
}: {
  onNotify: (msg: string, isError?: boolean) => void
  languages?: LanguageRow[]
}) {
  const confirm = useAdminConfirm()
  const [logs, setLogs] = useState<StudyLogAdminRow[]>([])
  const [modes, setModes] = useState<string[]>([])
  const [modeFilter, setModeFilter] = useState('')
  const [langFilter, setLangFilter] = useState('')
  const [logQ, setLogQ] = useState('')
  const [logPage, setLogPage] = useState(1)
  const [logLimit, setLogLimit] = useState(20)
  const [logTotal, setLogTotal] = useState(0)
  const [logTotalPages, setLogTotalPages] = useState(1)
  const [otps, setOtps] = useState<EmailOtpAdminRow[]>([])
  const [otpQ, setOtpQ] = useState('')
  const [otpPage, setOtpPage] = useState(1)
  const [otpLimit, setOtpLimit] = useState(20)
  const [otpTotal, setOtpTotal] = useState(0)
  const [otpTotalPages, setOtpTotalPages] = useState(1)
  const [renderedAtMs, setRenderedAtMs] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [cleaningOtps, setCleaningOtps] = useState(false)
  const [busyLogId, setBusyLogId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    const logParams = new URLSearchParams({
      page: String(logPage),
      limit: String(logLimit),
    })
    if (modeFilter) logParams.set('mode', modeFilter)
    if (langFilter) logParams.set('lang', langFilter)
    if (logQ.trim()) logParams.set('q', logQ.trim())
    const otpParams = new URLSearchParams({
      page: String(otpPage),
      limit: String(otpLimit),
    })
    if (otpQ.trim()) otpParams.set('q', otpQ.trim())
    try {
      const [lHttp, oHttp] = await Promise.all([
        fetch(`/api/admin/study-logs?${logParams.toString()}`),
        fetch(`/api/admin/otps?${otpParams.toString()}`),
      ])
      const [lRes, oRes] = await Promise.all([lHttp.json(), oHttp.json()])
      const errors: string[] = []
      if (lHttp.ok && lRes.ok) {
        setLogs(lRes.data ?? [])
        setModes(lRes.modes ?? [])
        setLogTotal(lRes.total ?? (lRes.data?.length ?? 0))
        setLogTotalPages(lRes.totalPages ?? 1)
      } else {
        errors.push(lRes.message || 'Gagal memuat riwayat belajar.')
      }
      if (oHttp.ok && oRes.ok) {
        setOtps(oRes.data ?? [])
        setOtpTotal(oRes.total ?? (oRes.data?.length ?? 0))
        setOtpTotalPages(oRes.totalPages ?? 1)
      } else {
        errors.push(oRes.message || 'Gagal memuat audit OTP.')
      }
      if (errors.length > 0) setLoadError(errors.join(' • '))
      setRenderedAtMs(Date.now())
    } catch {
      const msg = 'Gagal terhubung ke server saat memuat riwayat belajar / OTP.'
      setLoadError(msg)
      onNotify(msg, true)
    } finally {
      setLoading(false)
    }
  }, [modeFilter, logQ, logPage, logLimit, otpQ, otpPage, otpLimit, onNotify])

  useEffect(() => {
    load()
  }, [load])

  const cleanupOtps = async () => {
    if (cleaningOtps) return
    const ok = await confirm({
      title: 'Bersihkan OTP Kedaluwarsa',
      message: 'Hapus semua OTP email yang sudah terpakai atau kedaluwarsa dari database?',
      confirmLabel: 'Ya, Bersihkan',
      tone: 'danger',
      jpTag: '確認 • 整理',
    })
    if (!ok) return
    setCleaningOtps(true)
    try {
      const res = await fetch('/api/admin/otps', { method: 'DELETE' })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify(`${json.deletedCount} OTP lama berhasil dibersihkan.`)
        load()
      } else onNotify(json.message || 'Gagal membersihkan OTP.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setCleaningOtps(false)
    }
  }

  const deleteLog = async (id: string, label: string) => {
    if (busyLogId) return
    const ok = await confirm({
      title: 'Hapus Riwayat Belajar',
      message: `Hapus riwayat belajar "${label}"?\nTindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Hapus',
      tone: 'danger',
    })
    if (!ok) return
    setBusyLogId(id)
    try {
      const res = await fetch(`/api/admin/study-logs?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      const json = await res.json()
      if (res.ok && json.ok) {
        onNotify('Riwayat belajar dihapus.')
        load()
      } else onNotify(json.message || 'Gagal menghapus log.', true)
    } catch {
      onNotify('Gagal terhubung ke server.', true)
    } finally {
      setBusyLogId(null)
    }
  }

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 flex items-center justify-between gap-3 text-xs text-red-800">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={load}
            className="rounded-xl bg-white px-3 py-1.5 font-bold text-red-800 border border-red-200 hover:bg-red-100/50 cursor-pointer shrink-0"
          >
            Coba Lagi
          </button>
        </div>
      )}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#2b171b]">Riwayat Belajar Terbaru</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={logQ}
              onChange={(e) => {
                setLogQ(e.target.value)
                setLogPage(1)
              }}
              placeholder="Cari pemain / email / mode..."
              className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#9e2431]"
            />
            <select
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value)
                setLogPage(1)
              }}
              className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Semua Mode</option>
              {modes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            {languages.length > 0 && (
              <select
                value={langFilter}
                onChange={(e) => {
                  setLangFilter(e.target.value)
                  setLogPage(1)
                }}
                className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs"
              >
                <option value="">Semua Bahasa</option>
                {languages.map((lang) => (
                  <option key={lang.id} value={lang.code}>
                    {lang.name} ({lang.code.toUpperCase()})
                  </option>
                ))}
              </select>
            )}
            {(logQ.trim() || modeFilter || langFilter) && (
              <button
                type="button"
                onClick={() => {
                  setLogQ('')
                  setModeFilter('')
                  setLangFilter('')
                  setLogPage(1)
                }}
                className="rounded-xl bg-[#f4e4e7] px-2.5 py-1.5 text-xs font-semibold text-[#9e2431] hover:bg-[#ecd3d8] cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 rounded-xl bg-[#f9eaed] px-3 py-1.5 text-xs font-semibold text-[#6f4e56] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Pemain</th>
                <th className="px-4 py-3">Bahasa</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Skor / XP</th>
                <th className="px-4 py-3 text-right">Akurasi</th>
                <th className="px-4 py-3 text-right">Durasi</th>
                <th className="px-4 py-3 text-right">Waktu</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f5e6e9]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-4">
                    <JapanLoading message="Memuat riwayat belajar..." />
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#6f4e56]">
                    Belum ada riwayat belajar yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#fdf8f9]">
                  <td className="px-4 py-2.5">
                    <p className="font-bold text-[#2b171b]">{l.user?.name ?? l.playerKey}</p>
                    {l.user?.email ? (
                      <p className="text-[11px] text-[#6f4e56]">{l.user.email}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5">
                    {l.language ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f9eaed] px-2 py-0.5 text-[10px] font-bold text-[#9e2431]">
                        <LanguageFlagIcon code={l.language.code} className="w-3.5 h-2.5 rounded-[2px] shrink-0" />
                        <span>{l.language.code.toUpperCase()}</span>
                      </span>
                    ) : (
                      <span className="text-[#6f4e56]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">{l.mode}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {l.score} pts • {l.xpEarned} XP
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#005e5a]">
                    {l.accuracy}%
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{l.durationSeconds}s</td>
                  <td className="px-4 py-2.5 text-right text-[#6f4e56]">
                    {new Date(l.createdAt).toLocaleString('id-ID', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={busyLogId === l.id}
                      onClick={() => deleteLog(l.id, `${l.mode} (${l.user?.name ?? l.playerKey})`)}
                      title="Hapus Riwayat"
                      className="rounded-xl bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={logPage}
          totalPages={logTotalPages}
          total={logTotal}
          limit={logLimit}
          loading={loading}
          onPageChange={setLogPage}
          onLimitChange={(n) => {
            setLogLimit(n)
            setLogPage(1)
          }}
        />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#2b171b]">Audit OTP Email (tanpa hash)</h3>
            <p className="text-xs text-[#6f4e56]">Menampilkan metadata verifikasi tanpa membocorkan kode atau hash OTP.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={otpQ}
              onChange={(e) => {
                setOtpQ(e.target.value)
                setOtpPage(1)
              }}
              placeholder="Cari email / tujuan..."
              className="rounded-xl border border-[#e7cdd2] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#9e2431]"
            />
            {otpQ.trim() && (
              <button
                type="button"
                onClick={() => {
                  setOtpQ('')
                  setOtpPage(1)
                }}
                className="rounded-xl bg-[#f4e4e7] px-2.5 py-1.5 text-xs font-semibold text-[#9e2431] hover:bg-[#ecd3d8] cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              disabled={cleaningOtps}
              onClick={cleanupOtps}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#9e2431] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#821c27] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {cleaningOtps ? 'Membersihkan...' : 'Bersihkan OTP Kedaluwarsa'}
            </button>
          </div>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-[#f0dce0] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f9eaed] text-[#6f4e56] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Tujuan</th>
                <th className="px-4 py-3 text-right">Percobaan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Kedaluwarsa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f5e6e9]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4">
                    <JapanLoading message="Memuat data OTP..." />
                  </td>
                </tr>
              ) : otps.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#6f4e56]">
                    Tidak ada catatan OTP.
                  </td>
                </tr>
              ) : (
                otps.map((o) => {
                const expired = renderedAtMs > 0 && new Date(o.expiresAt).getTime() < renderedAtMs
                return (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-semibold">{o.email}</td>
                    <td className="px-4 py-2.5">{o.purpose === 'RESET_PASSWORD' ? 'Reset Password' : 'Aktivasi Akun'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {o.attempts}/{o.maxAttempts}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          o.usedAt
                            ? 'bg-[#005e5a]/10 text-[#005e5a]'
                            : expired
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.usedAt ? 'Terpakai' : expired ? 'Kedaluwarsa' : 'Aktif'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#6f4e56]">
                      {new Date(o.expiresAt).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                  </tr>
                )
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={otpPage}
          totalPages={otpTotalPages}
          total={otpTotal}
          limit={otpLimit}
          loading={loading}
          onPageChange={setOtpPage}
          onLimitChange={(n) => {
            setOtpLimit(n)
            setOtpPage(1)
          }}
        />
      </section>
    </div>
  )
}

let clientCachedAdminUser: AdminUser | null = null
let clientCachedOverview: OverviewData | null = null
let clientCachedLanguages: LanguageRow[] = []

export default function AdminDashboard() {
  const searchParams = useSearchParams()
  const urlTab = searchParams.get('tab')
  const urlLang = searchParams.get('lang')?.trim().toLowerCase() || ''
  const urlLevelId = searchParams.get('levelId')?.trim() || undefined
  const urlUnitId = searchParams.get('unitId')?.trim() || undefined
  const urlSectionId = searchParams.get('sectionId')?.trim() || undefined
  const urlTopicId = searchParams.get('topicId')?.trim() || undefined

  const [authLoading, setAuthLoading] = useState(() => clientCachedAdminUser === null)
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => clientCachedAdminUser)
  const [deniedMessage, setDeniedMessage] = useState('')
  const [tab, setTab] = useState<AdminTab>(() =>
    isValidAdminTab(urlTab) ? urlTab : 'overview',
  )
  const [overview, setOverview] = useState<OverviewData | null>(() => clientCachedOverview)
  const [overviewLoading, setOverviewLoading] = useState(false)
  const [overviewError, setOverviewError] = useState('')
  const [languages, setLanguages] = useState<LanguageRow[]>(() => clientCachedLanguages)
  const [selectedLang, setSelectedLang] = useState<string>(() => {
    if (urlLang) return urlLang
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem('admin_selected_lang')?.trim() || 'ja'
    }
    return 'ja'
  })
  const [materialFocus, setMaterialFocus] = useState<MaterialFocusTarget | null>(() =>
    urlLevelId || urlUnitId || urlSectionId || urlTopicId
      ? {
          levelId: urlLevelId,
          unitId: urlUnitId,
          sectionId: urlSectionId,
          topicId: urlTopicId,
        }
      : null,
  )

  const prevSearchRef = useRef(searchParams.toString())
  useEffect(() => {
    const currentKey = searchParams.toString()
    if (prevSearchRef.current === currentKey) return
    prevSearchRef.current = currentKey
    if (isValidAdminTab(urlTab)) {
      setTab(urlTab)
    }
    if (urlLang) {
      setSelectedLang(urlLang)
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('admin_selected_lang', urlLang)
      }
    }
    if (urlLevelId || urlUnitId || urlSectionId || urlTopicId) {
      setMaterialFocus({
        levelId: urlLevelId,
        unitId: urlUnitId,
        sectionId: urlSectionId,
        topicId: urlTopicId,
      })
    }
  }, [searchParams, urlTab, urlLang, urlLevelId, urlUnitId, urlSectionId, urlTopicId])
  const handleSelectLang = useCallback((code: string) => {
    setSelectedLang(code)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('admin_selected_lang', code)
      const url = new URL(window.location.href)
      url.searchParams.set('lang', code)
      window.history.replaceState({}, '', url.toString())
    }
  }, [])
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [registerName, setRegisterName] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState('')

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError })
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev))
    }, isError ? 5000 : 3200)
  }, [])

  const handleSelectTab = useCallback((nextTab: AdminTab) => {
    setTab(nextTab)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('tab', nextTab)
      url.searchParams.delete('commentId')
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  const loadLanguages = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/languages')
      const json = await res.json()
      if (json.ok && Array.isArray(json.data)) {
        clientCachedLanguages = json.data
        setLanguages(json.data)
      }
    } catch {
      // keep existing list
    }
  }, [])

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true)
    setOverviewError('')
    try {
      const [res] = await Promise.all([fetch('/api/admin/overview'), loadLanguages()])
      const json = await res.json()
      if (json.ok) {
        clientCachedOverview = json
        setOverview(json)
        setDeniedMessage('')
      } else if (res.status === 403 || res.status === 401) {
        setDeniedMessage(json.message || 'Akses ditolak.')
      } else {
        setOverviewError(json.message || 'Gagal memuat ringkasan dashboard.')
      }
    } catch {
      setOverviewError('Gagal terhubung ke server. Periksa koneksi Anda.')
    } finally {
      setOverviewLoading(false)
    }
  }, [loadLanguages])

  const checkSession = useCallback(async () => {
    if (!clientCachedAdminUser) {
      setAuthLoading(true)
    }
    try {
      const res = await fetch('/api/auth/me')
      const json = await res.json()
      if (json.ok && json.user) {
        setAdminUser(json.user)
        if (json.user.role === 'super_admin' || json.user.role === 'teacher') {
          clientCachedAdminUser = json.user
          setDeniedMessage('')
          setAuthLoading(false)
          void loadOverview()
        } else {
          clientCachedAdminUser = null
          setDeniedMessage('Portal ini khusus untuk Guru dan Pengelola Kurikulum.')
        }
      } else {
        clientCachedAdminUser = null
        setAdminUser(null)
      }
    } finally {
      setAuthLoading(false)
    }
  }, [loadOverview])

  useEffect(() => {
    checkSession()
  }, [checkSession])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        setLoginError(json.message || 'Gagal masuk.')
      } else {
        await checkSession()
      }
    } catch {
      setLoginError('Gagal terhubung ke server.')
    } finally {
      setLoginLoading(false)
    }
  }

  const handleRegisterTeacher = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)
    try {
      const res = await fetch('/api/auth/register-teacher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: registerName,
          email: loginEmail,
          password: loginPassword,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        setLoginError(json.message || 'Gagal mendaftar sebagai Guru.')
      } else {
        setRegisterName('')
        setLoginPassword('')
        await checkSession()
      }
    } catch {
      setLoginError('Gagal terhubung ke server.')
    } finally {
      setLoginLoading(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    clientCachedAdminUser = null
    clientCachedOverview = null
    clientCachedLanguages = []
    setAdminUser(null)
    setOverview(null)
    setDeniedMessage('')
  }

  if (authLoading) {
    return (
      <JapanLoading
        variant="fullscreen"
        message="Memverifikasi sesi Super Admin..."
        submessage="読み込み中 • ひらがな道場"
      />
    )
  }

  const hasPortalRole =
    adminUser?.role === 'super_admin' || adminUser?.role === 'teacher'

  if (!adminUser || !hasPortalRole || deniedMessage) {
    return (
      <div className="min-h-screen bg-washi flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#fffafb] p-7 shadow-[0_24px_60px_-20px_rgba(74,18,25,0.28)] border border-[#f0dce0] space-y-5">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo_awannippon.jpeg"
              alt="Logo AwanNippon"
              className="w-11 h-11 rounded-2xl object-cover border border-[#f0dce0] bg-white shadow-sm shrink-0"
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#9e2431]">
                ひらがな道場 • Panel Kontrol
              </p>
              <h1 className="text-xl font-bold text-[#2b171b]">Portal Guru &amp; Admin</h1>
            </div>
          </div>

          {adminUser && !hasPortalRole ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs text-red-800 space-y-1">
                <p className="font-bold">Akses Terbatas</p>
                <p>
                  Anda masuk sebagai <strong>{adminUser.email}</strong> (Siswa). Portal ini khusus
                  untuk <strong>Guru</strong> dan <strong>Super Admin</strong>. Silakan kembali ke
                  halaman belajar atau masuk dengan akun Guru/Admin.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9e2431] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar &amp; Ganti Akun
                </button>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#f9eaed] px-4 py-2.5 text-xs font-bold text-[#6f4e56]"
                >
                  Beranda
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 rounded-2xl bg-[#f9eaed] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login')
                    setLoginError('')
                  }}
                  className={`rounded-xl py-2 transition cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-[#7d061d] text-white shadow-xs'
                      : 'text-[#584141] hover:text-[#251818]'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register')
                    setLoginError('')
                  }}
                  className={`rounded-xl py-2 transition cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-[#7d061d] text-white shadow-xs'
                      : 'text-[#584141] hover:text-[#251818]'
                  }`}
                >
                  Daftar sebagai Guru
                </button>
              </div>

              <form
                onSubmit={authMode === 'login' ? handleLogin : handleRegisterTeacher}
                className="space-y-3.5"
              >
                {loginError ? (
                  <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {loginError}
                  </p>
                ) : null}
                {authMode === 'register' && (
                  <div>
                    <label className="text-xs font-bold text-[#6f4e56]">Nama Lengkap Guru</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="misal: Guru Hamdai"
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#e7cdd2] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9e2431]"
                    />
                  </div>
                )}
                <div>
                  <label className="text-xs font-bold text-[#6f4e56]">
                    {authMode === 'login' ? 'Email Guru / Super Admin' : 'Email Guru'}
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="guru@awannippon.test"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e7cdd2] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9e2431]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#6f4e56]">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimal 6 karakter"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e7cdd2] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9e2431]"
                  />
                </div>
                {authMode === 'register' && (
                  <p className="text-[11px] text-[#6f4e56]">
                    Akun Guru akan langsung aktif dan dapat membuat bahasa, menyusun kurikulum, serta berkolaborasi di Portal Guru.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full rounded-xl bg-[#7d061d] py-2.5 text-sm font-bold text-white hover:bg-[#9e2431] disabled:opacity-50 cursor-pointer"
                >
                  {loginLoading
                    ? 'Memproses...'
                    : authMode === 'login'
                      ? 'Masuk ke Portal Guru & Admin'
                      : 'Daftar & Masuk sebagai Guru'}
                </button>
                <Link
                  href="/"
                  className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#6f4e56] hover:text-[#9e2431]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali ke AwanNippon
                </Link>
              </form>
            </div>
          )}
        </div>
      </div>
    )
  }

  const m = overview?.metrics
  const activeTabInfo = TAB_ITEMS.find((t) => t.id === tab)

  return (
    <>
      {toast ? (
        <div
          role={toast.isError ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 max-w-sm rounded-2xl px-4 py-3 text-xs font-bold shadow-lg ${
            toast.isError ? 'bg-red-700 text-white' : 'bg-[#005e5a] text-white'
          }`}
        >
          {toast.isError ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{toast.msg}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      <AdminShell
        activeTab={tab}
        title={activeTabInfo?.label ?? 'Ringkasan'}
        subtitle={activeTabInfo?.hint}
        hidePageHeader={
          tab === 'units' ||
          tab === 'games' ||
          tab === 'curriculum' ||
          tab === 'quests' ||
          tab === 'collaborators' ||
          tab === 'comments'
        }
        adminEmail={adminUser.email}
        userRole={adminUser.role}
        languages={languages}
        selectedLang={selectedLang}
        onSelectLang={handleSelectLang}
        onSelectTab={handleSelectTab}
        onLogout={handleLogout}
        headerActions={
          tab === 'overview' ? (
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#e7cdd2] px-3.5 py-2 text-xs font-bold text-[#6f4e56] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          ) : undefined
        }
      >

          {tab === 'overview' && overviewError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-3 text-xs text-red-800">
              <span>{overviewError}</span>
              <button
                type="button"
                onClick={loadOverview}
                className="rounded-xl bg-white px-3 py-1.5 font-bold text-red-800 border border-red-200 cursor-pointer"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {tab === 'overview' && overview && m ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    label: 'Total Pengguna',
                    value: m.totalUsers,
                    sub: `${m.verifiedUsers} aktif • ${m.superAdmins} admin`,
                  },
                  {
                    label: 'Sesi Belajar',
                    value: m.totalStudySessions,
                    sub: `${m.totalStudyMinutes} menit • ${m.avgAccuracy}% akurasi`,
                  },
                  {
                    label: 'Total XP Global',
                    value: m.totalXp.toLocaleString('id-ID'),
                    sub: `${m.totalProgress} profil (${m.guestProgress} guest)`,
                  },
                  {
                    label: 'Isi Materi',
                    value: `${m.totalChars} Huruf`,
                    sub: `${m.totalWords} kata • ${m.totalSentences} kalimat • ${m.totalLanguages ?? 1} bahasa`,
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-4 shadow-sm"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6f4e56]">
                      {card.label}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#2b171b] tabular-nums">
                      {card.value}
                    </p>
                    <p className="mt-1 text-[11px] text-[#6f4e56]">{card.sub}</p>
                  </div>
                ))}
              </div>

              {overview.languageSummaries && overview.languageSummaries.length > 0 && (
                <div className="rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#2b171b]">Ringkasan per Bahasa</h2>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('languages')}
                      className="text-xs font-bold text-[#9e2431] hover:underline cursor-pointer"
                    >
                      Kelola Bahasa →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {overview.languageSummaries.map((ls) => (
                      <div
                        key={ls.id}
                        className="rounded-2xl border border-[#f0dce0] bg-[#fdf4f5] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#2b171b]">
                            <LanguageFlagIcon code={ls.code} className="w-5 h-3.5 rounded-[2px] shrink-0" />
                            <span>
                              {ls.name} ({ls.code.toUpperCase()})
                            </span>
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ls.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {ls.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6f4e56] tabular-nums">
                          {ls.units} unit • {ls.words} kata • {ls.sentences} kalimat • {ls.learners} pelajar
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <div className="xl:col-span-2 rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-5 shadow-sm space-y-3">
                  <h2 className="text-sm font-bold text-[#2b171b]">Aktivitas 7 Hari Terakhir</h2>
                  <WeeklyActivityChart data={overview.dailyTrend} />
                </div>
                <div className="rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-5 shadow-sm space-y-3">
                  <h2 className="text-sm font-bold text-[#2b171b]">Mode Terpopuler</h2>
                  <div className="space-y-2.5">
                    {overview.topModes.length === 0 ? (
                      <p className="text-xs text-[#6f4e56]">Belum ada sesi tercatat.</p>
                    ) : (
                      overview.topModes.map((mode) => (
                        <div
                          key={mode.mode}
                          className="rounded-2xl bg-[#f9eaed] px-3.5 py-2.5 flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#2b171b] truncate">{mode.mode}</p>
                            <p className="text-[11px] text-[#6f4e56]">{mode.minutes} menit</p>
                          </div>
                          <div className="text-right tabular-nums shrink-0">
                            <p className="font-bold text-[#9e2431]">{mode.sessions} sesi</p>
                            <p className="text-[11px] text-[#005e5a]">{mode.avgAccuracy}%</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-5 shadow-sm space-y-3">
                  <h2 className="text-sm font-bold text-[#2b171b]">Pengguna Terbaru</h2>
                  <div className="space-y-2">
                    {overview.recentUsers.length === 0 ? (
                      <p className="text-xs text-[#6f4e56]">Belum ada pengguna terdaftar.</p>
                    ) : (
                      overview.recentUsers.map((u) => (
                        <div
                          key={u.id}
                          className="rounded-2xl bg-[#fdf4f5] px-3.5 py-2.5 flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#2b171b] truncate">{u.name}</p>
                            <p className="text-[11px] text-[#6f4e56] truncate">{u.email}</p>
                          </div>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#9e2431] tabular-nums">
                            {u.progress?.xp ?? 0} XP
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-3xl bg-[#fffafb] border border-[#f0dce0] p-5 shadow-sm space-y-3">
                  <h2 className="text-sm font-bold text-[#2b171b]">Aktivitas Sesi Terbaru</h2>
                  <div className="space-y-2">
                    {overview.recentLogs.length === 0 ? (
                      <p className="text-xs text-[#6f4e56]">Belum ada sesi belajar tercatat.</p>
                    ) : (
                      overview.recentLogs.map((l) => (
                        <div
                          key={l.id}
                          className="rounded-2xl bg-[#fdf4f5] px-3.5 py-2.5 flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#2b171b] truncate">{l.mode}</p>
                            <p className="text-[11px] text-[#6f4e56] truncate flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {l.playerLabel} • {l.durationSeconds}s
                            </p>
                          </div>
                          <span className="font-bold text-[#005e5a] tabular-nums shrink-0">
                            {l.accuracy}% • {l.score} pts
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'languages' && (
            <AdminLanguagesTab
              onNotify={notify}
              onLanguagesChanged={loadLanguages}
              onSelectLanguage={(code) => {
                handleSelectLang(code)
                handleSelectTab('curriculum')
              }}
            />
          )}
          {tab === 'curriculum' && (
            <AdminMaterialsTab
              key={`curriculum-units-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              initialFocus={materialFocus}
              mode="curriculum"
              onOpenCurriculum={() => handleSelectTab('units')}
              onOpenUnitNodes={(target) => {
                setMaterialFocus(target)
                handleSelectTab('units')
              }}
              onNotify={notify}
            />
          )}
          {tab === 'units' && (
            <AdminCurriculumTab
              key={`materials-tree-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              initialFocus={materialFocus}
              heading="Materi Belajar"
              onOpenMaterials={(target) => {
                setMaterialFocus(target)
                handleSelectTab('units')
              }}
              onOpenCurriculum={() => handleSelectTab('curriculum')}
              onNotify={notify}
            />
          )}
          {tab === 'collaborators' && (
            <AdminCollaboratorsTab
              key={`collab-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onNotify={notify}
            />
          )}
          {tab === 'comments' && (
            <AdminCommentsPanel
              key={`comments-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onNotify={notify}
            />
          )}
          {tab === 'games' && (
            <AdminUnitsTab
              key={`game-${selectedLang}`}
              mode="game"
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onNotify={notify}
            />
          )}
          {tab === 'quests' && <AdminQuestsTab languages={languages} onNotify={notify} />}
          {tab === 'users' &&
            (adminUser.role === 'super_admin' ? (
              <UsersTab currentAdminId={adminUser.id} onNotify={notify} />
            ) : (
              <div className="rounded-3xl bg-white p-8 text-center text-xs text-[#584141] shadow-sm">
                Menu Pengguna &amp; Progres hanya tersedia untuk Super Admin.
              </div>
            ))}
          {tab === 'chars' && (
            <CharsTab
              key={`chars-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onOpenCurriculum={() => handleSelectTab('curriculum')}
              onNotify={notify}
            />
          )}
          {tab === 'words' && (
            <WordsTab
              key={`words-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onOpenCurriculum={() => handleSelectTab('curriculum')}
              onNotify={notify}
            />
          )}
          {tab === 'levels' && (
            <LevelsAndStagesTab
              key={`levels-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onOpenCurriculum={() => handleSelectTab('curriculum')}
              onNotify={notify}
            />
          )}
          {tab === 'challenge' && (
            <AdminChallengeTab
              key={`challenge-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onNotify={notify}
            />
          )}
          {tab === 'sentences' && (
            <SentencesTab
              key={`sentences-${selectedLang}`}
              languages={languages}
              selectedLang={selectedLang}
              onSelectLang={handleSelectLang}
              onOpenCurriculum={() => handleSelectTab('curriculum')}
              onNotify={notify}
            />
          )}
          {tab === 'donation' &&
            (adminUser.role === 'super_admin' ? (
              <DonationTab onNotify={notify} />
            ) : (
              <div className="rounded-3xl bg-white p-8 text-center text-xs text-[#584141] shadow-sm">
                Menu Donasi hanya tersedia untuk Super Admin.
              </div>
            ))}
          {tab === 'logs' &&
            (adminUser.role === 'super_admin' ? (
              <LogsAndOtpTab onNotify={notify} languages={languages} />
            ) : (
              <div className="rounded-3xl bg-white p-8 text-center text-xs text-[#584141] shadow-sm">
                Menu Log &amp; OTP hanya tersedia untuk Super Admin.
              </div>
            ))}
      </AdminShell>
    </>
  )
}
