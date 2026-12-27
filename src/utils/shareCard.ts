export interface ShareWordCardOptions {
  expression: string
  reading?: string
  meaning: string
  group?: string
}

async function renderWordCardPng(options: ShareWordCardOptions): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 900
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Background
  ctx.fillStyle = '#fdf4f5'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Outer card frame
  ctx.fillStyle = '#fffafb'
  ctx.beginPath()
  ctx.roundRect(40, 40, 640, 820, 40)
  ctx.fill()
  ctx.strokeStyle = '#e8cdd3'
  ctx.lineWidth = 4
  ctx.stroke()

  // Top crimson wave header
  ctx.fillStyle = '#7d061d'
  ctx.beginPath()
  ctx.roundRect(40, 40, 640, 170, [40, 40, 0, 0])
  ctx.fill()

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('AwanNippon', 360, 118)

  ctx.fillStyle = '#f9d7de'
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif'
  ctx.fillText(options.group ? `KARTU BELAJAR • ${options.group.toUpperCase()}` : 'KARTU BELAJAR', 360, 162)

  // Main expression
  ctx.fillStyle = '#7d061d'
  ctx.font = '700 180px "Noto Serif JP", serif'
  ctx.fillText(options.expression, 360, 430)

  // Reading pill
  if (options.reading) {
    ctx.fillStyle = '#f9eaed'
    ctx.beginPath()
    ctx.roundRect(210, 490, 300, 74, 37)
    ctx.fill()

    ctx.fillStyle = '#c83e37'
    ctx.font = '800 38px "Plus Jakarta Sans", sans-serif'
    ctx.fillText(options.reading, 360, 540)
  }

  // Meaning / Note
  ctx.fillStyle = '#2b171b'
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif'
  const words = options.meaning.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > 540 && line) {
      lines.push(line)
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  lines.slice(0, 4).forEach((ln, idx) => {
    ctx.fillText(ln, 360, 628 + idx * 36)
  })

  // Footer
  ctx.fillStyle = '#9e2431'
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif'
  ctx.fillText('awannippon.vercel.app', 360, 818)

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png')
  })
}

export async function shareWordCard(options: ShareWordCardOptions): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await renderWordCardPng(options)
  if (!blob) return 'failed'

  const fileName = `awannippon-${(options.reading || options.expression).replace(/[^a-zA-Z0-9_-]/g, '') || 'kartu'}.png`
  const file = new File([blob], fileName, { type: 'image/png' })
  const shareText = `Belajar "${options.expression}"${options.reading ? ` (${options.reading})` : ''} di AwanNippon!`

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const canShareFiles =
        typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
      if (canShareFiles) {
        await navigator.share({
          title: 'Kartu Belajar AwanNippon',
          text: shareText,
          files: [file],
        })
        return 'shared'
      }
      await navigator.share({
        title: 'Kartu Belajar AwanNippon',
        text: `${shareText} https://awannippon.vercel.app`,
      })
      return 'shared'
    }
  } catch (err) {
    // User cancelled share dialog -> do not force download
    if (err instanceof Error && err.name === 'AbortError') return 'shared'
  }

  // Fallback download PNG
  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}
