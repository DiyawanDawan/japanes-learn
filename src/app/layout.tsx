import './globals.css'

export const metadata = {
  title: 'ひらがな道場 (Hiragana Dojo) — Belajar Bahasa Jepang & Game Hiragana Interaktif',
  description:
    'Belajar membaca, menulis, dan menghafal 46 huruf Hiragana bahasa Jepang secara terarah melalui Flashcard Mnemonic, Kanvas Menulis Auto-Cek, dan Game Edukatif gratis.',
  keywords: [
    'belajar bahasa jepang',
    'belajar hiragana',
    'game hiragana',
    'latihan menulis hiragana',
    'flashcard hiragana',
    'tabel gojuon',
    'kuis hiragana',
    'hiragana dojo',
  ],
  authors: [{ name: 'Hiragana Dojo' }],
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    title: 'ひらがな道場 (Hiragana Dojo) — Belajar Bahasa Jepang & Game Hiragana',
    description:
      'Kuasai 46 huruf Hiragana dengan alur belajar terarah: Tabel Gojūon, Flashcard Mnemonic, Kanvas Menulis Auto-Cek, dan Game Interaktif.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ひらがな道場 (Hiragana Dojo) — Belajar Bahasa Jepang & Game Hiragana',
    description:
      'Belajar membaca, menulis, dan menghafal huruf Hiragana bahasa Jepang secara gratis dan interaktif.',
  },
}

export const viewport = {
  themeColor: '#1d3557',
}

export default function RootLayout({ children }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'ひらがな道場 (Hiragana Dojo)',
    description:
      'Aplikasi belajar bahasa Jepang interaktif untuk menguasai huruf Hiragana melalui flashcard, kanvas menulis, dan game.',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    inLanguage: ['id', 'ja'],
    isAccessibleForFree: true,
  }

  return (
    <html lang="id">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Serif+JP:wght@500;700;900&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
