const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()
const LANG_JA = 'lang-ja'

const KATAKANA_BASIC = [
  // Vokal
  ['ア', 'a', 'Vokal', 'Seperti kapak miring membentuk huruf A.'],
  ['イ', 'i', 'Vokal', 'Seperti tiang berdiri tegak untuk bunyi I.'],
  ['ウ', 'u', 'Vokal', 'Seperti atap kecil bertopi untuk bunyi U.'],
  ['エ', 'e', 'Vokal', 'Seperti balok huruf I besar kapital (E dalam lift).'],
  ['オ', 'o', 'Vokal', 'Seperti tanda tambah dengan ekor ke kiri (O).'],
  // K
  ['カ', 'ka', 'K', 'Mirip hiragana か tanpa titik samping.'],
  ['キ', 'ki', 'K', 'Seperti kunci (key) bergaris dua.'],
  ['ク', 'ku', 'K', 'Seperti paruh burung berkokok (ku).'],
  ['ケ', 'ke', 'K', 'Seperti huruf K yang miring ke kanan.'],
  ['コ', 'ko', 'K', 'Seperti sudut kotak (ko).'],
  // S
  ['サ', 'sa', 'S', 'Seperti pagar taman bertiang dua (sa).'],
  ['シ', 'shi', 'S', 'Wajah tersenyum miring ke atas (she/shi).'],
  ['ス', 'su', 'S', 'Seperti orang berseluncur (su).'],
  ['セ', 'se', 'S', 'Mirip hiragana せ versi sudut tegas.'],
  ['ソ', 'so', 'S', 'Titik dan goresan miring ke bawah (so).'],
  // T
  ['タ', 'ta', 'T', 'Seperti daun tunggal dengan garis miring (ta).'],
  ['チ', 'chi', 'T', 'Seperti angka 5 dengan topi (chi).'],
  ['ツ', 'tsu', 'T', 'Dua titik berdiri dengan garis turun curam (tsu).'],
  ['テ', 'te', 'T', 'Seperti tiang telepon (te).'],
  ['ト', 'to', 'T', 'Seperti tiang dengan cabang kecil (to).'],
  // N
  ['ナ', 'na', 'N', 'Seperti silang kecil bertumpu miring (na).'],
  ['ニ', 'ni', 'N', 'Dua garis horizontal seperti angka dua (ni).'],
  ['ヌ', 'nu', 'N', 'Seperti sumpit menyilang (nu).'],
  ['ネ', 'ne', 'N', 'Seperti pohon bercabang (ne).'],
  ['ノ', 'no', 'N', 'Satu goresan miring sederhana (no).'],
  // H
  ['ハ', 'ha', 'H', 'Seperti gunung kembar atau kumis (ha).'],
  ['ヒ', 'hi', 'H', 'Seperti kursi kecil atau senyum (hi).'],
  ['フ', 'fu', 'H', 'Seperti puncak Gunung Fuji miring (fu).'],
  ['ヘ', 'he', 'H', 'Sama bentuknya dengan hiragana へ.'],
  ['ホ', 'ho', 'H', 'Seperti tiang silang dengan dua kaki (ho).'],
  // M
  ['マ', 'ma', 'M', 'Seperti sudut paruh tajam (ma).'],
  ['ミ', 'mi', 'M', 'Tiga garis miring sejajar (mi).'],
  ['ム', 'mu', 'M', 'Seperti segitiga terbuka (mu).'],
  ['メ', 'me', 'M', 'Seperti tanda silang pisau (me).'],
  ['モ', 'mo', 'M', 'Seperti dua garis dan kait kanan (mo).'],
  // Y
  ['ヤ', 'ya', 'Y', 'Mirip hiragana や versi tegas tanpa titik.'],
  ['ユ', 'yu', 'Y', 'Seperti periskop di atas air (yu).'],
  ['ヨ', 'yo', 'Y', 'Seperti huruf E menghadap ke kiri (yo).'],
  // R
  ['ラ', 'ra', 'R', 'Seperti topi di atas kurva (ra).'],
  ['リ', 'ri', 'R', 'Mirip hiragana り dengan garis lurus tegas.'],
  ['ル', 'ru', 'R', 'Seperti dua kaki berjalan (ru).'],
  ['レ', 're', 'R', 'Seperti tanda centang panjang (re).'],
  ['ロ', 'ro', 'R', 'Seperti kotak kosong (ro).'],
  // W & N
  ['ワ', 'wa', 'W', 'Seperti payung terbuka satu sisi (wa).'],
  ['ヲ', 'wo', 'W', 'Seperti huruf F dengan dasar melengkung (wo).'],
  ['ン', 'n', 'N-', 'Titik dan goresan naik landai seperti senyum miring (n).'],
]

const KATAKANA_DAKUTEN = [
  // G
  ['ガ', 'ga', 'G'], ['ギ', 'gi', 'G'], ['グ', 'gu', 'G'], ['ゲ', 'ge', 'G'], ['ゴ', 'go', 'G'],
  // Z
  ['ザ', 'za', 'Z'], ['ジ', 'ji', 'Z'], ['ズ', 'zu', 'Z'], ['ゼ', 'ze', 'Z'], ['ゾ', 'zo', 'Z'],
  // D
  ['ダ', 'da', 'D'], ['ヂ', 'ji', 'D'], ['ヅ', 'zu', 'D'], ['デ', 'de', 'D'], ['ド', 'do', 'D'],
  // B
  ['バ', 'ba', 'B'], ['ビ', 'bi', 'B'], ['ブ', 'bu', 'B'], ['ベ', 'be', 'B'], ['ボ', 'bo', 'B'],
  // P
  ['パ', 'pa', 'P'], ['ピ', 'pi', 'P'], ['プ', 'pu', 'P'], ['ペ', 'pe', 'P'], ['ポ', 'po', 'P'],
]

const KATAKANA_WORDS = [
  ['コーヒー', ['コ', 'ー', 'ヒ', 'ー'], 'koohii', 'Kopi', 'Minuman'],
  ['パン', ['パ', 'ン'], 'pan', 'Roti', 'Makanan'],
  ['テレビ', ['テ', 'レ', 'ビ'], 'terebi', 'Televisi', 'Benda'],
  ['カメラ', ['カ', 'メ', 'ラ'], 'kamera', 'Kamera', 'Benda'],
  ['スマホ', ['ス', 'マ', 'ホ'], 'sumaho', 'Ponsel Pintar', 'Benda'],
  ['バス', ['バ', 'ス'], 'basu', 'Bus', 'Benda'],
  ['ホテル', ['ホ', 'テ', 'ル'], 'hoteru', 'Hotel', 'Benda'],
  ['ケーキ', ['ケ', 'ー', 'キ'], 'keeki', 'Kue', 'Makanan'],
  ['アイス', ['ア', 'イ', 'ス'], 'aisu', 'Es Krim', 'Makanan'],
  ['ジュース', ['ジ', 'ュ', 'ー', 'ス'], 'juusu', 'Jus', 'Minuman'],
  ['バナナ', ['バ', 'ナ', 'ナ'], 'banana', 'Pisang', 'Makanan'],
  ['タクシー', ['タ', 'ク', 'シ', 'ー'], 'takushii', 'Taksi', 'Benda'],
  ['パソコン', ['パ', 'ソ', 'コ', 'ン'], 'pasokon', 'Komputer', 'Benda'],
  ['サッカー', ['サ', 'ッ', 'カ', 'ー'], 'sakkaa', 'Sepak Bola', 'Aktivitas'],
  ['アニメ', ['ア', 'ニ', 'メ'], 'anime', 'Anime', 'Aktivitas'],
]

async function main() {
  let order = 101
  for (const [char, romaji, group, mnemonic] of KATAKANA_BASIC) {
    await prisma.hiraganaChar.upsert({
      where: { languageId_char: { languageId: LANG_JA, char } },
      update: { script: 'katakana', romaji, group, isDakuten: false, mnemonic, order },
      create: { languageId: LANG_JA, char, romaji, group, script: 'katakana', isDakuten: false, mnemonic, order },
    })
    order++
  }

  for (const [char, romaji, group] of KATAKANA_DAKUTEN) {
    await prisma.hiraganaChar.upsert({
      where: { languageId_char: { languageId: LANG_JA, char } },
      update: { script: 'katakana', romaji, group, isDakuten: true, order },
      create: { languageId: LANG_JA, char, romaji, group, script: 'katakana', isDakuten: true, order },
    })
    order++
  }

  let wOrder = 101
  for (const [word, chars, romaji, meaningId, category] of KATAKANA_WORDS) {
    await prisma.hiraganaWord.upsert({
      where: { languageId_word: { languageId: LANG_JA, word } },
      update: { script: 'katakana', chars, romaji, meaningId, category, order: wOrder },
      create: { languageId: LANG_JA, word, chars, romaji, meaningId, category, script: 'katakana', order: wOrder },
    })
    wOrder++
  }

  const summary = await prisma.$queryRawUnsafe(`
    SELECT "script", "isDakuten", COUNT(*)::int AS cnt
    FROM "HiraganaChar"
    WHERE "languageId" = 'lang-ja'
    GROUP BY "script", "isDakuten"
    ORDER BY "script", "isDakuten"
  `)
  console.log('CHAR_SUMMARY:', JSON.stringify(summary))
  const wordSummary = await prisma.$queryRawUnsafe(`
    SELECT "script", COUNT(*)::int AS cnt
    FROM "HiraganaWord"
    WHERE "languageId" = 'lang-ja'
    GROUP BY "script"
    ORDER BY "script"
  `)
  console.log('WORD_SUMMARY:', JSON.stringify(wordSummary))
}

main()
  .catch((e) => {
    console.error('SEED_ERR:', e)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
