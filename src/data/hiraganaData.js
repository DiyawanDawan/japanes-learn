export const HIRAGANA_CHARS = [
  { char: 'あ', romaji: 'a', group: 'Vokal' },
  { char: 'い', romaji: 'i', group: 'Vokal' },
  { char: 'う', romaji: 'u', group: 'Vokal' },
  { char: 'え', romaji: 'e', group: 'Vokal' },
  { char: 'お', romaji: 'o', group: 'Vokal' },

  { char: 'か', romaji: 'ka', group: 'K' },
  { char: 'き', romaji: 'ki', group: 'K' },
  { char: 'く', romaji: 'ku', group: 'K' },
  { char: 'け', romaji: 'ke', group: 'K' },
  { char: 'こ', romaji: 'ko', group: 'K' },

  { char: 'さ', romaji: 'sa', group: 'S' },
  { char: 'し', romaji: 'shi', group: 'S' },
  { char: 'す', romaji: 'su', group: 'S' },
  { char: 'せ', romaji: 'se', group: 'S' },
  { char: 'そ', romaji: 'so', group: 'S' },

  { char: 'た', romaji: 'ta', group: 'T' },
  { char: 'ち', romaji: 'chi', group: 'T' },
  { char: 'つ', romaji: 'tsu', group: 'T' },
  { char: 'て', romaji: 'te', group: 'T' },
  { char: 'と', romaji: 'to', group: 'T' },

  { char: 'な', romaji: 'na', group: 'N' },
  { char: 'に', romaji: 'ni', group: 'N' },
  { char: 'ぬ', romaji: 'nu', group: 'N' },
  { char: 'ね', romaji: 'ne', group: 'N' },
  { char: 'の', romaji: 'no', group: 'N' },

  { char: 'は', romaji: 'ha', group: 'H' },
  { char: 'ひ', romaji: 'hi', group: 'H' },
  { char: 'ふ', romaji: 'fu', group: 'H' },
  { char: 'へ', romaji: 'he', group: 'H' },
  { char: 'ほ', romaji: 'ho', group: 'H' },

  { char: 'ま', romaji: 'ma', group: 'M' },
  { char: 'み', romaji: 'mi', group: 'M' },
  { char: 'む', romaji: 'mu', group: 'M' },
  { char: 'め', romaji: 'me', group: 'M' },
  { char: 'も', romaji: 'mo', group: 'M' },

  { char: 'や', romaji: 'ya', group: 'Y' },
  { char: 'ゆ', romaji: 'yu', group: 'Y' },
  { char: 'よ', romaji: 'yo', group: 'Y' },

  { char: 'ら', romaji: 'ra', group: 'R' },
  { char: 'り', romaji: 'ri', group: 'R' },
  { char: 'る', romaji: 'ru', group: 'R' },
  { char: 'れ', romaji: 're', group: 'R' },
  { char: 'ろ', romaji: 'ro', group: 'R' },

  { char: 'わ', romaji: 'wa', group: 'W' },
  { char: 'を', romaji: 'wo', group: 'W' },
  { char: 'ん', romaji: 'n', group: 'N-' },
]

export const DAKUTEN_CHARS = [
  { char: 'が', romaji: 'ga', group: 'G' },
  { char: 'ぎ', romaji: 'gi', group: 'G' },
  { char: 'ぐ', romaji: 'gu', group: 'G' },
  { char: 'げ', romaji: 'ge', group: 'G' },
  { char: 'ご', romaji: 'go', group: 'G' },

  { char: 'ざ', romaji: 'za', group: 'Z' },
  { char: 'じ', romaji: 'ji', group: 'Z' },
  { char: 'ず', romaji: 'zu', group: 'Z' },
  { char: 'ぜ', romaji: 'ze', group: 'Z' },
  { char: 'ぞ', romaji: 'zo', group: 'Z' },

  { char: 'だ', romaji: 'da', group: 'D' },
  { char: 'ぢ', romaji: 'ji (di)', group: 'D' },
  { char: 'づ', romaji: 'zu (du)', group: 'D' },
  { char: 'で', romaji: 'de', group: 'D' },
  { char: 'ど', romaji: 'do', group: 'D' },

  { char: 'ば', romaji: 'ba', group: 'B' },
  { char: 'び', romaji: 'bi', group: 'B' },
  { char: 'ぶ', romaji: 'bu', group: 'B' },
  { char: 'べ', romaji: 'be', group: 'B' },
  { char: 'ぼ', romaji: 'bo', group: 'B' },

  { char: 'ぱ', romaji: 'pa', group: 'P' },
  { char: 'ぴ', romaji: 'pi', group: 'P' },
  { char: 'ぷ', romaji: 'pu', group: 'P' },
  { char: 'ぺ', romaji: 'pe', group: 'P' },
  { char: 'ぽ', romaji: 'po', group: 'P' },
]

export const HIRAGANA_WORDS = [
  { word: 'ねこ', chars: ['ね', 'こ'], romaji: 'neko', meaningId: 'Kucing', category: 'Hewan' },
  { word: 'いぬ', chars: ['い', 'ぬ'], romaji: 'inu', meaningId: 'Anjing', category: 'Hewan' },
  { word: 'みず', chars: ['み', 'ず'], romaji: 'mizu', meaningId: 'Air', category: 'Alam' },
  { word: 'やま', chars: ['や', 'ま'], romaji: 'yama', meaningId: 'Gunung', category: 'Alam' },
  { word: 'そら', chars: ['そ', 'ら'], romaji: 'sora', meaningId: 'Langit', category: 'Alam' },
  { word: 'うみ', chars: ['う', 'み'], romaji: 'umi', meaningId: 'Laut', category: 'Alam' },
  { word: 'はな', chars: ['は', 'な'], romaji: 'hana', meaningId: 'Bunga', category: 'Alam' },
  { word: 'つき', chars: ['つ', 'き'], romaji: 'tsuki', meaningId: 'Bulan', category: 'Alam' },
  { word: 'ゆき', chars: ['ゆ', 'き'], romaji: 'yuki', meaningId: 'Salju', category: 'Alam' },
  { word: 'かぜ', chars: ['か', 'ぜ'], romaji: 'kaze', meaningId: 'Angin', category: 'Alam' },
  { word: 'さくら', chars: ['さ', 'く', 'ら'], romaji: 'sakura', meaningId: 'Bunga Sakura', category: 'Alam' },
  { word: 'ほん', chars: ['ほ', 'ん'], romaji: 'hon', meaningId: 'Buku', category: 'Benda' },
  { word: 'くるま', chars: ['く', 'る', 'ま'], romaji: 'kuruma', meaningId: 'Mobil', category: 'Transportasi' },
  { word: 'あさ', chars: ['あ', 'さ'], romaji: 'asa', meaningId: 'Pagi', category: 'Waktu' },
  { word: 'よる', chars: ['よ', 'る'], romaji: 'yoru', meaningId: 'Malam', category: 'Waktu' },
  { word: 'こころ', chars: ['こ', 'こ', 'ろ'], romaji: 'kokoro', meaningId: 'Hati / Perasaan', category: 'Umum' },
  { word: 'ともだち', chars: ['と', 'も', 'だ', 'ち'], romaji: 'tomodachi', meaningId: 'Teman', category: 'Orang' },
  { word: 'せんせい', chars: ['せ', 'ん', 'せ', 'い'], romaji: 'sensei', meaningId: 'Guru', category: 'Orang' },
]

export const LEVEL_CONFIG = {
  1: {
    level: 1,
    jpTitle: '第一幕・文字',
    title: 'Level 1: Tebak Huruf Bertahap',
    subtitle: 'Belajar bertahap dari Vokal, kelompok K, S, T, N hingga Mengingat Semua tanpa salah.',
    questionCount: 8,
    timePerQuestion: 10,
    minScore: 500,
    requireZeroMistakes: true,
  },
  2: {
    level: 2,
    jpTitle: '第二幕・言葉',
    title: 'Level 2: Susun Kata Hiragana',
    subtitle: 'Susun potongan huruf Hiragana sesuai arti kata bahasa Indonesia.',
    questionCount: 6,
    timePerQuestion: 20,
    minScore: 600,
    requireZeroMistakes: false,
  },
  3: {
    level: 3,
    jpTitle: '第三幕・入力',
    title: 'Level 3: Tulis Kata Hiragana',
    subtitle: 'Ketik kata dalam Hiragana (ketik romaji otomatis berubah menjadi Hiragana) sesuai terjemahan.',
    questionCount: 6,
    timePerQuestion: 25,
    minScore: 600,
    requireZeroMistakes: false,
  },
}

const ROMAJI_MAP = {
  // 3-char syllables
  shi: 'し',
  chi: 'ち',
  tsu: 'つ',
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  // 2-char syllables
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  nn: 'ん',
  // 1-char vowels
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
}

/**
 * Converts romaji text to Hiragana in real time while preserving existing Hiragana.
 */
export function romajiToHiragana(rawInput) {
  const input = rawInput.toLowerCase()
  let result = ''
  let i = 0

  while (i < input.length) {
    const ch = input[i]

    // Keep existing Hiragana characters as-is
    if (ch >= '\u3040' && ch <= '\u309f') {
      result += ch
      i += 1
      continue
    }

    // Handle double consonants (sokuon) like 'kk', 'tt', 'pp', 'ss'
    if (
      i + 1 < input.length &&
      ch === input[i + 1] &&
      /[bcdfghjklmpqrstvwxyz]/.test(ch) &&
      ch !== 'n'
    ) {
      result += 'っ'
      i += 1
      continue
    }

    const three = input.slice(i, i + 3)
    if (ROMAJI_MAP[three]) {
      result += ROMAJI_MAP[three]
      i += 3
      continue
    }

    const two = input.slice(i, i + 2)
    if (ROMAJI_MAP[two]) {
      result += ROMAJI_MAP[two]
      i += 2
      continue
    }

    if (ROMAJI_MAP[ch]) {
      result += ROMAJI_MAP[ch]
      i += 1
      continue
    }

    // Convert 'n' followed by a non-vowel consonant (other than y) to 'ん'
    if (ch === 'n' && i + 1 < input.length && !/[aiueoyn]/.test(input[i + 1])) {
      result += 'ん'
      i += 1
      continue
    }

    result += ch
    i += 1
  }

  return result
}

export const LEVEL1_STAGES = [
  {
    id: 1,
    type: 'learn',
    title: 'Bagian 1: Huruf Vokal',
    subtitle: 'Fokus 5 huruf dasar: あ い う え お',
    groups: ['Vokal'],
    questionCount: 5,
  },
  {
    id: 2,
    type: 'learn',
    title: 'Bagian 2: Kelompok K',
    subtitle: 'Fokus 5 huruf K: か き く け こ',
    groups: ['K'],
    questionCount: 5,
  },
  {
    id: 3,
    type: 'review',
    title: 'Mengingat: Vokal + K',
    subtitle: 'Gabungan acak huruf Vokal dan Kelompok K',
    groups: ['Vokal', 'K'],
    questionCount: 8,
  },
  {
    id: 4,
    type: 'learn',
    title: 'Bagian 3: Kelompok S',
    subtitle: 'Fokus 5 huruf S: さ し す せ そ',
    groups: ['S'],
    questionCount: 5,
  },
  {
    id: 5,
    type: 'review',
    title: 'Mengingat: Vokal + K + S',
    subtitle: 'Gabungan acak huruf Vokal, K, dan S',
    groups: ['Vokal', 'K', 'S'],
    questionCount: 8,
  },
  {
    id: 6,
    type: 'learn',
    title: 'Bagian 4: Kelompok T',
    subtitle: 'Fokus 5 huruf T: た ち つ て と',
    groups: ['T'],
    questionCount: 5,
  },
  {
    id: 7,
    type: 'review',
    title: 'Mengingat: Vokal sampai T',
    subtitle: 'Gabungan acak huruf Vokal, K, S, dan T',
    groups: ['Vokal', 'K', 'S', 'T'],
    questionCount: 8,
  },
  {
    id: 8,
    type: 'learn',
    title: 'Bagian 5: Kelompok N',
    subtitle: 'Fokus 5 huruf N: な に ぬ ね の',
    groups: ['N'],
    questionCount: 5,
  },
  {
    id: 9,
    type: 'review',
    title: 'Mengingat: Vokal sampai N',
    subtitle: 'Gabungan acak huruf Vokal, K, S, T, dan N',
    groups: ['Vokal', 'K', 'S', 'T', 'N'],
    questionCount: 10,
  },
  {
    id: 10,
    type: 'learn',
    title: 'Bagian 6: Kelompok H–W',
    subtitle: 'Huruf lanjutan: は ま や ら わ ん',
    groups: ['H', 'M', 'Y', 'R', 'W', 'N-'],
    questionCount: 10,
  },
  {
    id: 11,
    type: 'review',
    title: 'Mengingat Semua (46 Huruf)',
    subtitle: 'Ujian akhir seluruh huruf Hiragana untuk membuka Level 2',
    groups: ['Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W', 'N-'],
    questionCount: 12,
  },
]

export function shuffleArray(items) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
