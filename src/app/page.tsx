import type { Metadata } from 'next'
import App from '@/App'

export const metadata: Metadata = {
  title: 'AwanNippon (ひらがな道場) — Belajar Bahasa Jepang & Game Hiragana Interaktif',
  description:
    'Belajar membaca, menulis, dan menghafal huruf Hiragana bahasa Jepang serta kosakata multi-bahasa secara terarah melalui Flashcard, Kanvas Menulis, dan Game Edukatif gratis.',
  alternates: {
    canonical: '/',
  },
}

export default function HomePage() {
  return <App />
}
