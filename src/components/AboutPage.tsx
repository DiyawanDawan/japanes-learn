import {
  ArrowLeft,
  AtSign,
  BookOpen,
  Code2,
  Compass,
  Gamepad2,
  PenTool,
  ShieldCheck,
  User,
  Volume2,
} from 'lucide-react'

function AboutPage({ onBackHome, onStartPath }) {
  return (
    <article className="page-container space-y-6 sm:space-y-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f2d6dc] hover:bg-[#e8c2ca] text-xs sm:text-sm font-semibold text-[#2b171b] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      {/* Hero Section */}
      <header className="relative overflow-hidden rounded-3xl bg-[#9e2431] text-[#fffafb] p-7 sm:p-10 shadow-[0_24px_60px_-15px_rgba(158,36,49,0.3)]">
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
            ひらがな道場 — AwanNippon
          </h1>
          <p className="text-sm sm:text-base text-[#f9d7de] leading-relaxed">
            <strong>AwanNippon</strong> adalah platform belajar bahasa Jepang gratis dan terarah yang dirancang khusus untuk membantu pemula menguasai 46 huruf Hiragana dasar hingga kosakata sehari-hari dengan cara yang menyenangkan.
          </p>
        </div>
      </header>

      {/* Tentang Saya (Developer Profile) */}
      <section className="bg-[#fffafb] rounded-3xl p-6 sm:p-8 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-[#c83e37]" />
          <h2 className="text-xl font-bold text-[#2b171b]">Tentang Saya (Pengembang)</h2>
        </div>

        <div className="rounded-2xl bg-[#f9eaed] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo_awannippon.jpeg"
                alt="Logo AwanNippon"
                className="w-10 h-10 rounded-2xl object-cover border border-[#f0dce0] bg-white shadow-xs shrink-0"
              />
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#2b171b]">
                  Awan (Diyawan)
                </h3>
                <p className="text-xs text-[#6f4e56]">
                  Pembuat &amp; Pengembang AwanNippon
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#6f4e56] leading-relaxed max-w-2xl">
              Halo! Saya Awan, pengembang di balik <strong>AwanNippon</strong>. Proyek ini dibuat agar siapa saja bisa belajar huruf dan kosakata bahasa Jepang secara interaktif, bertahap, dan tetap seru melalui mini-game.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-col gap-2.5 shrink-0">
            <a
              href="https://www.instagram.com/diyaw.an/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#c83e37] hover:bg-[#b0342e] text-white text-xs font-semibold shadow-sm transition"
            >
              <AtSign className="w-4 h-4" />
              <span>Instagram (@diyaw.an)</span>
            </a>
            <a
              href="https://github.com/DiyawanDawan"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#9e2431] hover:bg-[#821c27] text-white text-xs font-semibold shadow-sm transition"
            >
              <Code2 className="w-4 h-4" />
              <span>GitHub (DiyawanDawan)</span>
            </a>
          </div>
        </div>
      </section>

      {/* 3-Step Guided Method */}
      <section className="bg-[#fffafb] rounded-3xl p-6 sm:p-8 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.14)] space-y-5">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-[#c83e37]" />
          <h2 className="text-xl font-bold text-[#2b171b]">Alur Belajar Terarah (3 Langkah)</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#f9eaed] p-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#b83b4a]">
              <BookOpen className="w-4 h-4" />
              <span>Langkah 1: Kenali</span>
            </div>
            <h3 className="font-bold text-[#2b171b]">Peta &amp; Hafalan</h3>
            <p className="text-xs sm:text-sm text-[#6f4e56] leading-relaxed">
              Mulai dari <strong>Tabel Gojūon</strong> untuk melihat bentuk huruf &amp; mendengar pelafalan, lalu hafalkan dengan jembatan keledai di <strong>Flashcard</strong>.
            </p>
          </div>

          <div className="rounded-2xl bg-[#f9eaed] p-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9e2431]">
              <PenTool className="w-4 h-4" />
              <span>Langkah 2: Tulis</span>
            </div>
            <h3 className="font-bold text-[#2b171b]">Kanvas Menulis</h3>
            <p className="text-xs sm:text-sm text-[#6f4e56] leading-relaxed">
              Latih memori otot dengan menulis langsung di kanvas berpanduan arah goresan, auto-cek otomatis, dan <strong>Mode Mengingat</strong> tanpa bayangan.
            </p>
          </div>

          <div className="rounded-2xl bg-[#f9eaed] p-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#c83e37]">
              <Gamepad2 className="w-4 h-4" />
              <span>Langkah 3: Uji &amp; Main</span>
            </div>
            <h3 className="font-bold text-[#2b171b]">Tantangan &amp; Game</h3>
            <p className="text-xs sm:text-sm text-[#6f4e56] leading-relaxed">
              Uji kemampuan secara bertahap lewat <strong>Level 1–3</strong> (Vokal → K → S → T → N → Susun &amp; Tulis Kata) serta mini-game Cocokkan, Listening, dan Galaxy Shooter.
            </p>
          </div>
        </div>
      </section>

      {/* Core Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-[#fffafb] rounded-3xl p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.12)] space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#9e2431]">
            <Volume2 className="w-4 h-4 text-[#b83b4a]" />
            <span>100% Gratis &amp; Audio Jepang (ja-JP)</span>
          </div>
          <p className="text-xs sm:text-sm text-[#6f4e56] leading-relaxed">
            Menggunakan fitur suara bawaan perangkat tanpa biaya tambahan, lengkap dengan pengaturan volume dan pilihan suara bahasa Jepang.
          </p>
        </div>

        <div className="bg-[#fffafb] rounded-3xl p-6 shadow-[0_14px_40px_-14px_rgba(43,23,27,0.12)] space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#9e2431]">
            <ShieldCheck className="w-4 h-4 text-[#c83e37]" />
            <span>Akun Aman &amp; Sinkron Online</span>
          </div>
          <p className="text-xs sm:text-sm text-[#6f4e56] leading-relaxed">
            Seluruh skor, XP, riwayat belajar, dan progres menulis disimpan secara aman di perangkat maupun akun online kamu dengan verifikasi kode email.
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
