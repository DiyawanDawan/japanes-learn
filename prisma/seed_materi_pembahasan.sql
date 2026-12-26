-- Idempotent Seed: Materi Utama & Pembahasan (1-to-Many)
-- Safe to re-run multiple times (ON CONFLICT ... DO UPDATE).
-- Preserves all existing legacy Japanese (cu-unit-1..5 / unit-1..5) and English data.
-- Coverage:
--   EN A1 (level-en-a1): 3 Units, 6 Materi Utama, 19 Pembahasan
--   JA N5 (level-ja-n5): 3 Units, 6 Materi Utama, 23 Pembahasan
--   Total: 6 Units, 12 Materi Utama, 42 Pembahasan

BEGIN;

-- 1. Ensure language rows exist (defensive, never overwrites existing config)
INSERT INTO "languages" ("id", "code", "name", "native_name", "flag_emoji", "tts_locale", "is_active", "sort_order", "updated_at")
VALUES
  ('lang-ja', 'ja', 'Bahasa Jepang', '日本語', '🇯🇵', 'ja-JP', true, 1, CURRENT_TIMESTAMP),
  ('lang-en', 'en', 'Bahasa Inggris', 'English', '🇺🇸', 'en-US', true, 2, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- 2. Ensure target levels exist (defensive)
INSERT INTO "language_levels" (
  "id", "language_id", "code", "name", "description", "standard_label",
  "accent_color", "sequential_lock", "require_exam", "sort_order", "is_active", "updated_at"
)
VALUES
  ('level-en-a1', 'lang-en', 'A1', 'CEFR A1 - Dasar', 'Pengenalan salam, angka, waktu, dan aktivitas sehari-hari.', 'CEFR', '#7d061d', true, true, 1, true, CURRENT_TIMESTAMP),
  ('level-ja-n5', 'lang-ja', 'N5', 'JLPT N5 - Pemula', 'Dasar bahasa Jepang: salam, hiragana, angka, dan waktu.', 'JLPT', '#7d061d', true, true, 1, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- 3. Backing LearningUnit rows (unitNumber 11..13 so zero collision with existing unit 1..5)
INSERT INTO "LearningUnit" (
  "id", "languageId", "sectionId", "unitNumber", "jpTag", "title", "subtitle",
  "guidebookText", "accentColor", "kind", "sequentialLock", "isActive", "order", "updatedAt"
)
VALUES
  ('en-unit-a1-greetings', 'lang-en', NULL, 11, 'A1 • U1', 'Greetings & Introductions', 'Salam & Perkenalan', 'Pelajari sapaan sehari-hari dan cara memperkenalkan diri dalam Bahasa Inggris dasar.', '#7d061d', 'learn', true, true, 11, CURRENT_TIMESTAMP),
  ('en-unit-a1-numbers', 'lang-en', NULL, 12, 'A1 • U2', 'Numbers & Time', 'Angka & Waktu', 'Pelajari angka 1–10 dan cara menanyakan serta menyebut jam.', '#9e2431', 'learn', true, true, 12, CURRENT_TIMESTAMP),
  ('en-unit-a1-routines', 'lang-en', NULL, 13, 'A1 • U3', 'Daily Routines', 'Aktivitas Sehari-hari', 'Pelajari kosakata aktivitas pagi dan pola kalimat sederhana (Simple Present).', '#004d4b', 'learn', true, true, 13, CURRENT_TIMESTAMP),
  ('ja-unit-n5-salam', 'lang-ja', NULL, 11, 'N5 • U1', 'Kenalan & Salam Dasar', 'Ungkapan salam harian dan perkenalan diri', 'Pelajari salam sopan sehari-hari dan jikoshoukai (perkenalan diri).', '#7d061d', 'learn', true, true, 11, CURRENT_TIMESTAMP),
  ('ja-unit-n5-hiragana', 'lang-ja', NULL, 12, 'N5 • U2', 'Huruf Hiragana Dasar', 'Vokal baris A dan konsonan baris Ka', 'Kenali bunyi dan contoh kata untuk huruf hiragana baris A dan Ka.', '#9e2431', 'learn', true, true, 12, CURRENT_TIMESTAMP),
  ('ja-unit-n5-angka', 'lang-ja', NULL, 13, 'N5 • U3', 'Angka & Waktu Sehari-hari', 'Angka 1–10 dan cara menyebut jam', 'Pelajari cara menghitung 1–10 serta menanyakan dan menyebut waktu.', '#004d4b', 'learn', true, true, 13, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "title" = EXCLUDED."title",
  "subtitle" = EXCLUDED."subtitle",
  "guidebookText" = EXCLUDED."guidebookText",
  "accentColor" = EXCLUDED."accentColor",
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP;

-- 4. CurriculumUnit rows (keep existing cu-unit-1..5 intact, place new thematic JA units at sort_order 1..3)
INSERT INTO "curriculum_units" (
  "id", "level_id", "language_id", "legacy_unit_id", "unit_number", "title", "description",
  "guidebook_text", "accent_color", "sequential_lock", "sort_order", "is_active", "updated_at"
)
VALUES
  ('cu-en-a1-greetings', 'level-en-a1', 'lang-en', 'en-unit-a1-greetings', 1, 'Unit 1: Greetings & Introductions', 'Salam & Perkenalan', 'Pelajari sapaan sehari-hari dan cara memperkenalkan diri dalam Bahasa Inggris dasar.', '#7d061d', true, 1, true, CURRENT_TIMESTAMP),
  ('cu-en-a1-numbers',   'level-en-a1', 'lang-en', 'en-unit-a1-numbers',   2, 'Unit 2: Numbers & Time',            'Angka & Waktu',      'Pelajari angka 1–10 dan cara menanyakan serta menyebut jam.', '#9e2431', true, 2, true, CURRENT_TIMESTAMP),
  ('cu-en-a1-routines',  'level-en-a1', 'lang-en', 'en-unit-a1-routines',  3, 'Unit 3: Daily Routines',            'Aktivitas Sehari-hari', 'Pelajari kosakata aktivitas pagi dan pola kalimat sederhana (Simple Present).', '#004d4b', true, 3, true, CURRENT_TIMESTAMP),
  ('cu-ja-n5-salam',     'level-ja-n5', 'lang-ja', 'ja-unit-n5-salam',     1, 'Unit 1: Kenalan & Salam Dasar',     'Salam harian dan perkenalan diri (Jikoshoukai)', 'Pelajari salam sopan sehari-hari dan cara memperkenalkan diri dalam bahasa Jepang.', '#7d061d', true, 1, true, CURRENT_TIMESTAMP),
  ('cu-ja-n5-hiragana',  'level-ja-n5', 'lang-ja', 'ja-unit-n5-hiragana',  2, 'Unit 2: Huruf Hiragana Dasar',      'Vokal dasar (Baris A) & konsonan K (Baris Ka)', 'Pelajari bunyi dan contoh kata dasar untuk huruf hiragana baris A dan Ka.', '#9e2431', true, 2, true, CURRENT_TIMESTAMP),
  ('cu-ja-n5-angka',     'level-ja-n5', 'lang-ja', 'ja-unit-n5-angka',     3, 'Unit 3: Angka & Waktu Sehari-hari', 'Angka 1–10 dan menyebut jam', 'Pelajari angka 1–10 serta ungkapan menanyakan dan menyebut jam.', '#004d4b', true, 3, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "level_id" = EXCLUDED."level_id",
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "guidebook_text" = EXCLUDED."guidebook_text",
  "accent_color" = EXCLUDED."accent_color",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;

-- Push legacy JA N5 game/kana units safely after the 3 thematic units (zero data deleted)
UPDATE "curriculum_units" SET "sort_order" = 4 WHERE "id" = 'cu-unit-1' AND "sort_order" < 4;
UPDATE "curriculum_units" SET "sort_order" = 5 WHERE "id" = 'cu-unit-2' AND "sort_order" < 5;
UPDATE "curriculum_units" SET "sort_order" = 6 WHERE "id" = 'cu-unit-3' AND "sort_order" < 6;
UPDATE "curriculum_units" SET "sort_order" = 7 WHERE "id" = 'cu-unit-4' AND "sort_order" < 7;
UPDATE "curriculum_units" SET "sort_order" = 8 WHERE "id" = 'cu-unit-5' AND "sort_order" < 8;

-- 5. Materi Utama rows (LearningUnitItem) — 6 EN + 6 JA = 12
INSERT INTO "LearningUnitItem" (
  "id", "languageId", "unitId", "level_id", "curriculum_unit_id",
  "sectionKey", "stepNumber", "title", "subtitle", "materialNotes",
  "contentType", "contentTypes", "scripts", "groups", "wordCategories", "wordIds",
  "sentenceLevels", "sentenceIds", "iconKey", "minUnlockedLevel", "xpReward",
  "totalParts", "partLabels", "isActive", "order", "updatedAt"
)
VALUES
  -- EN A1
  ('mat-en-a1-1-1', 'lang-en', 'en-unit-a1-greetings', 'level-en-a1', 'cu-en-a1-greetings',
   'en-a1-u1-greetings', 1, 'Everyday Greetings', 'Sapaan Sehari-hari',
   'Sapaan dasar yang dipakai sepanjang hari dalam situasi santai maupun sopan.',
   'words', ARRAY['words', 'meaning']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'book', 1, 20, 4, ARRAY['Pembahasan']::TEXT[], true, 1, CURRENT_TIMESTAMP),
  ('mat-en-a1-1-2', 'lang-en', 'en-unit-a1-greetings', 'level-en-a1', 'cu-en-a1-greetings',
   'en-a1-u1-introducing', 2, 'Introducing Yourself', 'Memperkenalkan Diri',
   'Kalimat dasar untuk menyebutkan nama, asal negara, dan salam kenal.',
   'words', ARRAY['words', 'sentences']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'style', 1, 20, 3, ARRAY['Pembahasan']::TEXT[], true, 2, CURRENT_TIMESTAMP),
  ('mat-en-a1-2-1', 'lang-en', 'en-unit-a1-numbers', 'level-en-a1', 'cu-en-a1-numbers',
   'en-a1-u2-numbers', 3, 'Numbers 1–10', 'Angka Dasar',
   'Pengenalan pelafalan dan pengelompokan angka 1 sampai 10.',
   'words', ARRAY['words', 'meaning']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'grid', 1, 20, 3, ARRAY['Pembahasan']::TEXT[], true, 1, CURRENT_TIMESTAMP),
  ('mat-en-a1-2-2', 'lang-en', 'en-unit-a1-numbers', 'level-en-a1', 'cu-en-a1-numbers',
   'en-a1-u2-time', 4, 'Telling the Time', 'Menyebut Jam',
   'Ungkapan praktis untuk menanyakan dan menyebutkan jam tepat maupun setengah.',
   'sentences', ARRAY['sentences', 'meaning']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'schedule', 1, 20, 3, ARRAY['Pembahasan']::TEXT[], true, 2, CURRENT_TIMESTAMP),
  ('mat-en-a1-3-1', 'lang-en', 'en-unit-a1-routines', 'level-en-a1', 'cu-en-a1-routines',
   'en-a1-u3-morning', 5, 'Morning Activities', 'Aktivitas Pagi',
   'Kosakata aktivitas rutin di pagi hari.',
   'words', ARRAY['words', 'meaning']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'book', 1, 20, 3, ARRAY['Pembahasan']::TEXT[], true, 1, CURRENT_TIMESTAMP),
  ('mat-en-a1-3-2', 'lang-en', 'en-unit-a1-routines', 'level-en-a1', 'cu-en-a1-routines',
   'en-a1-u3-present', 6, 'Simple Present Sentences', 'Kalimat Sederhana',
   'Contoh kalimat positif dan tanya untuk kebiasaan sehari-hari.',
   'sentences', ARRAY['sentences', 'arrange']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'layers', 1, 25, 3, ARRAY['Pembahasan']::TEXT[], true, 2, CURRENT_TIMESTAMP),

  -- JA N5
  ('mat-ja-n5-1-1', 'lang-ja', 'ja-unit-n5-salam', 'level-ja-n5', 'cu-ja-n5-salam',
   'ja-n5-u1-salam', 1, 'Ungkapan Salam Harian', 'Salam sopan pagi, siang, malam & terima kasih',
   'Ungkapan dasar yang paling sering digunakan dalam percakapan sehari-hari di Jepang.',
   'words', ARRAY['words', 'meaning']::TEXT[], ARRAY['hiragana']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'book', 1, 20, 4, ARRAY['Pembahasan']::TEXT[], true, 1, CURRENT_TIMESTAMP),
  ('mat-ja-n5-1-2', 'lang-ja', 'ja-unit-n5-salam', 'level-ja-n5', 'cu-ja-n5-salam',
   'ja-n5-u1-perkenalan', 2, 'Perkenalan Diri (Jikoshoukai)', 'Urutan sopan memperkenalkan diri',
   'Mulai dari salam kenal, sebutkan nama, dan tutup dengan yoroshiku onegaishimasu.',
   'sentences', ARRAY['sentences', 'meaning']::TEXT[], ARRAY['hiragana']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'style', 1, 20, 3, ARRAY['Pembahasan']::TEXT[], true, 2, CURRENT_TIMESTAMP),
  ('mat-ja-n5-2-1', 'lang-ja', 'ja-unit-n5-hiragana', 'level-ja-n5', 'cu-ja-n5-hiragana',
   'ja-n5-u2-vokal-a', 3, 'Vokal Dasar (Baris A)', 'あ・い・う・え・お beserta contoh kata',
   'Lima huruf vokal dasar yang menjadi pondasi seluruh huruf Jepang.',
   'chars', ARRAY['chars', 'words']::TEXT[], ARRAY['hiragana']::TEXT[], ARRAY['Vokal']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'grid', 1, 20, 5, ARRAY['Pembahasan']::TEXT[], true, 1, CURRENT_TIMESTAMP),
  ('mat-ja-n5-2-2', 'lang-ja', 'ja-unit-n5-hiragana', 'level-ja-n5', 'cu-ja-n5-hiragana',
   'ja-n5-u2-baris-ka', 4, 'Konsonan K (Baris Ka)', 'か・き・く・け・こ beserta contoh kata',
   'Lima huruf baris Ka beserta contoh kosakata umum.',
   'chars', ARRAY['chars', 'words']::TEXT[], ARRAY['hiragana']::TEXT[], ARRAY['K']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'grid', 1, 20, 5, ARRAY['Pembahasan']::TEXT[], true, 2, CURRENT_TIMESTAMP),
  ('mat-ja-n5-3-1', 'lang-ja', 'ja-unit-n5-angka', 'level-ja-n5', 'cu-ja-n5-angka',
   'ja-n5-u3-angka', 5, 'Angka 1–10', 'Cara membaca angka dasar 1 sampai 10',
   'Termasuk bacaan ganda pada 4 (yon/shi) dan 7 (nana/shichi).',
   'words', ARRAY['words', 'meaning']::TEXT[], ARRAY['hiragana']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'layers', 1, 20, 3, ARRAY['Pembahasan']::TEXT[], true, 1, CURRENT_TIMESTAMP),
  ('mat-ja-n5-3-2', 'lang-ja', 'ja-unit-n5-angka', 'level-ja-n5', 'cu-ja-n5-angka',
   'ja-n5-u3-jam', 6, 'Menanyakan & Menyebut Jam', 'Pola kalimat waktu dasar',
   'Gunakan pola "... ji desu" untuk jam tepat dan "... ji han desu" untuk lewat 30 menit.',
   'sentences', ARRAY['sentences', 'meaning']::TEXT[], ARRAY['hiragana']::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[], ARRAY[]::TEXT[],
   ARRAY[]::INTEGER[], ARRAY[]::TEXT[], 'schedule', 1, 25, 3, ARRAY['Pembahasan']::TEXT[], true, 2, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "unitId" = EXCLUDED."unitId",
  "level_id" = EXCLUDED."level_id",
  "curriculum_unit_id" = EXCLUDED."curriculum_unit_id",
  "title" = EXCLUDED."title",
  "subtitle" = EXCLUDED."subtitle",
  "materialNotes" = EXCLUDED."materialNotes",
  "totalParts" = EXCLUDED."totalParts",
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP;

-- 6. Pembahasan rows (material_items) — 19 EN + 23 JA = 42
INSERT INTO "material_items" (
  "id", "material_id", "language_id", "title", "reading", "meaning",
  "example_note", "audio_text", "sort_order", "is_active", "updated_at"
)
VALUES
  -- EN A1 — Unit 1.1: Everyday Greetings (4)
  ('mi-en-a1-1-1-01', 'mat-en-a1-1-1', 'lang-en', 'Good morning',   NULL, 'Selamat pagi',       'dipakai sebelum jam 12 siang', 'Good morning',   1, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-1-1-02', 'mat-en-a1-1-1', 'lang-en', 'Good afternoon', NULL, 'Selamat siang/sore', NULL,                           'Good afternoon', 2, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-1-1-03', 'mat-en-a1-1-1', 'lang-en', 'Good evening',   NULL, 'Selamat malam',      'saat bertemu',                 'Good evening',   3, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-1-1-04', 'mat-en-a1-1-1', 'lang-en', 'Hello / Hi',     NULL, 'Halo',               'santai & umum',                'Hello. Hi.',     4, true, CURRENT_TIMESTAMP),

  -- EN A1 — Unit 1.2: Introducing Yourself (3)
  ('mi-en-a1-1-2-01', 'mat-en-a1-1-2', 'lang-en', 'My name is [Nama]',   NULL, 'Nama saya [Nama]',          'Ganti [Nama] dengan nama Anda.', 'My name is Alex.',   1, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-1-2-02', 'mat-en-a1-1-2', 'lang-en', 'I am from Indonesia', NULL, 'Saya berasal dari Indonesia', NULL,                               'I am from Indonesia.', 2, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-1-2-03', 'mat-en-a1-1-2', 'lang-en', 'Nice to meet you',    NULL, 'Senang bertemu denganmu',   'Digunakan saat pertama kali berkenalan.', 'Nice to meet you.', 3, true, CURRENT_TIMESTAMP),

  -- EN A1 — Unit 2.1: Numbers 1–10 (3)
  ('mi-en-a1-2-1-01', 'mat-en-a1-2-1', 'lang-en', 'One, two, three',          NULL, '1, 2, 3',       NULL, 'One, two, three',          1, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-2-1-02', 'mat-en-a1-2-1', 'lang-en', 'Four, five, six',          NULL, '4, 5, 6',       NULL, 'Four, five, six',          2, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-2-1-03', 'mat-en-a1-2-1', 'lang-en', 'Seven, eight, nine, ten',  NULL, '7, 8, 9, 10',   NULL, 'Seven, eight, nine, ten',  3, true, CURRENT_TIMESTAMP),

  -- EN A1 — Unit 2.2: Telling the Time (3)
  ('mi-en-a1-2-2-01', 'mat-en-a1-2-2', 'lang-en', 'What time is it?',       NULL, 'Jam berapa sekarang?',          NULL, 'What time is it?',       1, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-2-2-02', 'mat-en-a1-2-2', 'lang-en', 'It is three o''clock',   NULL, 'Sekarang jam 3 tepat',          NULL, 'It is three o''clock',   2, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-2-2-03', 'mat-en-a1-2-2', 'lang-en', 'It is half past three',  NULL, 'Sekarang jam 3 lewat 30 menit', NULL, 'It is half past three',  3, true, CURRENT_TIMESTAMP),

  -- EN A1 — Unit 3.1: Morning Activities (3)
  ('mi-en-a1-3-1-01', 'mat-en-a1-3-1', 'lang-en', 'Wake up',        NULL, 'Bangun tidur', NULL, 'Wake up',        1, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-3-1-02', 'mat-en-a1-3-1', 'lang-en', 'Take a shower',  NULL, 'Mandi',        NULL, 'Take a shower',  2, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-3-1-03', 'mat-en-a1-3-1', 'lang-en', 'Have breakfast', NULL, 'Sarapan',      NULL, 'Have breakfast', 3, true, CURRENT_TIMESTAMP),

  -- EN A1 — Unit 3.2: Simple Present Sentences (3)
  ('mi-en-a1-3-2-01', 'mat-en-a1-3-2', 'lang-en', 'I wake up at 6 AM',     NULL, 'Saya bangun jam 6 pagi',             NULL, 'I wake up at 6 AM',     1, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-3-2-02', 'mat-en-a1-3-2', 'lang-en', 'She goes to work',      NULL, 'Dia (perempuan) pergi bekerja',      NULL, 'She goes to work',      2, true, CURRENT_TIMESTAMP),
  ('mi-en-a1-3-2-03', 'mat-en-a1-3-2', 'lang-en', 'Do you like coffee?',   NULL, 'Apakah kamu suka kopi?',             NULL, 'Do you like coffee?',   3, true, CURRENT_TIMESTAMP),

  -- JA N5 — Unit 1.1: Ungkapan Salam Harian (4)
  ('mi-ja-n5-1-1-01', 'mat-ja-n5-1-1', 'lang-ja', 'おはようございます',   'Ohayou gozaimasu',   'Selamat pagi',         NULL, 'おはようございます',   1, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-1-1-02', 'mat-ja-n5-1-1', 'lang-ja', 'こんにちは',           'Konnichiwa',         'Selamat siang / Halo', NULL, 'こんにちは',           2, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-1-1-03', 'mat-ja-n5-1-1', 'lang-ja', 'こんばんは',           'Konbanwa',           'Selamat malam',        NULL, 'こんばんは',           3, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-1-1-04', 'mat-ja-n5-1-1', 'lang-ja', 'ありがとうございます', 'Arigatou gozaimasu', 'Terima kasih',         NULL, 'ありがとうございます', 4, true, CURRENT_TIMESTAMP),

  -- JA N5 — Unit 1.2: Perkenalan Diri (Jikoshoukai) (3)
  ('mi-ja-n5-1-2-01', 'mat-ja-n5-1-2', 'lang-ja', 'はじめまして',             'Hajimemashite',          'Salam kenal',                           NULL, 'はじめまして',             1, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-1-2-02', 'mat-ja-n5-1-2', 'lang-ja', 'わたしは [Nama] です',     'Watashi wa [Nama] desu', 'Saya adalah [Nama]',                    'Ganti [Nama] dengan nama Anda.', 'わたしは アレックス です', 2, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-1-2-03', 'mat-ja-n5-1-2', 'lang-ja', 'よろしくおねがいします',   'Yoroshiku onegaishimasu','Mohon bantuannya / Senang berkenalan',  NULL, 'よろしくおねがいします',   3, true, CURRENT_TIMESTAMP),

  -- JA N5 — Unit 2.1: Vokal Dasar (Baris A) (5)
  ('mi-ja-n5-2-1-01', 'mat-ja-n5-2-1', 'lang-ja', 'あ', 'a', 'Huruf vokal A', 'contoh: あさ (asa = pagi)',    'あ。あさ', 1, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-1-02', 'mat-ja-n5-2-1', 'lang-ja', 'い', 'i', 'Huruf vokal I', 'contoh: いぬ (inu = anjing)',  'い。いぬ', 2, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-1-03', 'mat-ja-n5-2-1', 'lang-ja', 'う', 'u', 'Huruf vokal U', 'contoh: うみ (umi = laut)',    'う。うみ', 3, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-1-04', 'mat-ja-n5-2-1', 'lang-ja', 'え', 'e', 'Huruf vokal E', 'contoh: えき (eki = stasiun)', 'え。えき', 4, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-1-05', 'mat-ja-n5-2-1', 'lang-ja', 'お', 'o', 'Huruf vokal O', 'contoh: おちゃ (ocha = teh)',  'お。おちゃ', 5, true, CURRENT_TIMESTAMP),

  -- JA N5 — Unit 2.2: Konsonan K (Baris Ka) (5)
  ('mi-ja-n5-2-2-01', 'mat-ja-n5-2-2', 'lang-ja', 'か', 'ka', 'Huruf Ka', 'contoh: かさ (kasa = payung)',       'か。かさ',     1, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-2-02', 'mat-ja-n5-2-2', 'lang-ja', 'き', 'ki', 'Huruf Ki', 'contoh: きって (kitte = prangko)',   'き。きって',   2, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-2-03', 'mat-ja-n5-2-2', 'lang-ja', 'く', 'ku', 'Huruf Ku', 'contoh: くるま (kuruma = mobil)',    'く。くるま',   3, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-2-04', 'mat-ja-n5-2-2', 'lang-ja', 'け', 'ke', 'Huruf Ke', 'contoh: けしごむ (keshigomu = penghapus)', 'け。けしごむ', 4, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-2-2-05', 'mat-ja-n5-2-2', 'lang-ja', 'こ', 'ko', 'Huruf Ko', 'contoh: こども (kodomo = anak)',     'こ。こども',   5, true, CURRENT_TIMESTAMP),

  -- JA N5 — Unit 3.1: Angka 1–10 (3)
  ('mi-ja-n5-3-1-01', 'mat-ja-n5-3-1', 'lang-ja', 'いち、に、さん',           'ichi, ni, san',                  '1, 2, 3',       NULL, 'いち、に、さん',           1, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-3-1-02', 'mat-ja-n5-3-1', 'lang-ja', 'よん/し、ご、ろく',         'yon/shi, go, roku',              '4, 5, 6',       NULL, 'よん、ご、ろく',           2, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-3-1-03', 'mat-ja-n5-3-1', 'lang-ja', 'なな/しち、はち、きゅう、じゅう', 'nana/shichi, hachi, kyuu, juu', '7, 8, 9, 10', NULL, 'なな、はち、きゅう、じゅう', 3, true, CURRENT_TIMESTAMP),

  -- JA N5 — Unit 3.2: Menanyakan & Menyebut Jam (3)
  ('mi-ja-n5-3-2-01', 'mat-ja-n5-3-2', 'lang-ja', 'いま なんじ ですか？', 'Ima nanji desu ka?', 'Jam berapa sekarang?',          NULL, 'いま なんじ ですか？', 1, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-3-2-02', 'mat-ja-n5-3-2', 'lang-ja', 'さんじです',           'Sanji desu',         'Jam 3 tepat',                   NULL, 'さんじです',           2, true, CURRENT_TIMESTAMP),
  ('mi-ja-n5-3-2-03', 'mat-ja-n5-3-2', 'lang-ja', 'さんじはんです',       'Sanji han desu',     'Jam 3 lewat 30 menit',          NULL, 'さんじはんです',       3, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET
  "material_id" = EXCLUDED."material_id",
  "language_id" = EXCLUDED."language_id",
  "title" = EXCLUDED."title",
  "reading" = EXCLUDED."reading",
  "meaning" = EXCLUDED."meaning",
  "example_note" = EXCLUDED."example_note",
  "audio_text" = EXCLUDED."audio_text",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;

COMMIT;
