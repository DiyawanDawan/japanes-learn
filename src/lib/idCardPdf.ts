'use client'

import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { buildCode39Bars } from './idCardBarcode'

export interface WebIdCardPayload {
  name: string
  role: 'student' | 'teacher' | 'super_admin'
  memberCode: string
  avatarUrl?: string | null
  email?: string | null
  locationLabel?: string | null
  languageName: string
  levelLabel: string
  joinedYear: number
  issuedDateLabel: string
  verifyUrl: string
  websiteLabel: string
}

function getRolePalette(role: WebIdCardPayload['role']) {
  if (role === 'super_admin') {
    return {
      label: 'Admin AwanNippon',
      accent: [125, 6, 29] as [number, number, number], // #7d061d
      badgeBg: [125, 6, 29] as [number, number, number],
      badgeFg: [255, 255, 255] as [number, number, number],
    }
  }
  if (role === 'teacher') {
    return {
      label: 'Guru / Pengajar',
      accent: [125, 6, 29] as [number, number, number], // #7d061d
      badgeBg: [255, 233, 232] as [number, number, number],
      badgeFg: [125, 6, 29] as [number, number, number],
    }
  }
  return {
    label: 'Pelajar',
    accent: [125, 6, 29] as [number, number, number], // #7d061d
    badgeBg: [255, 233, 232] as [number, number, number],
    badgeFg: [125, 6, 29] as [number, number, number],
  }
}

function getInitials(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'A'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

async function fetchImageAsDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

async function loadHtmlImage(sourceDataUrl?: string | null): Promise<HTMLImageElement | null> {
  if (!sourceDataUrl || typeof document === 'undefined') return null
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Failed to load image'))
      el.src = sourceDataUrl
    })
  } catch {
    return null
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth || img.width || w
  const ih = img.naturalHeight || img.height || h
  const scale = Math.max(w / iw, h / ih)
  const drawW = iw * scale
  const drawH = ih * scale
  ctx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH)
}

async function createRoundedPngDataUrl(
  sourceDataUrl: string | null,
  radiusRatio: number,
  sizePx = 512,
  bgColor = '#ffffff',
  outerMatteColor?: string,
): Promise<string | null> {
  if (!sourceDataUrl || typeof document === 'undefined') return null
  const img = await loadHtmlImage(sourceDataUrl)
  if (!img) return null

  const canvas = document.createElement('canvas')
  canvas.width = sizePx
  canvas.height = sizePx
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Opaque matte avoids PDFium /SMask dark corner fringe when interpolating transparent PNGs
  if (outerMatteColor) {
    ctx.fillStyle = outerMatteColor
    ctx.fillRect(0, 0, sizePx, sizePx)
  } else {
    ctx.clearRect(0, 0, sizePx, sizePx)
  }

  ctx.save()
  if (radiusRatio >= 0.5) {
    ctx.beginPath()
    ctx.arc(sizePx / 2, sizePx / 2, sizePx / 2, 0, Math.PI * 2)
    ctx.closePath()
  } else {
    traceRoundedRect(ctx, 0, 0, sizePx, sizePx, sizePx * radiusRatio)
  }
  ctx.clip()

  if (bgColor) {
    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, sizePx, sizePx)
  }

  drawCoverImage(ctx, img, 0, 0, sizePx, sizePx)
  ctx.restore()

  return canvas.toDataURL('image/png')
}

export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 280,
    margin: 1,
    color: {
      dark: '#1f1616',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  })
}

export async function downloadMemberIdCardPdf(
  payload: WebIdCardPayload,
  isLandscape: boolean,
): Promise<void> {
  const widthMm = isLandscape ? 85.6 : 53.98
  const heightMm = isLandscape ? 53.98 : 85.6

  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [widthMm, heightMm],
  })

  const palette = getRolePalette(payload.role)
  const initials = getInitials(payload.name)
  const [qrDataUrl, rawAvatarDataUrl, rawLogoDataUrl] = await Promise.all([
    generateQrDataUrl(payload.verifyUrl),
    fetchImageAsDataUrl(payload.avatarUrl),
    fetchImageAsDataUrl('/images/logo_awannippon.jpeg'),
  ])

  const [logoHeaderPng, logoBackPng, avatarRoundedPng, logoImg, avatarImg] = await Promise.all([
    createRoundedPngDataUrl(rawLogoDataUrl, 0.19, 384, '#ffffff', '#7d061d'),
    createRoundedPngDataUrl(rawLogoDataUrl, 0.19, 384, '#ffffff', '#ffffff'),
    createRoundedPngDataUrl(rawAvatarDataUrl, 0.135, 512, '#ffffff', '#ffffff'),
    loadHtmlImage(rawLogoDataUrl),
    loadHtmlImage(rawAvatarDataUrl),
  ])

  const drawCardBorder = () => {
    doc.setFillColor(255, 255, 255)
    doc.rect(0, 0, widthMm, heightMm, 'F')
    doc.setDrawColor(223, 191, 190)
    doc.setLineWidth(0.35)
    doc.rect(0.2, 0.2, widthMm - 0.4, heightMm - 0.4)
  }

  // High-resolution opaque Portrait wave canvas (~600 DPI)
  // Compositing logo & circular avatar directly eliminates ALL PDF /SMask corner artifacts.
  const renderPortraitWaveCanvas = (opts: { includeAvatar: boolean; logoYmm: number }) => {
    const cw = 1280
    const ch = Math.round((cw * heightMm) / widthMm)
    const canvas = document.createElement('canvas')
    canvas.width = cw
    canvas.height = ch
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, cw, ch)

    const sx = cw / 260
    const sy = ch / 412
    const mmX = cw / widthMm
    const mmY = ch / heightMm

    ctx.save()
    ctx.scale(sx, sy)

    // Subtle diagonal geometric ribbons
    ctx.fillStyle = '#f7ecec'
    ctx.beginPath()
    ctx.moveTo(88, 0)
    ctx.lineTo(142, 0)
    ctx.lineTo(260, 118)
    ctx.lineTo(260, 172)
    ctx.closePath()
    ctx.fill()

    ctx.globalAlpha = 0.72
    ctx.beginPath()
    ctx.moveTo(0, 126)
    ctx.lineTo(0, 188)
    ctx.lineTo(188, 376)
    ctx.lineTo(246, 376)
    ctx.closePath()
    ctx.fill()

    ctx.globalAlpha = 1
    ctx.fillStyle = '#fff2f2'
    ctx.beginPath()
    ctx.moveTo(154, 0)
    ctx.lineTo(184, 0)
    ctx.lineTo(260, 76)
    ctx.lineTo(260, 106)
    ctx.closePath()
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(0, 248)
    ctx.lineTo(0, 296)
    ctx.lineTo(116, 412)
    ctx.lineTo(164, 412)
    ctx.closePath()
    ctx.fill()

    // Top secondary sakura wave (#fda8a8)
    ctx.fillStyle = '#fda8a8'
    ctx.beginPath()
    ctx.moveTo(0, 16)
    ctx.lineTo(146, 16)
    ctx.bezierCurveTo(92, 20, 42, 32, 0, 58)
    ctx.closePath()
    ctx.fill()

    // Top primary crimson wave (#7d061d)
    ctx.fillStyle = '#7d061d'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(260, 0)
    ctx.lineTo(260, 54)
    ctx.bezierCurveTo(216, 14, 176, 8, 130, 8)
    ctx.bezierCurveTo(84, 8, 44, 14, 0, 54)
    ctx.closePath()
    ctx.fill()

    // Lanyard slot guide
    ctx.fillStyle = 'rgba(255,255,255,0.28)'
    traceRoundedRect(ctx, 108, 4, 44, 5.5, 2.75)
    ctx.fill()

    // Bottom secondary sakura wave (#fda8a8)
    ctx.fillStyle = '#fda8a8'
    ctx.beginPath()
    ctx.moveTo(260, 392)
    ctx.lineTo(112, 392)
    ctx.bezierCurveTo(166, 388, 218, 376, 260, 350)
    ctx.closePath()
    ctx.fill()

    // Bottom primary crimson wave (#7d061d)
    ctx.fillStyle = '#7d061d'
    ctx.beginPath()
    ctx.moveTo(0, 412)
    ctx.lineTo(260, 412)
    ctx.lineTo(260, 358)
    ctx.bezierCurveTo(216, 396, 176, 400, 130, 400)
    ctx.bezierCurveTo(84, 400, 44, 396, 0, 358)
    ctx.closePath()
    ctx.fill()

    // Left & right 2x7 dot-grid accents
    ctx.fillStyle = 'rgba(88,65,65,0.62)'
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.beginPath()
        ctx.arc(12 + c * 7.5, 116 + r * 7.5, 1.45, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(240.5 + c * 7.5, 116 + r * 7.5, 1.45, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()

    // Composite small official logo cleanly with true circular-arc corners & zero seam
    const logoSizePx = 6.2 * mmX
    const logoXPx = (cw - logoSizePx) / 2
    const logoYPx = opts.logoYmm * mmY
    const logoRadiusPx = logoSizePx * 0.2
    ctx.save()
    traceRoundedRect(ctx, logoXPx, logoYPx, logoSizePx, logoSizePx, logoRadiusPx)
    ctx.clip()
    ctx.fillStyle = '#fff5f5'
    ctx.fillRect(logoXPx, logoYPx, logoSizePx, logoSizePx)
    if (logoImg) {
      drawCoverImage(ctx, logoImg, logoXPx, logoYPx, logoSizePx, logoSizePx)
    }
    ctx.restore()
    ctx.save()
    traceRoundedRect(ctx, logoXPx, logoYPx, logoSizePx, logoSizePx, logoRadiusPx)
    ctx.strokeStyle = 'rgba(223, 191, 190, 0.7)'
    ctx.lineWidth = Math.max(1.5, logoSizePx * 0.015)
    ctx.stroke()
    ctx.restore()

    // Composite perfectly round crimson-ringed avatar directly onto opaque canvas
    if (opts.includeAvatar) {
      const avDPx = 25.3 * mmX
      const avCxPx = cw / 2
      const avCyPx = 31.2 * mmY
      const ringW = avDPx * 0.032
      const outerR = avDPx / 2
      const innerR = outerR - ringW * 0.5

      ctx.save()
      ctx.beginPath()
      ctx.arc(avCxPx, avCyPx, innerR + 1, 0, Math.PI * 2)
      ctx.closePath()
      ctx.clip()

      if (avatarImg) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(avCxPx - outerR, avCyPx - outerR, avDPx, avDPx)
        drawCoverImage(ctx, avatarImg, avCxPx - outerR, avCyPx - outerR, avDPx, avDPx)
      } else {
        ctx.fillStyle = `rgb(${palette.badgeBg[0]}, ${palette.badgeBg[1]}, ${palette.badgeBg[2]})`
        ctx.fillRect(avCxPx - outerR, avCyPx - outerR, avDPx, avDPx)
        ctx.fillStyle = `rgb(${palette.badgeFg[0]}, ${palette.badgeFg[1]}, ${palette.badgeFg[2]})`
        ctx.font = `800 ${Math.round(avDPx * 0.34)}px "Helvetica", "Arial", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(initials, avCxPx, avCyPx + avDPx * 0.015)
      }
      ctx.restore()

      ctx.beginPath()
      ctx.arc(avCxPx, avCyPx, outerR - ringW / 2, 0, Math.PI * 2)
      ctx.strokeStyle = `rgb(${palette.accent[0]}, ${palette.accent[1]}, ${palette.accent[2]})`
      ctx.lineWidth = ringW
      ctx.stroke()
    }

    return canvas.toDataURL('image/png')
  }

  // ===== PAGE 1: FRONT =====
  drawCardBorder()
  doc.setFillColor(...palette.accent)
  if (isLandscape) {
    const headerH = 11
    doc.rect(0, 0, widthMm, headerH, 'F')

    // Official AwanNippon logo mark (opaque matted PNG -> zero /SMask dark corner fringe)
    if (logoHeaderPng) {
      try {
        doc.addImage(logoHeaderPng, 'PNG', 3.95, 2.25, 6.6, 6.6)
      } catch {
        doc.setFillColor(255, 255, 255)
        doc.roundedRect(4, 2.3, 6.5, 6.5, 1.3, 1.3, 'F')
        doc.setTextColor(...palette.accent)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.text('A', 7.25, 6.65, { align: 'center' })
      }
    } else {
      doc.setFillColor(255, 255, 255)
      doc.roundedRect(4, 2.3, 6.5, 6.5, 1.3, 1.3, 'F')
      doc.setTextColor(...palette.accent)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.text('A', 7.25, 6.65, { align: 'center' })
    }

    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.text('AwanNippon', 12.2, 5.8)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(4.6)
    doc.text('KARTU ANGGOTA RESMI', 12.2, 8.6)

    doc.setDrawColor(255, 255, 255)
    doc.setLineWidth(0.25)
    doc.roundedRect(widthMm - 15.5, 3.2, 11.5, 4.4, 2.2, 2.2)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(4.5)
    doc.text('RESMI', widthMm - 9.75, 6.1, { align: 'center' })

    // Avatar left (clipped to rounded PNG; border drawn on top for crisp corners)
    const avSize = 18.5
    const avX = 5
    const avY = headerH + 6.5
    doc.setFillColor(...palette.badgeBg)
    doc.roundedRect(avX, avY, avSize, avSize, 2.5, 2.5, 'F')
    if (avatarRoundedPng) {
      try {
        doc.addImage(avatarRoundedPng, 'PNG', avX + 0.18, avY + 0.18, avSize - 0.36, avSize - 0.36)
      } catch {
        doc.setTextColor(...palette.badgeFg)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        doc.text(initials, avX + avSize / 2, avY + avSize / 2 + 2.2, { align: 'center' })
      }
    } else {
      doc.setTextColor(...palette.badgeFg)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.text(initials, avX + avSize / 2, avY + avSize / 2 + 2.2, { align: 'center' })
    }
    doc.setDrawColor(...palette.accent)
    doc.setLineWidth(0.35)
    doc.roundedRect(avX, avY, avSize, avSize, 2.5, 2.5)

    // Text details right
    const tx = avX + avSize + 4.5
    doc.setTextColor(37, 24, 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    const nameLines = doc.splitTextToSize(payload.name, widthMm - tx - 4).slice(0, 2)
    doc.text(nameLines, tx, avY + 4.5)

    const badgeY = avY + (nameLines.length > 1 ? 10.5 : 7)
    doc.setFillColor(...palette.badgeBg)
    doc.roundedRect(tx, badgeY, 27, 4.6, 2.2, 2.2, 'F')
    doc.setTextColor(...palette.badgeFg)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(5.4)
    doc.text(palette.label, tx + 13.5, badgeY + 3.1, { align: 'center' })

    doc.setTextColor(88, 65, 65)
    doc.setFont('courier', 'bold')
    doc.setFontSize(6.8)
    doc.text(payload.memberCode, tx, badgeY + 8.5)

    // Landscape Front Footer
    const footerH = 9
    doc.setFillColor(255, 248, 247)
    doc.rect(0.2, heightMm - footerH, widthMm - 0.4, footerH - 0.2, 'F')
    doc.setDrawColor(240, 220, 224)
    doc.line(0.2, heightMm - footerH, widthMm - 0.2, heightMm - footerH)
    doc.setTextColor(37, 24, 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.3)
    doc.text(`${payload.languageName} - ${payload.levelLabel}`, 4.5, heightMm - 3.6)
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.8)
    doc.text(`Sejak ${payload.joinedYear}`, widthMm - 4.5, heightMm - 3.6, { align: 'right' })
  } else {
    // Tall Corporate Wave Lanyard Badge (Portrait Front — logo & circular avatar composited directly)
    const frontBasePng = renderPortraitWaveCanvas({ includeAvatar: true, logoYmm: 6.6 })
    if (frontBasePng) {
      doc.addImage(frontBasePng, 'PNG', 0, 0, widthMm, heightMm)
    }

    // Re-draw crisp subtle card border on top
    doc.setDrawColor(223, 191, 190)
    doc.setLineWidth(0.3)
    doc.rect(0.15, 0.15, widthMm - 0.3, heightMm - 0.3)

    // Brand name directly below composited logo
    doc.setTextColor(37, 24, 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.6)
    doc.text('AwanNippon', widthMm / 2, 6.6 + 6.2 + 2.8, { align: 'center' })

    // Uppercase name & role subtitle
    doc.setTextColor(37, 24, 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.2)
    const nameLines = doc.splitTextToSize(payload.name.toUpperCase(), widthMm - 10).slice(0, 2)
    doc.text(nameLines, widthMm / 2, 48.2, { align: 'center' })

    const roleY = nameLines.length > 1 ? 54.4 : 51.6
    doc.setTextColor(...palette.accent)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(5.4)
    doc.text(palette.label.toUpperCase(), widthMm / 2, roleY, { align: 'center' })

    // 3-row aligned key-value info block
    const infoRows: Array<[string, string]> = [
      ['ID No', payload.memberCode],
      ['Email', payload.email && payload.email.trim() ? payload.email.trim() : '-'],
      ['Bahasa', payload.languageName],
    ]
    const rowStartY = roleY + 5.2
    const labelX = 6.2
    const colonX = 16.0
    const valX = 18.0
    const maxValW = widthMm - valX - 5.5
    infoRows.forEach(([k, v], idx) => {
      const y = rowStartY + idx * 3.8
      doc.setTextColor(88, 65, 65)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(5.3)
      doc.text(k, labelX, y)
      doc.text(':', colonX, y)
      doc.setTextColor(37, 24, 24)
      doc.setFont(idx === 0 ? 'courier' : 'helvetica', idx === 0 ? 'bold' : 'normal')
      doc.setFontSize(idx === 0 ? 5.3 : 5.2)
      const clipped = doc.splitTextToSize(v, maxValW)[0] || v
      doc.text(clipped, valX, y)
    })

    // Crisp Code-39 Barcode + centered code underneath
    const bc = buildCode39Bars(payload.memberCode)
    const bcW = widthMm - 16
    const bcH = 6.8
    const bcX = 8
    const bcY = heightMm - 17.0
    const unit = bcW / bc.totalWidth
    doc.setFillColor(31, 22, 22)
    bc.bars.forEach((bar) => {
      doc.rect(bcX + bar.x * unit, bcY, bar.w * unit, bcH, 'F')
    })
    doc.setTextColor(88, 65, 65)
    doc.setFont('courier', 'bold')
    doc.setFontSize(4.4)
    doc.text(payload.memberCode, widthMm / 2, bcY + bcH + 2.4, { align: 'center' })
  }

  // ===== PAGE 2: BACK =====
  doc.addPage([widthMm, heightMm], isLandscape ? 'landscape' : 'portrait')
  drawCardBorder()

  if (isLandscape) {
    doc.setFillColor(...palette.accent)
    doc.rect(0, 0, widthMm, 2.5, 'F')

    if (logoBackPng) {
      try {
        doc.addImage(logoBackPng, 'PNG', 5, 7, 6.2, 6.2)
      } catch {
        // ignore logo draw error
      }
    }
    const backTitleX = logoBackPng ? 12.6 : 5
    doc.setTextColor(37, 24, 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.2)
    doc.text('AwanNippon', backTitleX, 10.6)
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.4)
    doc.text('Belajar Bahasa Lebih Seru', backTitleX, 13.6)

    const noteLines = doc.splitTextToSize(
      'Kartu anggota resmi AwanNippon. Apabila menemukan kartu ini, harap kembalikan ke pemilik atau hubungi situs resmi.',
      44,
    )
    doc.setFontSize(5.4)
    doc.text(noteLines, 5, 21)

    doc.setTextColor(37, 24, 24)
    doc.setFont('courier', 'bold')
    doc.setFontSize(6.4)
    doc.text(`ID: ${payload.memberCode}`, 5, 36)

    const qrSize = 23
    const qrX = widthMm - qrSize - 5.5
    const qrY = 10.5
    doc.setDrawColor(223, 191, 190)
    doc.roundedRect(qrX - 1.2, qrY - 1.2, qrSize + 2.4, qrSize + 2.4, 1.5, 1.5)
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize)
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(5)
    doc.text('Pindai Verifikasi', qrX + qrSize / 2, qrY + qrSize + 3.8, { align: 'center' })

    // Landscape Back Footer
    doc.setFillColor(255, 248, 247)
    doc.rect(0.2, heightMm - 8.5, widthMm - 0.4, 8.3, 'F')
    doc.setDrawColor(240, 220, 224)
    doc.line(0.2, heightMm - 8.5, widthMm - 0.2, heightMm - 8.5)
    doc.setTextColor(...palette.accent)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(5.4)
    doc.text(payload.websiteLabel, 4.5, heightMm - 3.3)
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.2)
    doc.text(`Terbit: ${payload.issuedDateLabel}`, widthMm - 4.5, heightMm - 3.3, { align: 'right' })
  } else {
    // Matching Corporate Wave Portrait Back (logo composited directly onto opaque canvas)
    const backBasePng = renderPortraitWaveCanvas({ includeAvatar: false, logoYmm: 6.8 })
    if (backBasePng) {
      doc.addImage(backBasePng, 'PNG', 0, 0, widthMm, heightMm)
    }
    doc.setDrawColor(223, 191, 190)
    doc.setLineWidth(0.3)
    doc.rect(0.15, 0.15, widthMm - 0.3, heightMm - 0.3)

    // Centered brand + tagline directly below composited logo
    doc.setTextColor(37, 24, 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.8)
    doc.text('AwanNippon', widthMm / 2, 6.8 + 6.2 + 2.8, { align: 'center' })
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(4.7)
    doc.text('Belajar Bahasa Lebih Seru', widthMm / 2, 6.8 + 6.2 + 5.2, { align: 'center' })

    // Crisp QR frame
    const qrSize = 24
    const qrX = (widthMm - qrSize) / 2
    const qrY = 21.8
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(qrX - 1.4, qrY - 1.4, qrSize + 2.8, qrSize + 2.8, 1.8, 1.8, 'F')
    doc.setDrawColor(...palette.accent)
    doc.setLineWidth(0.25)
    doc.roundedRect(qrX - 1.4, qrY - 1.4, qrSize + 2.8, qrSize + 2.8, 1.8, 1.8)
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize)

    doc.setTextColor(...palette.accent)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(4.6)
    doc.text('PINDAI UNTUK VERIFIKASI', widthMm / 2, qrY + qrSize + 4.0, { align: 'center' })

    // Member ID pill
    const pillW = 30
    const pillY = qrY + qrSize + 5.8
    doc.setFillColor(255, 246, 246)
    doc.roundedRect((widthMm - pillW) / 2, pillY, pillW, 4.4, 2.2, 2.2, 'F')
    doc.setDrawColor(235, 212, 214)
    doc.setLineWidth(0.2)
    doc.roundedRect((widthMm - pillW) / 2, pillY, pillW, 4.4, 2.2, 2.2)
    doc.setTextColor(37, 24, 24)
    doc.setFont('courier', 'bold')
    doc.setFontSize(5.2)
    doc.text(`ID: ${payload.memberCode}`, widthMm / 2, pillY + 3.0, { align: 'center' })

    // Lost-and-found / return notice box
    const boxW = widthMm - 11
    const boxX = 5.5
    const boxY = 58.0
    const boxH = 12.2
    doc.setFillColor(255, 246, 246)
    doc.roundedRect(boxX, boxY, boxW, boxH, 1.8, 1.8, 'F')
    doc.setDrawColor(240, 212, 214)
    doc.setLineWidth(0.22)
    doc.roundedRect(boxX, boxY, boxW, boxH, 1.8, 1.8)
    doc.setTextColor(...palette.accent)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(4.5)
    doc.text('PERHATIAN', widthMm / 2, boxY + 3.2, { align: 'center' })
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(4.4)
    const noticeLines = doc.splitTextToSize(
      'Kartu ini milik resmi AwanNippon. Apabila menemukan kartu ini, harap kembalikan kepada pemilik atau hubungi situs resmi.',
      boxW - 4,
    )
    doc.text(noticeLines, widthMm / 2, boxY + 6.0, { align: 'center' })

    // Website & issued date tucked neatly above the bottom crimson wave
    doc.setTextColor(...palette.accent)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(4.4)
    doc.text(payload.websiteLabel, 5.5, 73.2)
    doc.setTextColor(88, 65, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(4.2)
    doc.text(`Terbit: ${payload.issuedDateLabel}`, widthMm - 5.5, 73.2, { align: 'right' })
  }

  const safeCode = payload.memberCode.replace(/[^a-zA-Z0-9_-]/g, '')
  doc.save(`Kartu_AwanNippon_${safeCode}.pdf`)
}
