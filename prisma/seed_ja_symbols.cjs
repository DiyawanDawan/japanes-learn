const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()
const LANG_JA = 'lang-ja'

/**
 * Seed karakter simbol & tanda baca Bahasa Jepang (idempotent via upsert).
 * Ditempatkan di grup "Simbol" (order mulai 201) agar tidak tercampur ke stage
 * huruf dasar/dakuten kecuali memang dipilih di pengaturan Stage.
 */
const JA_SYMBOLS = [
  [
    'ー',
    'choonpu (-)',
    'katakana',
    'Tanda garis pemanjang bunyi vokal sebelumnya pada Katakana (mis. ワ + ー = waa, コーヒー = koohii).',
  ],
  [
    '。',
    'maru (titik)',
    'hiragana',
    'Tanda titik versi Jepang (kuten) berbentuk lingkaran kecil untuk mengakhiri kalimat.',
  ],
  [
    '、',
    'ten (koma)',
    'hiragana',
    'Tanda koma versi Jepang (touten) untuk jeda bacaan di tengah kalimat.',
  ],
  [
    '？',
    'tanda tanya (?)',
    'campuran',
    'Tanda tanya versi Jepang untuk kalimat tanya santai atau penekanan pertanyaan.',
  ],
  [
    '！',
    'tanda seru (!)',
    'campuran',
    'Tanda seru versi Jepang untuk ungkapan kaget, semangat, atau seruan.',
  ],
  [
    '……',
    'elipsis (6 titik)',
    'campuran',
    'Tanda titik-titik versi Jepang (san-ten rida ganda) untuk jeda panjang, ragu, atau kalimat menggantung.',
  ],
  [
    '…',
    'elipsis (3 titik)',
    'campuran',
    'Tanda elipsis 3 titik versi Jepang untuk jeda singkat atau kalimat terputus.',
  ],
  [
    '・',
    'nakaguro (·)',
    'katakana',
    'Titik tengah pemisah kata serapan asing, nama depan-belakang, atau daftar (mis. コーヒー・ショップ).',
  ],
  [
    '「',
    'kutip buka',
    'campuran',
    'Tanda kutip sudut pembuka (kagikakko) untuk dialog atau kutipan langsung.',
  ],
  [
    '」',
    'kutip tutup',
    'campuran',
    'Tanda kutip sudut penutup (kagikakko) untuk mengakhiri dialog atau kutipan.',
  ],
  [
    '『',
    'kutip ganda buka',
    'campuran',
    'Tanda kutip sudut ganda pembuka untuk judul buku/film atau kutipan di dalam kutipan.',
  ],
  [
    '』',
    'kutip ganda tutup',
    'campuran',
    'Tanda kutip sudut ganda penutup untuk mengakhiri judul atau kutipan di dalam kutipan.',
  ],
  [
    '〜',
    'nami dasshu (~)',
    'campuran',
    'Tanda gelombang untuk rentang waktu/jarak (mis. 9時〜5時 = jam 9 sampai 5) atau bunyi dipanjangkan.',
  ],
  [
    '々',
    'noma (ulang kanji)',
    'kanji',
    'Tanda pengulangan Kanji sebelumnya (mis. 人々 = hitobito, 時々 = tokidoki).',
  ],
  [
    'っ',
    'sokuon (tsu kecil)',
    'hiragana',
    'Tsu kecil Hiragana; menggandakan bunyi konsonan huruf berikutnya (mis. きって = kitte).',
  ],
  [
    'ッ',
    'sokuon (tsu kecil)',
    'katakana',
    'Tsu kecil Katakana; menggandakan bunyi konsonan huruf berikutnya (mis. サッカー = sakkaa).',
  ],
  // 1. Tanda Pengubah Bunyi & Kana Kecil (217–229)
  [
    '゛',
    'dakuten (tenten)',
    'hiragana',
    'Dua garis kecil di kanan atas huruf untuk mengubah bunyi menjadi bersuara (mis. か → が, さ → ざ).',
  ],
  [
    '゜',
    'handakuten (maru)',
    'hiragana',
    'Lingkaran kecil di kanan atas baris H untuk mengubah bunyi menjadi P (mis. は → ぱ, ヒ → ピ).',
  ],
  [
    'ゃ',
    'ya kecil (yōon)',
    'hiragana',
    'Ya kecil Hiragana; bergabung dengan huruf bervokal -i (mis. きゃ = kya, ちゃ = cha).',
  ],
  [
    'ゅ',
    'yu kecil (yōon)',
    'hiragana',
    'Yu kecil Hiragana; bergabung dengan huruf bervokal -i (mis. しゅ = shu, りゅ = ryu).',
  ],
  [
    'ょ',
    'yo kecil (yōon)',
    'hiragana',
    'Yo kecil Hiragana; bergabung dengan huruf bervokal -i (mis. ちょ = cho, きょ = kyo).',
  ],
  [
    'ャ',
    'ya kecil (yōon)',
    'katakana',
    'Ya kecil Katakana; bergabung membentuk bunyi gabungan (mis. シャツ = shatsu, キャンプ = kyanpu).',
  ],
  [
    'ュ',
    'yu kecil (yōon)',
    'katakana',
    'Yu kecil Katakana; bergabung membentuk bunyi gabungan (mis. ジュース = juusu, ニュース = nyuusu).',
  ],
  [
    'ョ',
    'yo kecil (yōon)',
    'katakana',
    'Yo kecil Katakana; bergabung membentuk bunyi gabungan (mis. ショッピング = shoppingu).',
  ],
  [
    'ァ',
    'a kecil (katakana)',
    'katakana',
    'Vokal a kecil untuk bunyi kata serapan asing (mis. ファイル = fairu, ファン = fan).',
  ],
  [
    'ィ',
    'i kecil (katakana)',
    'katakana',
    'Vokal i kecil untuk bunyi kata serapan asing (mis. パーティー = paatii, ウィンドウ = windou).',
  ],
  [
    'ゥ',
    'u kecil (katakana)',
    'katakana',
    'Vokal u kecil untuk bunyi kata serapan asing (mis. トゥデイ = tudei).',
  ],
  [
    'ェ',
    'e kecil (katakana)',
    'katakana',
    'Vokal e kecil untuk bunyi kata serapan asing (mis. カフェ = kafe, チェック = chekku).',
  ],
  [
    'ォ',
    'o kecil (katakana)',
    'katakana',
    'Vokal o kecil untuk bunyi kata serapan asing (mis. フォーク = fooku, ウォーター = wootaa).',
  ],
  // 2. Tanda Kurung & Jeda Tambahan (230–234)
  [
    '（',
    'kurung buka',
    'campuran',
    'Tanda kurung lengkung pembuka versi Jepang (marukakko) untuk keterangan tambahan.',
  ],
  [
    '）',
    'kurung tutup',
    'campuran',
    'Tanda kurung lengkung penutup versi Jepang (marukakko).',
  ],
  [
    '【',
    'kurung tebal buka',
    'campuran',
    'Tanda kurung sudut tebal pembuka (sumitsukikakko), sering dipakai untuk judul atau label pengumuman.',
  ],
  [
    '】',
    'kurung tebal tutup',
    'campuran',
    'Tanda kurung sudut tebal penutup (sumitsukikakko).',
  ],
  [
    '——',
    'dash (jeda panjang)',
    'campuran',
    'Garis jeda panjang ganda untuk jeda dramatis atau keterangan penjelas di dalam kalimat.',
  ],
  // 3. Simbol Sehari-hari & Catatan (235–241)
  [
    '￥',
    'yen (mata uang)',
    'campuran',
    'Simbol mata uang Yen Jepang (mis. ￥1,000 = seribu yen).',
  ],
  [
    '〒',
    'yūbin (kode pos)',
    'campuran',
    'Simbol kode pos dan kantor pos di Jepang (yūbin māku).',
  ],
  [
    '※',
    'komejirushi (catatan)',
    'campuran',
    'Tanda catatan kaki atau perhatian penting di Jepang, fungsinya mirip tanda bintang (*).',
  ],
  [
    '〇',
    'maru (benar/boleh)',
    'campuran',
    'Tanda lingkaran besar berarti benar, boleh, atau tersedia (kebalikan dari ×).',
  ],
  [
    '×',
    'batsu (salah/dilarang)',
    'campuran',
    'Tanda silang berarti salah, tidak boleh, atau tutup/habis.',
  ],
  [
    'ヶ',
    'ke/ga kecil (hitungan)',
    'katakana',
    'Tanda hitungan bulan atau tempat yang dibaca ka/ga (mis. 一ヶ月 = ikkagetsu / 1 bulan).',
  ],
  [
    '〆',
    'shime (tutup/batas)',
    'kanji',
    'Tanda singkatan untuk "tutup" atau "batas waktu" (mis. 〆切 = shimekiri / tenggat).',
  ],
]

async function main() {
  const ja = await prisma.language.findUnique({
    where: { code: 'ja' },
    select: { id: true },
  })
  const languageId = ja?.id || LANG_JA

  const entries = JA_SYMBOLS.map(([char, romaji, script, mnemonic], idx) => ({
    char,
    romaji,
    script,
    mnemonic,
    order: 201 + idx,
  }))

  const BATCH_SIZE = 8
  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const batch = entries.slice(i, i + BATCH_SIZE)
    await Promise.all(
      batch.map(({ char, romaji, script, mnemonic, order }) =>
        prisma.hiraganaChar.upsert({
          where: { languageId_char: { languageId, char } },
          update: {
            romaji,
            group: 'Simbol',
            script,
            isDakuten: false,
            mnemonic,
            order,
          },
          create: {
            languageId,
            char,
            romaji,
            group: 'Simbol',
            script,
            isDakuten: false,
            mnemonic,
            order,
          },
        }),
      ),
    )
  }

  const count = await prisma.hiraganaChar.count({
    where: { languageId, group: 'Simbol' },
  })
  console.log(`Seed simbol Jepang selesai: ${count} karakter di grup "Simbol".`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
