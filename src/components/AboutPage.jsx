import {
  ArrowLeft,
  BookOpen,
  Compass,
  Gamepad2,
  PenTool,
  ShieldCheck,
  Volume2,
} from 'lucide-react'

function AboutPage({ onBackHome, onStartPath }) {
  return (
    <article className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#e9e1d2] hover:bg-[#dfd4c0] text-xs sm:text-sm font-semibold text-[#1f2430] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Dojo</span>
        </button>
      </div>

      {/* Hero Section */}
      <header className="relative overflow-hidden rounded-3xl bg-[#1d3557] text-[#fffdf8] p-7 sm:p-10 shadow-[0_24px_60px_-15px_rgba(29,53,87,0.3)]">
        <div
          aria-hidden="true"
          className="absolute right-6 bottom-4 font-jp-serif text-7xl sm:text-8xl font-black text-white/10 select-none pointer-events-none"
        >
          道場
        </div>
        <div className="relative z-10 space-y-3 max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full bg-[#c83e37] text-white text-xs font-semibold tracking-wider uppercase">
            Tentang Aplikasi
          </span>
          <h1 className="font-jp-serif text-2xl sm:text-4xl font-bold leading-tight">
            ひらがな道場 — Hiragana Dojo
          </h1>
          <p className="text-sm sm:text-base text-[#cbd5e1] leading-relaxed">
            Platform belajar bahasa Jepang gratis dan terarah yang dirancang khusus untuk membantu pemula menguasai 46 huruf Hiragana dasar hingga kosakata sehari-hari tanpa merasa bingung.
          </p>
        </div>
      </header>

      {/* 3-Step Guided Method */}
      <section className="bg-[#fffdf8] rounded-3xl p-6 sm:p-8 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.14)] space-y-5">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-[#c83e37]" />
          <h2 className="text-xl font-bold text-[#1f2430]">Alur Belajar Terarah (3 Langkah)</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#f6f1e7] p-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3f6a4f]">
              <BookOpen className="w-4 h-4" />
              <span>Langkah 1: Kenali</span>
            </div>
            <h3 className="font-bold text-[#1f2430]">Peta &amp; Hafalan</h3>
            <p className="text-xs sm:text-sm text-[#5d6473] leading-relaxed">
              Mulai dari <strong>Tabel Gojūon</strong> untuk melihat bentuk huruf &amp; mendengar pelafalan, lalu hafalkan dengan jembatan keledai di <strong>Flashcard</strong>.
            </p>
          </div>

          <div className="rounded-2xl bg-[#f6f1e7] p-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1d3557]">
              <PenTool className="w-4 h-4" />
              <span>Langkah 2: Tulis</span>
            </div>
            <h3 className="font-bold text-[#1f2430]">Kanvas Menulis</h3>
            <p className="text-xs sm:text-sm text-[#5d6473] leading-relaxed">
              Latih memori otot dengan menulis langsung di kanvas berpanduan arah goresan, auto-cek otomatis, dan <strong>Mode Mengingat</strong> tanpa bayangan.
            </p>
          </div>

          <div className="rounded-2xl bg-[#f6f1e7] p-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#c83e37]">
              <Gamepad2 className="w-4 h-4" />
              <span>Langkah 3: Uji &amp; Main</span>
            </div>
            <h3 className="font-bold text-[#1f2430]">Tantangan &amp; Game</h3>
            <p className="text-xs sm:text-sm text-[#5d6473] leading-relaxed">
              Uji kemampuan secara bertahap lewat <strong>Level 1–3</strong> (Vokal → K → S → T → N → Susun &amp; Tulis Kata) serta mini-game Cocokkan, Listening, dan Galaxy Shooter.
            </p>
          </div>
        </div>
      </section>

      {/* Core Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-[#fffdf8] rounded-3xl p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.12)] space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1d3557]">
            <Volume2 className="w-4 h-4 text-[#3f6a4f]" />
            <span>100% Gratis &amp; Audio Jepang (ja-JP)</span>
          </div>
          <p className="text-xs sm:text-sm text-[#5d6473] leading-relaxed">
            Memanfaatkan <strong>Web Speech API</strong> dan <strong>Web Audio API</strong> bawaan browser tanpa API berbayar, lengkap dengan pengaturan volume dan pemilihan suara Jepang.
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl p-6 shadow-[0_14px_40px_-14px_rgba(31,36,48,0.12)] space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1d3557]">
            <ShieldCheck className="w-4 h-4 text-[#c83e37]" />
            <span>Privasi Terjaga &amp; Progres Tersimpan</span>
          </div>
          <p className="text-xs sm:text-sm text-[#5d6473] leading-relaxed">
            Seluruh skor, tahap yang terbuka, huruf lemah, dan progres menulis disimpan lokal di browser (<strong>Web Storage</strong>) serta dapat di-reset per bagian kapan saja.
          </p>
        </div>
      </section>

      <div className="text-center pt-2">
        <button
          type="button"
          onClick={onStartPath}
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-[#c83e37] hover:bg-[#b0342e] text-white font-semibold text-sm shadow-md transition cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          <span>Mulai Belajar Sekarang</span>
        </button>
      </div>
    </article>
  )
}

export default AboutPage
