import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { getSiteUrl } from '@/lib/siteUrl'
import './globals.css'

const siteUrl = getSiteUrl()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'AwanNippon — Belajar Bahasa Jepang & Inggris Interaktif',
    template: '%s | AwanNippon',
  },
  description:
    'Belajar bahasa Jepang & Inggris interaktif dengan peta belajar bertahap, Flashcard, Kanvas Menulis, dan Game edukatif gratis di AwanNippon.',
  keywords: [
    'belajar bahasa jepang',
    'belajar bahasa inggris',
    'belajar hiragana',
    'game hiragana',
    'latihan menulis hiragana',
    'flashcard hiragana',
    'tabel gojuon',
    'kursus bahasa online',
    'aplikasi belajar bahasa',
    'kuis hiragana',
    'hiragana dojo',
    'awannippon',
  ],
  authors: [{ name: 'AwanNippon' }],
  verification: {
    google: 'oVrd5DfUkdmdJRfACjRe-cVaY_-YOCVePfA1Z6662sg',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-icon.png',
  },
  alternates: {
    canonical: '/',
    languages: {
      'id-ID': '/',
      'x-default': '/',
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: siteUrl,
    siteName: 'AwanNippon',
    title: 'AwanNippon (ひらがな道場) — Belajar Bahasa Jepang & Game Hiragana',
    description:
      'Kuasai 46 huruf Hiragana & kosakata multi-bahasa dengan alur belajar terarah: Tabel Gojūon, Flashcard Mnemonic, Kanvas Menulis Auto-Cek, dan Game Interaktif.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AwanNippon (ひらがな道場) — Belajar Bahasa Jepang & Game Hiragana',
    description:
      'Belajar membaca, menulis, dan menghafal huruf Hiragana bahasa Jepang secara gratis dan interaktif.',
  },
}

export const viewport: Viewport = {
  themeColor: '#9e2431',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: 'AwanNippon (ひらがな道場)',
        inLanguage: 'id-ID',
        description:
          'Platform belajar bahasa Jepang & multi-bahasa interaktif gratis dengan game edukatif.',
      },
      {
        '@type': 'WebApplication',
        '@id': `${siteUrl}/#webapp`,
        name: 'AwanNippon (ひらがな道場)',
        url: siteUrl,
        description:
          'Aplikasi belajar bahasa Jepang interaktif untuk menguasai huruf Hiragana melalui flashcard, kanvas menulis, dan game.',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        inLanguage: ['id', 'ja', 'en'],
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'IDR',
        },
      },
      {
        '@type': 'Course',
        name: 'Kursus Dasar Hiragana & Kosakata Interaktif AwanNippon',
        description:
          'Alur belajar terstruktur mulai dari Tabel Gojūon, latihan menulis goresan, kuis mendengar, hingga arena game kosakata.',
        provider: {
          '@type': 'Organization',
          name: 'AwanNippon',
          url: siteUrl,
        },
        inLanguage: 'id',
        isAccessibleForFree: true,
      },
    ],
  }

  return (
    <html lang="id">
      <head>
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
