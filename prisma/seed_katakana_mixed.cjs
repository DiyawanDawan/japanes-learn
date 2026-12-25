const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()
const LANG_JA = 'lang-ja'

// Additional standalone Katakana words (katakana)
const KATAKANA_WORDS_EXTRA = [
  ['レストラン', ['レ', 'ス', 'ト', 'ラ', 'ン'], 'resutoran', 'Restoran', 'Tempat'],
  ['スーパー', ['ス', 'ー', 'パ', 'ー'], 'suupaa', 'Supermarket', 'Tempat'],
  ['コンビニ', ['コ', 'ン', 'ビ', 'ニ'], 'konbini', 'Minimarket', 'Tempat'],
  ['カフェ', ['カ', 'フ', 'ェ'], 'kafe', 'Kafe', 'Tempat'],
  ['ベッド', ['ベ', 'ッ', 'ド'], 'beddo', 'Tempat Tidur', 'Benda'],
  ['ドア', ['ド', 'ア'], 'doa', 'Pintu', 'Benda'],
  ['トイレ', ['ト', 'イ', 'レ'], 'toire', 'Toilet', 'Tempat'],
  ['エレベーター', ['エ', 'レ', 'ベ', 'ー', 'タ', 'ー'], 'erebeetaa', 'Lift', 'Benda'],
  ['シャワー', ['シ', 'ャ', 'ワ', 'ー'], 'shawaa', 'Pancuran / Mandi', 'Aktivitas'],
  ['プレゼント', ['プ', 'レ', 'ゼ', 'ン', 'ト'], 'purezento', 'Hadiah', 'Benda'],
  ['レポート', ['レ', 'ポ', 'ー', 'ト'], 'repooto', 'Laporan', 'Benda'],
  ['アプリ', ['ア', 'プ', 'リ'], 'apuri', 'Aplikasi', 'Benda'],
  ['インターネット', ['イ', 'ン', 'タ', 'ー', 'ネ', 'ッ', 'ト'], 'intaanetto', 'Internet', 'Benda'],
  ['メニュー', ['メ', 'ニ', 'ュ', 'ー'], 'menyuu', 'Menu', 'Makanan'],
  ['ミルク', ['ミ', 'ル', 'ク'], 'miruku', 'Susu', 'Minuman'],
  ['オレンジ', ['オ', 'レ', 'ン', 'ジ'], 'orenji', 'Jeruk', 'Makanan'],
  ['チーズ', ['チ', 'ー', 'ズ'], 'chiizu', 'Keju', 'Makanan'],
  ['サラダ', ['サ', 'ラ', 'ダ'], 'sarada', 'Salad', 'Makanan'],
  ['ハンバーガー', ['ハ', 'ン', 'バ', 'ー', 'ガ', 'ー'], 'hanbaagaa', 'Burger', 'Makanan'],
  ['ラーメン', ['ラ', 'ー', 'メ', 'ン'], 'raamen', 'Ramen', 'Makanan'],
  ['トマト', ['ト', 'マ', 'ト'], 'tomato', 'Tomat', 'Makanan'],
  ['テニス', ['テ', 'ニ', 'ス'], 'tenisu', 'Tenis', 'Aktivitas'],
  ['ゲーム', ['ゲ', 'ー', 'ム'], 'geemu', 'Permainan / Game', 'Aktivitas'],
  ['メモ', ['メ', 'モ'], 'memo', 'Catatan', 'Benda'],
  ['テスト', ['テ', 'ス', 'ト'], 'tesuto', 'Ujian / Tes', 'Aktivitas'],
]

// Mixed Katakana + Hiragana words (campuran)
const MIXED_WORDS = [
  ['パンや', ['パ', 'ン', 'や'], 'panya', 'Toko Roti', 'Tempat'],
  ['ラーメンや', ['ラ', 'ー', 'メ', 'ン', 'や'], 'raamenya', 'Kedai Ramen', 'Tempat'],
  ['ケーキや', ['ケ', 'ー', 'キ', 'や'], 'keekiya', 'Toko Kue', 'Tempat'],
  ['テストする', ['テ', 'ス', 'ト', 'す', 'る'], 'tesuto suru', 'Mengerjakan Ujian', 'Aktivitas'],
  ['メモする', ['メ', 'モ', 'す', 'る'], 'memo suru', 'Mencatat', 'Aktivitas'],
  ['ゲームする', ['ゲ', 'ー', 'ム', 'す', 'る'], 'geemu suru', 'Bermain Game', 'Aktivitas'],
  ['チェックする', ['チ', 'ェ', 'ッ', 'ク', 'す', 'る'], 'chekku suru', 'Memeriksa', 'Aktivitas'],
  ['コピーする', ['コ', 'ピ', 'ー', 'す', 'る'], 'kopii suru', 'Menyalin', 'Aktivitas'],
  ['スポーツする', ['ス', 'ポ', 'ー', 'ツ', 'す', 'る'], 'supootsu suru', 'Berolahraga', 'Aktivitas'],
  ['ジョギングする', ['ジ', 'ョ', 'ギ', 'ン', 'グ', 'す', 'る'], 'jogingu suru', 'Lari Pagi / Jogging', 'Aktivitas'],
  ['キャンセルする', ['キ', 'ャ', 'ン', 'セ', 'ル', 'す', 'る'], 'kyanseru suru', 'Membatalkan', 'Aktivitas'],
  ['スタートする', ['ス', 'タ', 'ー', 'ト', 'す', 'る'], 'sutaato suru', 'Memulai', 'Aktivitas'],
  ['ドライブする', ['ド', 'ラ', 'イ', 'ブ', 'す', 'る'], 'doraibu suru', 'Berkendara Santai', 'Aktivitas'],
  ['デザインする', ['デ', 'ザ', 'イ', 'ン', 'す', 'る'], 'dezain suru', 'Mendesain', 'Aktivitas'],
  ['サポートする', ['サ', 'ポ', 'ー', 'ト', 'す', 'る'], 'sapooto suru', 'Mendukung', 'Aktivitas'],
  ['プラスする', ['プ', 'ラ', 'ス', 'す', 'る'], 'purasu suru', 'Menambahkan', 'Aktivitas'],
  ['アップする', ['ア', 'ッ', 'プ', 'す', 'る'], 'appu suru', 'Mengunggah', 'Aktivitas'],
  ['ピンクいろ', ['ピ', 'ン', 'ク', 'い', 'ろ'], 'pinku iro', 'Warna Merah Muda', 'Kata Sifat'],
  ['オレンジいろ', ['オ', 'レ', 'ン', 'ジ', 'い', 'ろ'], 'orenji iro', 'Warna Oranye', 'Kata Sifat'],
  ['アイロンがけ', ['ア', 'イ', 'ロ', 'ン', 'が', 'け'], 'airon gake', 'Menyetrika', 'Aktivitas'],
]

// Pure Katakana reading phrases / sentences (katakana)
const KATAKANA_SENTENCES = [
  [1, 'アイス コーヒー', 'aisu koohii', 'Es kopi'],
  [1, 'パン ケーキ', 'pan keeki', 'Roti dan kue'],
  [1, 'ミルク ティー', 'miruku tii', 'Teh susu'],
  [1, 'オレンジ ジュース', 'orenji juusu', 'Jus jeruk'],
  [1, 'チーズ ハンバーガー', 'chiizu hanbaagaa', 'Burger keju'],
  [1, 'トマト サラダ', 'tomato sarada', 'Salad tomat'],
  [2, 'コンビニ スーパー ホテル', 'konbini suupaa hoteru', 'Minimarket, supermarket, hotel'],
  [2, 'パソコン スマホ カメラ', 'pasokon sumaho kamera', 'Komputer, ponsel, kamera'],
  [2, 'サッカー テニス ゲーム', 'sakkaa tenisu geemu', 'Sepak bola, tenis, game'],
  [3, 'ホット コーヒー ミルク プラス', 'hotto koohii miruku purasu', 'Kopi panas tambah susu'],
  [3, 'オンライン ゲーム スタート', 'onrain geemu sutaato', 'Mulai permainan daring'],
  [3, 'タクシー ホテル チェックイン', 'takushii hoteru chekkuin', 'Taksi dan check-in hotel'],
]

// Mixed Katakana + Hiragana sentences (campuran)
const MIXED_SENTENCES = [
  // Level 1
  [1, 'コーヒー を のみます', 'koohii o nomimasu', 'Saya minum kopi'],
  [1, 'パン を たべます', 'pan o tabemasu', 'Saya makan roti'],
  [1, 'テレビ を みます', 'terebi o mimasu', 'Saya menonton TV'],
  [1, 'ケーキ が すき です', 'keeki ga suki desu', 'Saya suka kue'],
  [1, 'ジュース を ください', 'juusu o kudasai', 'Tolong beri jus'],
  [1, 'バス で いきます', 'basu de ikimasu', 'Pergi naik bus'],
  // Level 2
  [2, 'カメラ で しゃしん を とります', 'kamera de shashin o torimasu', 'Mengambil foto dengan kamera'],
  [2, 'スマホ で ゲーム を します', 'sumaho de geemu o shimasu', 'Bermain game di ponsel'],
  [2, 'コンビニ で パン を かいます', 'konbini de pan o kaimasu', 'Membeli roti di minimarket'],
  [2, 'スーパー で バナナ を かいます', 'suupaa de banana o kaimasu', 'Membeli pisang di supermarket'],
  [2, 'ホテル の ベッド は おおきい です', 'hoteru no beddo wa ookii desu', 'Tempat tidur di hotel itu besar'],
  [2, 'サッカー が とても すき です', 'sakkaa ga totemo suki desu', 'Saya sangat suka sepak bola'],
  // Level 3
  [3, 'レストラン で ラーメン と コーヒー を たのみます', 'resutoran de raamen to koohii o tanomimasu', 'Memesan ramen dan kopi di restoran'],
  [3, 'パソコン で レポート を チェックします', 'pasokon de repooto o chekku shimasu', 'Memeriksa laporan di komputer'],
  [3, 'タクシー で ホテル まで いきます', 'takushii de hoteru made ikimasu', 'Pergi ke hotel naik taksi'],
  [3, 'あした カフェ で メモ を かきます', 'ashita kafe de memo o kakimasu', 'Besok menulis catatan di kafe'],
  [3, 'おんがく を きいて ジョギング を します', 'ongaku o kiite jogingu o shimasu', 'Lari pagi sambil mendengarkan musik'],
  [3, 'この アプリ は とても べんり です', 'kono apuri wa totemo benri desu', 'Aplikasi ini sangat praktis'],
]

async function main() {
  // 1. Extra Katakana words (starting at order 116 after seed_katakana.cjs's 101..115)
  let wOrder = 116
  for (const [word, chars, romaji, meaningId, category] of KATAKANA_WORDS_EXTRA) {
    await prisma.hiraganaWord.upsert({
      where: { languageId_word: { languageId: LANG_JA, word } },
      update: { script: 'katakana', chars, romaji, meaningId, category, order: wOrder },
      create: {
        languageId: LANG_JA,
        word,
        chars,
        romaji,
        meaningId,
        category,
        script: 'katakana',
        order: wOrder,
      },
    })
    wOrder++
  }

  // 2. Mixed Katakana + Hiragana words (starting at order 201)
  let mOrder = 201
  for (const [word, chars, romaji, meaningId, category] of MIXED_WORDS) {
    await prisma.hiraganaWord.upsert({
      where: { languageId_word: { languageId: LANG_JA, word } },
      update: { script: 'campuran', chars, romaji, meaningId, category, order: mOrder },
      create: {
        languageId: LANG_JA,
        word,
        chars,
        romaji,
        meaningId,
        category,
        script: 'campuran',
        order: mOrder,
      },
    })
    mOrder++
  }

  // 3. Pure Katakana sentences (starting at order 101)
  let ksOrder = 101
  for (const [level, sentence, romaji, meaningId] of KATAKANA_SENTENCES) {
    await prisma.readingSentence.upsert({
      where: { languageId_sentence: { languageId: LANG_JA, sentence } },
      update: { script: 'katakana', romaji, meaningId, level, order: ksOrder },
      create: {
        languageId: LANG_JA,
        sentence,
        romaji,
        meaningId,
        script: 'katakana',
        level,
        order: ksOrder,
      },
    })
    ksOrder++
  }

  // 4. Mixed Katakana + Hiragana sentences (starting at order 201)
  let msOrder = 201
  for (const [level, sentence, romaji, meaningId] of MIXED_SENTENCES) {
    await prisma.readingSentence.upsert({
      where: { languageId_sentence: { languageId: LANG_JA, sentence } },
      update: { script: 'campuran', romaji, meaningId, level, order: msOrder },
      create: {
        languageId: LANG_JA,
        sentence,
        romaji,
        meaningId,
        script: 'campuran',
        level,
        order: msOrder,
      },
    })
    msOrder++
  }

  const [wordSummary, sentSummary] = await Promise.all([
    prisma.hiraganaWord.groupBy({
      by: ['script'],
      where: { languageId: LANG_JA },
      _count: true,
      orderBy: { script: 'asc' },
    }),
    prisma.readingSentence.groupBy({
      by: ['script'],
      where: { languageId: LANG_JA },
      _count: true,
      orderBy: { script: 'asc' },
    }),
  ])

  console.log('WORD_SUMMARY:', JSON.stringify(wordSummary))
  console.log('SENTENCE_SUMMARY:', JSON.stringify(sentSummary))
}

main()
  .catch((e) => {
    console.error('SEED_ERR:', e)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
