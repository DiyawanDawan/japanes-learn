export interface StrokePoint {
  x: number
  y: number
}

export interface StrokeData {
  color: string
  size: number
  points: StrokePoint[]
}

export function getGuideFontSize(text: string): number {
  const len = Array.from(text).length
  if (len <= 1) return 220
  if (len === 2) return 150
  if (len === 3) return 110
  return 82
}

/**
 * Evaluates user strokes against the rendered target Hiragana character/word
 * by comparing coverage and off-target ink ratio on an offscreen grid.
 */
export function evaluateHandwriting(
  char: string,
  strokes: StrokeData[],
): { isCorrect: boolean; reason: string } {
  const totalPoints = strokes.reduce((sum, s) => sum + s.points.length, 0)
  if (strokes.length === 0 || totalPoints < 6) {
    return {
      isCorrect: false,
      reason: 'Goresan masih terlalu sedikit. Tulis hurufnya terlebih dahulu.',
    }
  }

  const size = 120
  const scale = size / 360
  const fontSize = getGuideFontSize(char) * scale

  const targetCanvas = document.createElement('canvas')
  targetCanvas.width = size
  targetCanvas.height = size
  const tCtx = targetCanvas.getContext('2d')
  if (!tCtx) {
    return { isCorrect: false, reason: 'Kanvas belum siap.' }
  }

  tCtx.fillStyle = '#000000'
  tCtx.font = `700 ${fontSize}px "Noto Serif JP", serif`
  tCtx.textAlign = 'center'
  tCtx.textBaseline = 'middle'
  tCtx.fillText(char, size / 2, size / 2 + 8 * scale)
  const exactData = tCtx.getImageData(0, 0, size, size).data

  const zoneCanvas = document.createElement('canvas')
  zoneCanvas.width = size
  zoneCanvas.height = size
  const zCtx = zoneCanvas.getContext('2d')
  if (!zCtx) {
    return { isCorrect: false, reason: 'Kanvas belum siap.' }
  }
  zCtx.strokeStyle = '#000000'
  zCtx.fillStyle = '#000000'
  zCtx.lineWidth = 14
  zCtx.lineJoin = 'round'
  zCtx.font = `700 ${fontSize}px "Noto Serif JP", serif`
  zCtx.textAlign = 'center'
  zCtx.textBaseline = 'middle'
  zCtx.strokeText(char, size / 2, size / 2 + 8 * scale)
  zCtx.fillText(char, size / 2, size / 2 + 8 * scale)
  const zoneData = zCtx.getImageData(0, 0, size, size).data

  const userCanvas = document.createElement('canvas')
  userCanvas.width = size
  userCanvas.height = size
  const uCtx = userCanvas.getContext('2d')
  if (!uCtx) {
    return { isCorrect: false, reason: 'Kanvas belum siap.' }
  }
  uCtx.strokeStyle = '#000000'
  uCtx.fillStyle = '#000000'
  uCtx.lineCap = 'round'
  uCtx.lineJoin = 'round'

  strokes.forEach((stroke) => {
    if (stroke.points.length === 0) return
    const scaledSize = Math.max(7, stroke.size * scale * 1.5)
    uCtx.lineWidth = scaledSize
    if (stroke.points.length === 1) {
      uCtx.beginPath()
      uCtx.arc(
        stroke.points[0].x * scale,
        stroke.points[0].y * scale,
        scaledSize / 2,
        0,
        Math.PI * 2,
      )
      uCtx.fill()
    } else {
      uCtx.beginPath()
      uCtx.moveTo(stroke.points[0].x * scale, stroke.points[0].y * scale)
      for (let i = 1; i < stroke.points.length; i += 1) {
        uCtx.lineTo(stroke.points[i].x * scale, stroke.points[i].y * scale)
      }
      uCtx.stroke()
    }
  })
  const userData = uCtx.getImageData(0, 0, size, size).data

  let exactPixels = 0
  let coveredExactPixels = 0
  let userPixels = 0
  let userInZonePixels = 0

  for (let i = 3; i < exactData.length; i += 4) {
    const isExact = exactData[i] > 60
    const isZone = zoneData[i] > 60
    const isUser = userData[i] > 60

    if (isExact) {
      exactPixels += 1
      if (isUser) coveredExactPixels += 1
    }
    if (isUser) {
      userPixels += 1
      if (isZone) userInZonePixels += 1
    }
  }

  const coverage = exactPixels > 0 ? coveredExactPixels / exactPixels : 0
  const precision = userPixels > 0 ? userInZonePixels / userPixels : 0

  if (exactPixels > 0 && userPixels > exactPixels * 2.4) {
    return {
      isCorrect: false,
      reason: 'Terlalu banyak coretan. Hapus dan tulis ulang sesuai bentuk huruf.',
    }
  }

  if (precision < 0.55) {
    return {
      isCorrect: false,
      reason: 'Banyak goresan keluar dari bentuk huruf. Coba ikuti garis panduan.',
    }
  }

  if (coverage < 0.48) {
    return {
      isCorrect: false,
      reason: 'Bentuk huruf belum lengkap. Lengkapi semua goresan huruf.',
    }
  }

  return {
    isCorrect: true,
    reason: 'Tulisanmu sudah sesuai dengan bentuk huruf Hiragana!',
  }
}
