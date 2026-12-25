import { PrismaClient } from '@prisma/client'
import {
  DAKUTEN_CHARS,
  DAKUTEN_MNEMONICS,
  DAKUTEN_STROKES,
  HIRAGANA_CHARS,
  HIRAGANA_MNEMONICS,
  HIRAGANA_STROKES,
  HIRAGANA_WORDS,
  LEVEL1_STAGES,
  LEVEL_CONFIG,
} from './seed-data.mjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Memulai seeding database Hiragana Dojo ke Supabase...')

  let order = 1
  for (const item of HIRAGANA_CHARS) {
    await prisma.hiraganaChar.upsert({
      where: { char: item.char },
      update: {
        romaji: item.romaji,
        group: item.group,
        isDakuten: false,
        mnemonic: HIRAGANA_MNEMONICS[item.char] ?? null,
        strokes: HIRAGANA_STROKES[item.char] ?? null,
        order,
      },
      create: {
        char: item.char,
        romaji: item.romaji,
        group: item.group,
        isDakuten: false,
        mnemonic: HIRAGANA_MNEMONICS[item.char] ?? null,
        strokes: HIRAGANA_STROKES[item.char] ?? null,
        order,
      },
    })
    order += 1
  }

  for (const item of DAKUTEN_CHARS) {
    await prisma.hiraganaChar.upsert({
      where: { char: item.char },
      update: {
        romaji: item.romaji,
        group: item.group,
        isDakuten: true,
        mnemonic: DAKUTEN_MNEMONICS[item.char] ?? null,
        strokes: DAKUTEN_STROKES[item.char] ?? null,
        order,
      },
      create: {
        char: item.char,
        romaji: item.romaji,
        group: item.group,
        isDakuten: true,
        mnemonic: DAKUTEN_MNEMONICS[item.char] ?? null,
        strokes: DAKUTEN_STROKES[item.char] ?? null,
        order,
      },
    })
    order += 1
  }

  let wordOrder = 1
  for (const w of HIRAGANA_WORDS) {
    await prisma.hiraganaWord.upsert({
      where: { word: w.word },
      update: {
        chars: w.chars,
        romaji: w.romaji,
        meaningId: w.meaningId,
        category: w.category,
        order: wordOrder,
      },
      create: {
        word: w.word,
        chars: w.chars,
        romaji: w.romaji,
        meaningId: w.meaningId,
        category: w.category,
        order: wordOrder,
      },
    })
    wordOrder += 1
  }

  let stageOrder = 1
  for (const s of LEVEL1_STAGES) {
    await prisma.gameStage.upsert({
      where: { id: s.id },
      update: {
        type: s.type,
        title: s.title,
        subtitle: s.subtitle,
        groups: s.groups,
        questionCount: s.questionCount,
        order: stageOrder,
      },
      create: {
        id: s.id,
        type: s.type,
        title: s.title,
        subtitle: s.subtitle,
        groups: s.groups,
        questionCount: s.questionCount,
        order: stageOrder,
      },
    })
    stageOrder += 1
  }

  for (const lvlKey of Object.keys(LEVEL_CONFIG)) {
    const lvl = LEVEL_CONFIG[lvlKey]
    await prisma.gameLevel.upsert({
      where: { level: lvl.level },
      update: {
        jpTitle: lvl.jpTitle,
        title: lvl.title,
        subtitle: lvl.subtitle,
        questionCount: lvl.questionCount,
        timePerQuestion: lvl.timePerQuestion,
        minScore: lvl.minScore,
        requireZeroMistakes: Boolean(lvl.requireZeroMistakes),
      },
      create: {
        level: lvl.level,
        jpTitle: lvl.jpTitle,
        title: lvl.title,
        subtitle: lvl.subtitle,
        questionCount: lvl.questionCount,
        timePerQuestion: lvl.timePerQuestion,
        minScore: lvl.minScore,
        requireZeroMistakes: Boolean(lvl.requireZeroMistakes),
      },
    })
  }

  const defaultSentences = [
    {
      sentence: 'あさ ごはん を たべます',
      romaji: 'asa gohan o tabemasu',
      meaningId: 'Makan sarapan pagi',
      level: 1,
      order: 1,
    },
    {
      sentence: 'きょう は いいてんき です',
      romaji: 'kyou wa ii tenki desu',
      meaningId: 'Hari ini cuacanya cerah',
      level: 1,
      order: 2,
    },
    {
      sentence: 'さくら が きれい です',
      romaji: 'sakura ga kirei desu',
      meaningId: 'Bunga sakura itu indah',
      level: 1,
      order: 3,
    },
    {
      sentence: 'わたし は にほんご を べんきょう します',
      romaji: 'watashi wa nihongo o benkyou shimasu',
      meaningId: 'Saya belajar bahasa Jepang',
      level: 2,
      order: 4,
    },
    {
      sentence: 'みず を のみます',
      romaji: 'mizu o nomimasu',
      meaningId: 'Minum air putih',
      level: 1,
      order: 5,
    },
    {
      sentence: 'ねこ が すき です',
      romaji: 'neko ga suki desu',
      meaningId: 'Saya suka kucing',
      level: 1,
      order: 6,
    },
    {
      sentence: 'おはよう ございます',
      romaji: 'ohayou gozaimasu',
      meaningId: 'Selamat pagi (sopan)',
      level: 1,
      order: 7,
    },
    {
      sentence: 'ありがとう ございます',
      romaji: 'arigatou gozaimasu',
      meaningId: 'Terima kasih banyak',
      level: 1,
      order: 8,
    },
    {
      sentence: 'これは ほん です',
      romaji: 'kore wa hon desu',
      meaningId: 'Ini adalah buku',
      level: 1,
      order: 9,
    },
    {
      sentence: 'たまご を たべます',
      romaji: 'tamago o tabemasu',
      meaningId: 'Saya makan telur',
      level: 1,
      order: 10,
    },
    {
      sentence: 'りんご が おいしい です',
      romaji: 'ringo ga oishii desu',
      meaningId: 'Apelnya enak',
      level: 1,
      order: 11,
    },
    {
      sentence: 'かぞく は げんき です',
      romaji: 'kazoku wa genki desu',
      meaningId: 'Keluarga saya sehat',
      level: 1,
      order: 12,
    },
    {
      sentence: 'おちゃ を ください',
      romaji: 'ocha o kudasai',
      meaningId: 'Minta teh, tolong',
      level: 1,
      order: 13,
    },
    {
      sentence: 'あめ が ふって います',
      romaji: 'ame ga futte imasu',
      meaningId: 'Sedang turun hujan',
      level: 2,
      order: 14,
    },
    {
      sentence: 'でんわ が あります',
      romaji: 'denwa ga arimasu',
      meaningId: 'Ada telepon',
      level: 2,
      order: 15,
    },
    {
      sentence: 'こうえん で さんぽ します',
      romaji: 'kouen de sanpo shimasu',
      meaningId: 'Jalan-jalan di taman',
      level: 2,
      order: 16,
    },
    {
      sentence: 'でんしゃ で だいがく へ いきます',
      romaji: 'densha de daigaku e ikimasu',
      meaningId: 'Pergi ke universitas naik kereta',
      level: 2,
      order: 17,
    },
    {
      sentence: 'かばん の なか に えんぴつ が あります',
      romaji: 'kaban no naka ni enpitsu ga arimasu',
      meaningId: 'Di dalam tas ada pensil',
      level: 2,
      order: 18,
    },
    {
      sentence: 'あした ともだち と ぎんこう へ いきます',
      romaji: 'ashita tomodachi to ginkou e ikimasu',
      meaningId: 'Besok pergi ke bank bersama teman',
      level: 3,
      order: 19,
    },
    {
      sentence: 'じてんしゃ で えき まで いきます',
      romaji: 'jitensha de eki made ikimasu',
      meaningId: 'Pergi sampai stasiun naik sepeda',
      level: 3,
      order: 20,
    },
    {
      sentence: 'びょういん の まえ は しずか です',
      romaji: 'byouin no mae wa shizuka desu',
      meaningId: 'Di depan rumah sakit suasananya tenang',
      level: 3,
      order: 21,
    },
    {
      sentence: 'おとうさん と おかあさん は やさしい です',
      romaji: 'otousan to okaasan wa yasashii desu',
      meaningId: 'Ayah dan ibu baik hati',
      level: 3,
      order: 22,
    },
    {
      sentence: 'ぎゅうにゅう と ぶどう を かいました',
      romaji: 'gyuunyuu to budou o kaimashita',
      meaningId: 'Saya telah membeli susu dan anggur',
      level: 3,
      order: 23,
    },
    {
      sentence: 'にほんご の べんきょう は たのしい です',
      romaji: 'nihongo no benkyou wa tanoshii desu',
      meaningId: 'Belajar bahasa Jepang itu menyenangkan',
      level: 3,
      order: 24,
    },
  ]

  for (const s of defaultSentences) {
    await prisma.readingSentence.upsert({
      where: { sentence: s.sentence },
      update: {
        romaji: s.romaji,
        meaningId: s.meaningId,
        level: s.level,
        order: s.order,
      },
      create: s,
    })
  }

  await prisma.donationConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      recipient: 'Dojo Terbuka AwanNippon',
      channel: 'QRIS / Saweria Resmi',
      supportUrl: 'https://saweria.co/awanjapan',
      message: 'Dukunganmu membantu pengembangan fitur baru di AwanNippon. Sepenuhnya sukarela.',
      isActive: true,
    },
  })

  const defaultUnits = [
    {
      id: 'unit-1',
      unitNumber: 1,
      jpTag: '第一単元 • PENGENALAN',
      title: 'Unit 1: Kenali Bentuk & Bacaan Hiragana',
      subtitle: 'Mulai dari peta huruf, hafalan mnemonic, hingga latihan membaca kata.',
      accentColor: '#9e2431',
      order: 1,
      items: [
        {
          sectionKey: 'gojuon',
          stepNumber: 1,
          title: 'Tabel Gojūon & Dakuten',
          subtitle: 'Kenali 46 huruf dasar & dengarkan suaranya',
          materialNotes: 'Tabel interaktif 46 Hiragana dasar dan 25 Dakuten/Handakuten lengkap dengan audio pelafalan.',
          groups: ['Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W', 'N-', 'G', 'Z', 'D', 'B', 'P'],
          iconKey: 'grid',
          minUnlockedLevel: 1,
          order: 1,
        },
        {
          sectionKey: 'flashcards',
          stepNumber: 2,
          title: 'Flashcard & Mnemonic',
          subtitle: 'Hafalkan bentuk huruf dengan jembatan keledai',
          materialNotes: 'Kartu bolak-balik berbasis cerita visual (mnemonic) dan tips mengingat tiap karakter.',
          groups: ['Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W', 'N-'],
          iconKey: 'style',
          minUnlockedLevel: 1,
          order: 2,
        },
        {
          sectionKey: 'reading',
          stepNumber: 3,
          title: 'Membaca Hiragana',
          subtitle: 'Baca kata per suku kata, uji baca & suara',
          materialNotes: 'Latihan membaca kosakata, kalimat pendek dari database, dan pengecekan suara.',
          groups: [],
          iconKey: 'book',
          minUnlockedLevel: 1,
          order: 3,
        },
      ],
    },
    {
      id: 'unit-2',
      unitNumber: 2,
      jpTag: '第二単元 • MENULIS & DENGAR',
      title: 'Unit 2: Tulis Bentuk & Latih Pendengaran',
      subtitle: 'Latih goresan tangan, tebak tulisan dari romaji, dan kenali suara.',
      accentColor: '#b83b4a',
      kind: 'learn',
      sequentialLock: true,
      order: 2,
      items: [
        {
          sectionKey: 'writing',
          stepNumber: 4,
          title: 'Kanvas Menulis Hiragana',
          subtitle: 'Panduan urutan goresan & evaluasi otomatis',
          materialNotes: 'Kanvas gambar dengan animasi urutan goresan (stroke order) dan penilaian kemiripan.',
          groups: ['Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W', 'N-'],
          iconKey: 'pen',
          minUnlockedLevel: 1,
          order: 1,
        },
        {
          sectionKey: 'writing-quiz',
          stepNumber: 5,
          title: 'Game Menulis Hiragana',
          subtitle: 'Tampil romaji, tulis di kanvas sebelum waktu habis',
          materialNotes: 'Tantangan menulis cepat huruf Hiragana dari petunjuk romaji.',
          groups: ['Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W', 'N-'],
          iconKey: 'edit',
          minUnlockedLevel: 1,
          order: 2,
        },
        {
          sectionKey: 'listening',
          stepNumber: 6,
          title: 'Kuis Mendengar',
          subtitle: 'Dengar pelafalan Jepang & pilih huruf tepat',
          materialNotes: 'Latihan kepekaan telinga membedakan bunyi vokal, konsonan, dan bunyi mirip.',
          groups: [],
          iconKey: 'headphones',
          minUnlockedLevel: 1,
          order: 3,
        },
      ],
    },
    {
      id: 'unit-3',
      unitNumber: 3,
      jpTag: '第三単元 • JALUR LEVEL UTAMA',
      title: 'Unit 3: Jalur Level Utama',
      subtitle: 'Ujian bertahap dari tebak huruf, susun kata, hingga ketik romaji ke Hiragana.',
      accentColor: '#821c27',
      kind: 'learn',
      sequentialLock: true,
      order: 3,
      items: [
        {
          sectionKey: 'level1',
          stepNumber: 7,
          title: 'Level 1: Tebak Huruf',
          subtitle: 'Latihan bertahap semua stage dari Vokal hingga 46 huruf',
          materialNotes: 'Mengikuti daftar Stage Level 1 yang diatur di tab Level & Stage.',
          groups: ['Vokal', 'K', 'S', 'T', 'N', 'H', 'M', 'Y', 'R', 'W', 'N-'],
          iconKey: 'gamepad',
          minUnlockedLevel: 1,
          order: 1,
        },
        {
          sectionKey: 'level2',
          stepNumber: 8,
          title: 'Level 2: Susun Kata',
          subtitle: 'Rangkai potongan huruf Hiragana sesuai arti kata',
          materialNotes: 'Mengambil kosakata dari tabel HiraganaWord dan aturan dari GameLevel 2.',
          groups: [],
          iconKey: 'layers',
          minUnlockedLevel: 2,
          order: 2,
        },
        {
          sectionKey: 'level3',
          stepNumber: 9,
          title: 'Level 3: Tulis Kata',
          subtitle: 'Ketik romaji ke Hiragana sesuai terjemahan',
          materialNotes: 'Mengambil kosakata dari tabel HiraganaWord dan aturan dari GameLevel 3.',
          groups: [],
          iconKey: 'keyboard',
          minUnlockedLevel: 3,
          order: 3,
        },
      ],
    },
    {
      id: 'unit-4',
      unitNumber: 4,
      jpTag: '第四単元 • PENGUATAN & KOSAKATA',
      title: 'Unit 4: Game Refleks & Kosakata',
      subtitle: 'Asah kecepatan refleks, daya ingat SRS, dan penguasaan kosakata lewat game.',
      accentColor: '#005e5a',
      kind: 'game',
      sequentialLock: false,
      order: 4,
      items: [
        {
          sectionKey: 'matching',
          stepNumber: 10,
          title: 'Cocokkan Bentuk & Bacaan',
          subtitle: 'Pasangkan Hiragana dan romaji acak',
          materialNotes: 'Permainan mencocokkan kartu karakter dan membedakan huruf yang bentuknya mirip.',
          groups: [],
          iconKey: 'extension',
          minUnlockedLevel: 1,
          order: 1,
        },
        {
          sectionKey: 'shooter',
          stepNumber: 11,
          title: 'Game Galaxy',
          subtitle: 'Tembak meteor & planet Hiragana dengan romaji',
          materialNotes: 'Arcade refleks 4 sektor dengan Bos Meteor suku kata.',
          groups: [],
          iconKey: 'rocket',
          minUnlockedLevel: 1,
          order: 2,
        },
        {
          sectionKey: 'vocab-review',
          stepNumber: 12,
          title: 'Pengulangan Kosakata (SRS)',
          subtitle: 'Latih arti & pelafalan terjadwal',
          materialNotes: 'Sistem pengulangan berkala berbasis kosakata di tabel HiraganaWord.',
          groups: [],
          iconKey: 'schedule',
          minUnlockedLevel: 1,
          order: 3,
        },
        {
          sectionKey: 'kotoblade',
          stepNumber: 13,
          title: 'KotoBlade RPG (Tebas Monster)',
          subtitle: 'Timer 5 detik, Fever 2× & Peti Misteri',
          materialNotes: 'Pertarungan RPG mengikuti stage dinamis dari GameStage dengan sistem Fever & relik.',
          groups: [],
          iconKey: 'sword',
          minUnlockedLevel: 1,
          order: 4,
        },
      ],
    },
    {
      id: 'unit-5',
      unitNumber: 5,
      jpTag: '第五単元 • 濁音・半濁音',
      title: 'Unit 5: Dakuten & Handakuten',
      subtitle: 'Kuasai 25 huruf turunan (が–ぽ) dengan tanda ten-ten (゛) dan maru (゜).',
      guidebookText: 'Dakuten (゛) mengeraskan bunyi K→G, S→Z, T→D, H→B. Handakuten (゜) mengubah H→P.',
      accentColor: '#6d28d9',
      kind: 'learn',
      sequentialLock: true,
      order: 5,
      items: [
        {
          sectionKey: 'dakuten-chart',
          stepNumber: 14,
          title: 'Kenali 25 Huruf Dakuten & Handakuten',
          subtitle: 'Pelajari kelompok G, Z, D, B, dan P lengkap dengan mnemonic',
          materialNotes: 'Panduan lengkap 25 huruf Dakuten (が, ぎ, ぐ, げ, ご, ざ–ぞ, だ–ど, ば–ぼ) & Handakuten (ぱ–ぽ) lengkap dengan jembatan keledai.',
          groups: ['G', 'Z', 'D', 'B', 'P'],
          iconKey: 'grid',
          minUnlockedLevel: 1,
          order: 1,
        },
        {
          sectionKey: 'dakuten-write',
          stepNumber: 15,
          title: 'Latihan Goresan Dakuten & Handakuten',
          subtitle: 'Urutan goresan dasar + tanda ten-ten (゛) & maru (゜)',
          materialNotes: 'Tulis huruf dasar terlebih dahulu, lalu tambahkan dua titik ten-ten atau lingkaran maru di kanan atas.',
          groups: ['G', 'Z', 'D', 'B', 'P'],
          iconKey: 'pen',
          minUnlockedLevel: 1,
          order: 2,
        },
      ],
    },
  ]

  const defaultSections = [
    {
      id: 'section-1',
      sectionNumber: 1,
      title: 'Bagian 1: Fondasi Hiragana',
      subtitle: 'Kenali bentuk, bunyi, goresan tangan, dan pendengaran dasar.',
      accentColor: '#9e2431',
      order: 1,
    },
    {
      id: 'section-2',
      sectionNumber: 2,
      title: 'Bagian 2: Penguasaan & Game',
      subtitle: 'Ujian jalur level utama, refleks, SRS, dan RPG KotoBlade.',
      accentColor: '#005e5a',
      order: 2,
    },
  ]

  for (const sec of defaultSections) {
    await prisma.learningSection.upsert({
      where: { id: sec.id },
      update: sec,
      create: sec,
    })
  }

  let unitItemCount = 0
  for (const unit of defaultUnits) {
    const { items, ...unitData } = unit
    const sectionId =
      unitData.unitNumber <= 2 || unitData.unitNumber === 5 ? 'section-1' : 'section-2'
    await prisma.learningUnit.upsert({
      where: { id: unitData.id },
      update: { ...unitData, sectionId },
      create: { ...unitData, sectionId },
    })
    for (const item of items) {
      await prisma.learningUnitItem.upsert({
        where: { sectionKey: item.sectionKey },
        update: {
          unitId: unitData.id,
          stepNumber: item.stepNumber,
          title: item.title,
          subtitle: item.subtitle,
          materialNotes: item.materialNotes,
          groups: item.groups,
          iconKey: item.iconKey,
          minUnlockedLevel: item.minUnlockedLevel,
          order: item.order,
        },
        create: {
          unitId: unitData.id,
          totalParts: 4,
          partLabels: ['Kenali', 'Latih', 'Ulang', 'Ujian'],
          ...item,
        },
      })
      unitItemCount += 1
    }
  }

  console.log(
    `Seeding selesai: ${HIRAGANA_CHARS.length} huruf dasar, ${DAKUTEN_CHARS.length} dakuten, ${HIRAGANA_WORDS.length} kata, ${LEVEL1_STAGES.length} tahap Level 1, ${Object.keys(LEVEL_CONFIG).length} level, ${defaultSentences.length} kalimat baca, ${defaultUnits.length} unit (${unitItemCount} materi), dan konfigurasi donasi.`,
  )
}

main()
  .catch((err) => {
    console.error('Gagal seeding database:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
