import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const runtime = 'nodejs'
export const alt = 'AwanNippon — Platform Belajar Bahasa & Game Interaktif'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

function getLogoDataUrl(): string | null {
  try {
    const filePath = path.join(process.cwd(), 'src', 'app', 'icon.png')
    const buf = fs.readFileSync(filePath)
    return `data:image/png;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export default function OpenGraphImage() {
  const logoSrc = getLogoDataUrl()

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #fffafb 0%, #f9eaed 55%, #f3d7dc 100%)',
          color: '#2b171b',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc}
              alt="Logo AwanNippon"
              width={72}
              height={72}
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '20px',
                objectFit: 'cover',
                border: '2px solid #f0dce0',
                background: '#ffffff',
              }}
            />
          ) : (
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '20px',
                background: '#9e2431',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '40px',
                fontWeight: 800,
              }}
            >
              A
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '20px', fontWeight: 700, color: '#9e2431' }}>
              ひらがな道場 • MULTI-LANGUAGE PLATFORM
            </span>
            <span style={{ fontSize: '36px', fontWeight: 800 }}>AwanNippon</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '920px' }}>
          <div style={{ fontSize: '54px', fontWeight: 800, lineHeight: 1.15 }}>
            Belajar Bahasa Jepang &amp; Bahasa Asing Lewat Game Interaktif
          </div>
          <div style={{ fontSize: '26px', color: '#6f4e56', lineHeight: 1.4 }}>
            Tabel Gojūon, Flashcard Mnemonic, Kanvas Menulis Auto-Cek, dan Arena Game Edukatif Gratis.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px' }}>
          {['Gratis 100%', 'Multi-Bahasa', 'Audio Pelafalan', 'Arena Game'].map((tag) => (
            <div
              key={tag}
              style={{
                padding: '10px 22px',
                borderRadius: '999px',
                background: '#ffffff',
                border: '2px solid #e7cdd2',
                fontSize: '20px',
                fontWeight: 700,
                color: '#9e2431',
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  )
}
