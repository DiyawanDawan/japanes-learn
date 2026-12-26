-- Idempotent Seed: Bahasa Inggris (lang-en) — Level A1 Learning Path Tree
-- Straight Duolingo Hierarchy:
--   languages (lang-en) -> language_levels (level-en-a1) -> curriculum_units (3) ->
--   unit_sections (10: 4 + 3 + 3) -> section_topics (22: 10 + 6 + 6) -> topic_materials (73: 35 + 18 + 20)
-- Safe to re-run multiple times without creating duplicates.

BEGIN;

-- 1. Ensure language and level A1 exist + set vibrant theme_color on the 3 official Units
INSERT INTO "languages" ("id", "code", "name", "native_name", "flag_emoji", "tts_locale", "is_active", "sort_order", "updated_at")
VALUES ('lang-en', 'en', 'Bahasa Inggris', 'English', '🇺🇸', 'en-US', true, 2, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "language_levels" (
  "id", "language_id", "code", "name", "description", "standard_label",
  "accent_color", "sequential_lock", "require_exam", "sort_order", "is_active", "updated_at"
)
VALUES (
  'level-en-a1', 'lang-en', 'A1', 'CEFR A1 - Pemula',
  'Salam, perkenalan diri, angka, waktu, dan rutinitas sehari-hari.', 'CEFR',
  '#7d061d', true, true, 1, true, CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "curriculum_units" (
  "id", "level_id", "language_id", "unit_number", "title", "description",
  "guidebook_text", "accent_color", "theme_color", "sequential_lock", "sort_order", "is_active", "updated_at"
)
VALUES
  (
    'cu-en-a1-greetings', 'level-en-a1', 'lang-en', 1,
    'Unit 1: Greetings & Introductions', 'Salam & Perkenalan',
    'Pelajari sapaan harian, perkenalan formal & santai, info diri, dan dialog berkenalan.',
    '#7d061d', '#7d061d', true, 1, true, CURRENT_TIMESTAMP
  ),
  (
    'cu-en-a1-numbers', 'level-en-a1', 'lang-en', 2,
    'Unit 2: Numbers & Time', 'Angka & Waktu',
    'Pelajari angka 1–100, menanyakan & menyebut jam, AM vs PM, hari, dan jadwal.',
    '#004441', '#004441', true, 2, true, CURRENT_TIMESTAMP
  ),
  (
    'cu-en-a1-routines', 'level-en-a1', 'lang-en', 3,
    'Unit 3: Daily Routines', 'Aktivitas Sehari-hari',
    'Pelajari rutinitas pagi & malam, kalimat Simple Present positif/tanya/negatif, serta cerita pendek.',
    '#6d28d9', '#6d28d9', true, 3, true, CURRENT_TIMESTAMP
  )
ON CONFLICT ("id") DO UPDATE SET
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "guidebook_text" = EXCLUDED."guidebook_text",
  "accent_color" = EXCLUDED."accent_color",
  "theme_color" = EXCLUDED."theme_color",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;

-- 2. unit_sections (Bagian = 1 Node Peta Belajar): 4 + 3 + 3 = 10 Bagian
INSERT INTO "unit_sections" (
  "id", "unit_id", "language_id", "title", "description", "node_type",
  "xp_reward", "sequential_lock", "sort_order", "is_active", "updated_at"
)
VALUES
  -- Unit 1: Greetings & Introductions (4 Bagian)
  ('sec-en-a1-u1-1', 'cu-en-a1-greetings', 'lang-en', 'Sapaan & Salam Harian',      'Sapaan waktu, kabar, dan salam sopan',       'star',      25, true, 1, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u1-2', 'cu-en-a1-greetings', 'lang-en', 'Perkenalan Diri',            'Perkenalan formal maupun santai',             'book',      25, true, 2, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u1-3', 'cu-en-a1-greetings', 'lang-en', 'Info Diri',                  'Asal negara, pekerjaan, dan hobi',            'headphone', 25, true, 3, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u1-4', 'cu-en-a1-greetings', 'lang-en', 'Percakapan & Ulasan',        'Dialog pertama bertemu dan ulasan Unit 1',    'star',      30, true, 4, true, CURRENT_TIMESTAMP),

  -- Unit 2: Numbers & Time (3 Bagian)
  ('sec-en-a1-u2-1', 'cu-en-a1-numbers',   'lang-en', 'Angka Dasar',                'Angka 1–10 dan puluhan/belasan',              'star',      25, true, 1, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u2-2', 'cu-en-a1-numbers',   'lang-en', 'Menyebut & Menanyakan Jam',  'Jam bulat, setengah, dan AM vs PM',           'headphone', 25, true, 2, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u2-3', 'cu-en-a1-numbers',   'lang-en', 'Hari & Jadwal (Review Unit 2)', 'Nama hari dan dialog jadwal',              'star',      30, true, 3, true, CURRENT_TIMESTAMP),

  -- Unit 3: Daily Routines (3 Bagian)
  ('sec-en-a1-u3-1', 'cu-en-a1-routines',  'lang-en', 'Aktivitas Pagi & Malam',     'Rutinitas pagi hingga tidur malam',           'star',      25, true, 1, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u3-2', 'cu-en-a1-routines',  'lang-en', 'Kalimat Kebiasaan',          'Simple Present positif, tanya & negatif',     'book',      25, true, 2, true, CURRENT_TIMESTAMP),
  ('sec-en-a1-u3-3', 'cu-en-a1-routines',  'lang-en', 'Cerita & Ulasan Unit 3',     'Cerita "My Day" dan Boss Fight Unit 3',       'star',      35, true, 3, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "unit_id" = EXCLUDED."unit_id",
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "node_type" = EXCLUDED."node_type",
  "xp_reward" = EXCLUDED."xp_reward",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;

-- 3. section_topics (Pembahasan = 1 Segmen Ring): 10 + 6 + 6 = 22 Pembahasan
INSERT INTO "section_topics" (
  "id", "section_id", "language_id", "title", "subtitle", "exercise_types",
  "xp_reward", "sort_order", "is_active", "updated_at"
)
VALUES
  -- Unit 1 -> Bagian 1 (3)
  ('top-en-a1-u1-1-1', 'sec-en-a1-u1-1', 'lang-en', 'Sapaan Waktu',                    'Pagi, siang, sore, dan malam',        ARRAY['audio_card', 'match_pairs', 'multiple_choice', 'word_bank']::TEXT[], 20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u1-1-2', 'sec-en-a1-u1-1', 'lang-en', 'Sapaan Umum & Kabar',             'Menyapa dan menanyakan kabar',        ARRAY['match_pairs', 'word_bank', 'multiple_choice']::TEXT[],               20, 2, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u1-1-3', 'sec-en-a1-u1-1', 'lang-en', 'Salam Berpisah & Sopan Santun',   'Berpisah, terima kasih, dan maaf',    ARRAY['listening', 'word_bank']::TEXT[],                      20, 3, true, CURRENT_TIMESTAMP),
  -- Unit 1 -> Bagian 2 (2)
  ('top-en-a1-u1-2-1', 'sec-en-a1-u1-2', 'lang-en', 'Perkenalan Formal / Sopan',       'Situasi resmi dan profesional',       ARRAY['word_bank', 'multiple_choice']::TEXT[],                20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u1-2-2', 'sec-en-a1-u1-2', 'lang-en', 'Perkenalan Santai (Ke Teman)',    'Perkenalan akrab sehari-hari',        ARRAY['word_bank', 'listening']::TEXT[],                      20, 2, true, CURRENT_TIMESTAMP),
  -- Unit 1 -> Bagian 3 (3)
  ('top-en-a1-u1-3-1', 'sec-en-a1-u1-3', 'lang-en', 'Asal Negara & Kota',              'Menyebut asal dan tempat tinggal',    ARRAY['fill_blank', 'word_bank', 'multiple_choice']::TEXT[],              20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u1-3-2', 'sec-en-a1-u1-3', 'lang-en', 'Pekerjaan & Status',              'Menjelaskan profesi atau pelajar',    ARRAY['multiple_choice', 'word_bank']::TEXT[],                20, 2, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u1-3-3', 'sec-en-a1-u1-3', 'lang-en', 'Hobi & Kesukaan',                 'Membicarakan minat dan hobi',         ARRAY['word_bank', 'listening']::TEXT[],                      20, 3, true, CURRENT_TIMESTAMP),
  -- Unit 1 -> Bagian 4 (2)
  ('top-en-a1-u1-4-1', 'sec-en-a1-u1-4', 'lang-en', 'Dialog Pertama Kali Bertemu',     'Simulasi percakapan perkenalan',      ARRAY['listening', 'word_bank']::TEXT[],                      25, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u1-4-2', 'sec-en-a1-u1-4', 'lang-en', 'Kosakata Tambahan',               'Review kosakata penting Unit 1',      ARRAY['review_quiz']::TEXT[],                                 30, 2, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> Bagian 1 (2)
  ('top-en-a1-u2-1-1', 'sec-en-a1-u2-1', 'lang-en', 'Angka 1–10',                      'Mengenal angka dasar satu-sepuluh',   ARRAY['audio_card', 'match_pairs', 'multiple_choice']::TEXT[],              20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u2-1-2', 'sec-en-a1-u2-1', 'lang-en', 'Angka Puluhan & Belasan',         '11–13, puluhan, hingga 100',          ARRAY['listening', 'word_bank']::TEXT[],                      20, 2, true, CURRENT_TIMESTAMP),
  -- Unit 2 -> Bagian 2 (2)
  ('top-en-a1-u2-2-1', 'sec-en-a1-u2-2', 'lang-en', 'Jam Bulat & Setengah',            'o''clock dan half past',              ARRAY['listening', 'multiple_choice']::TEXT[],                20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u2-2-2', 'sec-en-a1-u2-2', 'lang-en', 'AM vs PM',                        'Membedakan pagi dan malam',           ARRAY['word_bank', 'multiple_choice']::TEXT[],                20, 2, true, CURRENT_TIMESTAMP),
  -- Unit 2 -> Bagian 3 (2)
  ('top-en-a1-u2-3-1', 'sec-en-a1-u2-3', 'lang-en', 'Nama Hari',                       'Senin sampai Minggu & akhir pekan',   ARRAY['word_bank', 'multiple_choice']::TEXT[],                20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u2-3-2', 'sec-en-a1-u2-3', 'lang-en', 'Dialog Menanyakan Jadwal',        'Percakapan jadwal rapat & review',    ARRAY['listening', 'review_quiz']::TEXT[],                    30, 2, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> Bagian 1 (2)
  ('top-en-a1-u3-1-1', 'sec-en-a1-u3-1', 'lang-en', 'Rutinitas Pagi',                  'Aktivitas dari bangun sampai sarapan',ARRAY['audio_card', 'match_pairs', 'multiple_choice']::TEXT[],              20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u3-1-2', 'sec-en-a1-u3-1', 'lang-en', 'Rutinitas Sore & Malam',          'Pulang, makan malam, hingga tidur',   ARRAY['word_bank', 'listening']::TEXT[],                      20, 2, true, CURRENT_TIMESTAMP),
  -- Unit 3 -> Bagian 2 (2)
  ('top-en-a1-u3-2-1', 'sec-en-a1-u3-2', 'lang-en', 'Kalimat Positif (Simple Present)', 'Pola kebiasaan sehari-hari',          ARRAY['fill_blank', 'word_bank', 'multiple_choice']::TEXT[],              20, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u3-2-2', 'sec-en-a1-u3-2', 'lang-en', 'Kalimat Tanya & Negatif',         'Pola Do/Does dan don''t',             ARRAY['fill_blank', 'word_bank', 'listening']::TEXT[],                    20, 2, true, CURRENT_TIMESTAMP),
  -- Unit 3 -> Bagian 3 (2)
  ('top-en-a1-u3-3-1', 'sec-en-a1-u3-3', 'lang-en', 'Cerita Singkat "My Day"',         'Membaca & mendengar alur seharian',   ARRAY['listening', 'word_bank']::TEXT[],                      25, 1, true, CURRENT_TIMESTAMP),
  ('top-en-a1-u3-3-2', 'sec-en-a1-u3-3', 'lang-en', 'Review Gabungan (Boss Fight)',    'Kata keterangan frekuensi & kuis',    ARRAY['review_quiz']::TEXT[],                                 35, 2, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "section_id" = EXCLUDED."section_id",
  "title" = EXCLUDED."title",
  "subtitle" = EXCLUDED."subtitle",
  "exercise_types" = EXCLUDED."exercise_types",
  "xp_reward" = EXCLUDED."xp_reward",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;

-- 4. topic_materials (Banyak Materi per Pembahasan): 35 + 18 + 20 = 73 Materi
INSERT INTO "topic_materials" (
  "id", "topic_id", "language_id", "expression", "reading", "meaning",
  "example_note", "audio_text", "sort_order", "is_active", "updated_at"
)
VALUES
  -- Unit 1 -> 1.1 Sapaan Waktu (4)
  ('tm-en-u1-1-1-1', 'top-en-a1-u1-1-1', 'lang-en', 'Good morning',   NULL, 'Selamat pagi',          'sebelum jam 12 siang', 'Good morning',   1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-1-2', 'top-en-a1-u1-1-1', 'lang-en', 'Good afternoon', NULL, 'Selamat siang / sore',  NULL,                   'Good afternoon', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-1-3', 'top-en-a1-u1-1-1', 'lang-en', 'Good evening',   NULL, 'Selamat malam',         'saat bertemu',         'Good evening',   3, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-1-4', 'top-en-a1-u1-1-1', 'lang-en', 'Good night',     NULL, 'Selamat malam / tidur', 'saat berpisah',        'Good night',     4, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 1.2 Sapaan Umum & Kabar (4)
  ('tm-en-u1-1-2-1', 'top-en-a1-u1-1-2', 'lang-en', 'Hello / Hi',        NULL, 'Halo / Hai',              NULL, 'Hello. Hi.',         1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-2-2', 'top-en-a1-u1-1-2', 'lang-en', 'How are you?',      NULL, 'Apa kabar?',              NULL, 'How are you?',       2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-2-3', 'top-en-a1-u1-1-2', 'lang-en', 'I''m good, thanks!',NULL, 'Aku baik, terima kasih!', NULL, 'I''m good, thanks!', 3, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-2-4', 'top-en-a1-u1-1-2', 'lang-en', 'And you?',          NULL, 'Dan kamu?',               NULL, 'And you?',           4, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 1.3 Salam Berpisah & Sopan Santun (4)
  ('tm-en-u1-1-3-1', 'top-en-a1-u1-1-3', 'lang-en', 'Goodbye / Bye',       NULL, 'Selamat tinggal / Dadah', NULL, 'Goodbye. Bye.',       1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-3-2', 'top-en-a1-u1-1-3', 'lang-en', 'See you tomorrow',    NULL, 'Sampai jumpa besok',      NULL, 'See you tomorrow',    2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-3-3', 'top-en-a1-u1-1-3', 'lang-en', 'Thank you very much', NULL, 'Terima kasih banyak',     NULL, 'Thank you very much', 3, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-1-3-4', 'top-en-a1-u1-1-3', 'lang-en', 'Excuse me / Sorry',   NULL, 'Permisi / Maaf',          NULL, 'Excuse me. Sorry.',   4, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 2.1 Perkenalan Formal / Sopan (3)
  ('tm-en-u1-2-1-1', 'top-en-a1-u1-2-1', 'lang-en', 'Allow me to introduce myself', NULL, 'Izinkan saya memperkenalkan diri', NULL, 'Allow me to introduce myself', 1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-2-1-2', 'top-en-a1-u1-2-1', 'lang-en', 'My name is [Nama]',            NULL, 'Nama saya [Nama]',                  'Ganti [Nama] dengan nama Anda.', 'My name is Alex', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-2-1-3', 'top-en-a1-u1-2-1', 'lang-en', 'It is a pleasure to meet you', NULL, 'Senang sekali bertemu Anda',        NULL, 'It is a pleasure to meet you', 3, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 2.2 Perkenalan Santai (Ke Teman) (3)
  ('tm-en-u1-2-2-1', 'top-en-a1-u1-2-2', 'lang-en', 'Hi, I''m [Nama]',               NULL, 'Hai, aku [Nama]',                        'Contoh: Hi, I''m Awan', 'Hi, I''m Awan', 1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-2-2-2', 'top-en-a1-u1-2-2', 'lang-en', 'You can call me [Panggilan]',   NULL, 'Kamu bisa panggil aku [Panggilan]',      'Contoh: You can call me Sarah', 'You can call me Sarah', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-2-2-3', 'top-en-a1-u1-2-2', 'lang-en', 'Nice to meet you!',             NULL, 'Senang bertemu denganmu!',               NULL, 'Nice to meet you!', 3, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 3.1 Asal Negara & Kota (3)
  ('tm-en-u1-3-1-1', 'top-en-a1-u1-3-1', 'lang-en', 'Where are you from?',  NULL, 'Kamu berasal dari mana?',    NULL, 'Where are you from?',  1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-3-1-2', 'top-en-a1-u1-3-1', 'lang-en', 'I am from Indonesia',  NULL, 'Saya berasal dari Indonesia',NULL, 'I am from Indonesia',  2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-3-1-3', 'top-en-a1-u1-3-1', 'lang-en', 'I live in Bali',       NULL, 'Saya tinggal di Bali',       NULL, 'I live in Bali',       3, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 3.2 Pekerjaan & Status (3)
  ('tm-en-u1-3-2-1', 'top-en-a1-u1-3-2', 'lang-en', 'What do you do?',       NULL, 'Apa pekerjaanmu?',             NULL, 'What do you do?',       1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-3-2-2', 'top-en-a1-u1-3-2', 'lang-en', 'I am a student',        NULL, 'Saya seorang pelajar',         NULL, 'I am a student',        2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-3-2-3', 'top-en-a1-u1-3-2', 'lang-en', 'I work as a developer', NULL, 'Saya bekerja sebagai developer',NULL, 'I work as a developer', 3, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 3.3 Hobi & Kesukaan (3)
  ('tm-en-u1-3-3-1', 'top-en-a1-u1-3-3', 'lang-en', 'What is your hobby?',  NULL, 'Apa hobimu?',             NULL, 'What is your hobby?',  1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-3-3-2', 'top-en-a1-u1-3-3', 'lang-en', 'I like playing games', NULL, 'Saya suka bermain game',  NULL, 'I like playing games', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-3-3-3', 'top-en-a1-u1-3-3', 'lang-en', 'I love traveling',     NULL, 'Saya suka jalan-jalan',   NULL, 'I love traveling',     3, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 4.1 Dialog Pertama Kali Bertemu (4)
  ('tm-en-u1-4-1-1', 'top-en-a1-u1-4-1', 'lang-en', 'A: Hi! My name is Awan. What''s your name?',        NULL, 'A: Hai! Nama saya Awan. Siapa namamu?',                         'Pembuka dialog', 'Hi! My name is Awan. What''s your name?',        1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-4-1-2', 'top-en-a1-u1-4-1', 'lang-en', 'B: Hello Awan, I''m Sarah. Nice to meet you!',    NULL, 'B: Halo Awan, aku Sarah. Senang bertemu denganmu!',             'Balasan ramah',  'Hello Awan, I''m Sarah. Nice to meet you!',    2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-4-1-3', 'top-en-a1-u1-4-1', 'lang-en', 'A: Nice to meet you too. Where are you from?',    NULL, 'A: Senang bertemu denganmu juga. Kamu berasal dari mana?',      NULL,             'Nice to meet you too. Where are you from?',    3, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-4-1-4', 'top-en-a1-u1-4-1', 'lang-en', 'B: I''m from London, and I live in Bali now.',    NULL, 'B: Aku berasal dari London, dan sekarang aku tinggal di Bali.', NULL,             'I''m from London, and I live in Bali now.',    4, true, CURRENT_TIMESTAMP),

  -- Unit 1 -> 4.2 Kosakata Tambahan (4)
  ('tm-en-u1-4-2-1', 'top-en-a1-u1-4-2', 'lang-en', 'Friend',  NULL, 'Teman',  NULL, 'Friend',  1, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-4-2-2', 'top-en-a1-u1-4-2', 'lang-en', 'Teacher', NULL, 'Guru',   NULL, 'Teacher', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-4-2-3', 'top-en-a1-u1-4-2', 'lang-en', 'Name',    NULL, 'Nama',   NULL, 'Name',    3, true, CURRENT_TIMESTAMP),
  ('tm-en-u1-4-2-4', 'top-en-a1-u1-4-2', 'lang-en', 'Country', NULL, 'Negara', NULL, 'Country', 4, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> 1.1 Angka 1–10 (3)
  ('tm-en-u2-1-1-1', 'top-en-a1-u2-1-1', 'lang-en', 'One, two, three',          NULL, 'Satu, dua, tiga',         '1–3',  'One, two, three',          1, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-1-1-2', 'top-en-a1-u2-1-1', 'lang-en', 'Four, five, six',          NULL, 'Empat, lima, enam',       '4–6',  'Four, five, six',          2, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-1-1-3', 'top-en-a1-u2-1-1', 'lang-en', 'Seven, eight, nine, ten',  NULL, 'Tujuh sampai sepuluh',    '7–10', 'Seven, eight, nine, ten',  3, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> 1.2 Angka Puluhan & Belasan (3)
  ('tm-en-u2-1-2-1', 'top-en-a1-u2-1-2', 'lang-en', 'Eleven, twelve, thirteen', NULL, 'Sebelas, dua belas, tiga belas', '11–13', 'Eleven, twelve, thirteen', 1, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-1-2-2', 'top-en-a1-u2-1-2', 'lang-en', 'Twenty, thirty, forty',    NULL, 'Dua puluh, tiga puluh, empat puluh', NULL, 'Twenty, thirty, forty', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-1-2-3', 'top-en-a1-u2-1-2', 'lang-en', 'One hundred',              NULL, 'Seratus',                 '100',  'One hundred',              3, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> 2.1 Jam Bulat & Setengah (3)
  ('tm-en-u2-2-1-1', 'top-en-a1-u2-2-1', 'lang-en', 'What time is it?',       NULL, 'Jam berapa sekarang?',          NULL, 'What time is it?',       1, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-2-1-2', 'top-en-a1-u2-2-1', 'lang-en', 'It is three o''clock',   NULL, 'Sekarang jam 3 tepat',          NULL, 'It is three o''clock',   2, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-2-1-3', 'top-en-a1-u2-2-1', 'lang-en', 'It is half past three',  NULL, 'Sekarang jam 3 lewat 30 menit', NULL, 'It is half past three',  3, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> 2.2 AM vs PM (3)
  ('tm-en-u2-2-2-1', 'top-en-a1-u2-2-2', 'lang-en', '7 AM',                 NULL, 'Jam 7 pagi',   '00:00–11:59', 'Seven A M',            1, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-2-2-2', 'top-en-a1-u2-2-2', 'lang-en', '7 PM',                 NULL, 'Jam 7 malam',  '12:00–23:59', 'Seven P M',            2, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-2-2-3', 'top-en-a1-u2-2-2', 'lang-en', 'At noon / At midnight',NULL, 'Siang hari / Tengah malam', '12:00 / 00:00', 'At noon. At midnight.', 3, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> 3.1 Nama Hari (3)
  ('tm-en-u2-3-1-1', 'top-en-a1-u2-3-1', 'lang-en', 'Monday, Tuesday, Wednesday',    NULL, 'Senin, Selasa, Rabu',              NULL, 'Monday, Tuesday, Wednesday',   1, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-3-1-2', 'top-en-a1-u2-3-1', 'lang-en', 'Thursday, Friday',              NULL, 'Kamis, Jumat',                     NULL, 'Thursday, Friday',             2, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-3-1-3', 'top-en-a1-u2-3-1', 'lang-en', 'Saturday, Sunday (Weekend)',    NULL, 'Sabtu, Minggu (Akhir pekan)',      NULL, 'Saturday, Sunday, Weekend',    3, true, CURRENT_TIMESTAMP),

  -- Unit 2 -> 3.2 Dialog Menanyakan Jadwal (3)
  ('tm-en-u2-3-2-1', 'top-en-a1-u2-3-2', 'lang-en', 'A: What time is the meeting?',       NULL, 'A: Jam berapa rapatnya?',        NULL, 'What time is the meeting?',     1, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-3-2-2', 'top-en-a1-u2-3-2', 'lang-en', 'B: It is at ten AM on Monday',       NULL, 'B: Jam 10 pagi hari Senin',      NULL, 'It is at ten A M on Monday',    2, true, CURRENT_TIMESTAMP),
  ('tm-en-u2-3-2-3', 'top-en-a1-u2-3-2', 'lang-en', 'A: Great, see you then!',            NULL, 'A: Bagus, sampai jumpa nanti!',  NULL, 'Great, see you then!',          3, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> 1.1 Rutinitas Pagi (4)
  ('tm-en-u3-1-1-1', 'top-en-a1-u3-1-1', 'lang-en', 'Wake up',        NULL, 'Bangun tidur', NULL, 'Wake up',        1, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-1-1-2', 'top-en-a1-u3-1-1', 'lang-en', 'Take a shower',  NULL, 'Mandi',        NULL, 'Take a shower',  2, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-1-1-3', 'top-en-a1-u3-1-1', 'lang-en', 'Brush my teeth', NULL, 'Sikat gigi',   NULL, 'Brush my teeth', 3, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-1-1-4', 'top-en-a1-u3-1-1', 'lang-en', 'Have breakfast', NULL, 'Sarapan',      NULL, 'Have breakfast', 4, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> 1.2 Rutinitas Sore & Malam (4)
  ('tm-en-u3-1-2-1', 'top-en-a1-u3-1-2', 'lang-en', 'Go home',                  NULL, 'Pulang ke rumah',         NULL, 'Go home',                 1, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-1-2-2', 'top-en-a1-u3-1-2', 'lang-en', 'Have dinner',              NULL, 'Makan malam',             NULL, 'Have dinner',             2, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-1-2-3', 'top-en-a1-u3-1-2', 'lang-en', 'Watch TV / Read a book',   NULL, 'Nonton TV / Baca buku',   NULL, 'Watch TV. Read a book.',  3, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-1-2-4', 'top-en-a1-u3-1-2', 'lang-en', 'Go to bed',                NULL, 'Pergi tidur',             NULL, 'Go to bed',               4, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> 2.1 Kalimat Positif (Simple Present) (3)
  ('tm-en-u3-2-1-1', 'top-en-a1-u3-2-1', 'lang-en', 'I wake up at 6 AM',     NULL, 'Saya bangun jam 6 pagi',             NULL, 'I wake up at 6 A M',     1, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-2-1-2', 'top-en-a1-u3-2-1', 'lang-en', 'She goes to work',      NULL, 'Dia (perempuan) pergi bekerja',      NULL, 'She goes to work',       2, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-2-1-3', 'top-en-a1-u3-2-1', 'lang-en', 'We have lunch at noon', NULL, 'Kami makan siang jam 12',            NULL, 'We have lunch at noon',  3, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> 2.2 Kalimat Tanya & Negatif (3)
  ('tm-en-u3-2-2-1', 'top-en-a1-u3-2-2', 'lang-en', 'Do you like coffee?',    NULL, 'Apakah kamu suka kopi?',              NULL, 'Do you like coffee?',    1, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-2-2-2', 'top-en-a1-u3-2-2', 'lang-en', 'I don''t drink tea',     NULL, 'Saya tidak minum teh',                NULL, 'I don''t drink tea',     2, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-2-2-3', 'top-en-a1-u3-2-2', 'lang-en', 'Does he play football?', NULL, 'Apakah dia bermain sepak bola?',      NULL, 'Does he play football?', 3, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> 3.1 Cerita Singkat "My Day" (3)
  ('tm-en-u3-3-1-1', 'top-en-a1-u3-3-1', 'lang-en', 'I wake up at 6 AM and take a shower.',                     NULL, 'Saya bangun jam 6 pagi dan mandi.',                        'Bagian 1 cerita', 'I wake up at 6 A M and take a shower.', 1, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-3-1-2', 'top-en-a1-u3-3-1', 'lang-en', 'Then I have breakfast and go to work.',                    NULL, 'Lalu saya sarapan dan pergi bekerja.',                     'Bagian 2 cerita', 'Then I have breakfast and go to work.', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-3-1-3', 'top-en-a1-u3-3-1', 'lang-en', 'In the evening, I read a book and go to bed at 10 PM.',   NULL, 'Di malam hari, saya membaca buku dan tidur jam 10 malam.', 'Bagian 3 cerita', 'In the evening, I read a book and go to bed at 10 P M.', 3, true, CURRENT_TIMESTAMP),

  -- Unit 3 -> 3.2 Review Gabungan (Boss Fight) (3)
  ('tm-en-u3-3-2-1', 'top-en-a1-u3-3-2', 'lang-en', 'Every day',                   NULL, 'Setiap hari',                           NULL, 'Every day',                  1, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-3-2-2', 'top-en-a1-u3-3-2', 'lang-en', 'Always / Usually / Sometimes', NULL, 'Selalu / Biasanya / Kadang-kadang',     NULL, 'Always. Usually. Sometimes.', 2, true, CURRENT_TIMESTAMP),
  ('tm-en-u3-3-2-3', 'top-en-a1-u3-3-2', 'lang-en', 'Never',                       NULL, 'Tidak pernah',                          NULL, 'Never',                      3, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "topic_id" = EXCLUDED."topic_id",
  "expression" = EXCLUDED."expression",
  "reading" = EXCLUDED."reading",
  "meaning" = EXCLUDED."meaning",
  "example_note" = EXCLUDED."example_note",
  "audio_text" = EXCLUDED."audio_text",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;

COMMIT;
