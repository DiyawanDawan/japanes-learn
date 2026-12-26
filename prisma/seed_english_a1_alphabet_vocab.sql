-- Idempotent Seed: Bahasa Inggris (lang-en) — Abjad A–Z + Kosakata & Kalimat A1
-- Safe to run multiple times without creating duplicates or overwriting existing user rows.
-- Coverage:
--   - HiraganaChar (lang-en): 26 huruf alfabet Latin A–Z (script = 'latin')
--   - HiraganaWord (lang-en): 24 kosakata A1 (Salam, Angka 1–10, Waktu, Aktivitas Pagi)
--   - ReadingSentence (lang-en): 9 kalimat A1 (Perkenalan, Jam, Simple Present)
--   - (Plus 3 Unit, 6 Materi Utama, 19 Pembahasan sudah ada di seed_materi_pembahasan.sql)

BEGIN;

-- 1. Abjad Inggris A–Z (26 huruf, idempotent)
INSERT INTO "HiraganaChar" (
  "id", "languageId", "char", "romaji", "phonetic", "group", "script",
  "isDakuten", "mnemonic", "order"
)
VALUES
  ('en-char-a', 'lang-en', 'A', 'ey',  '/eɪ/',  'Vokal',    'latin', false, 'A seperti "apple" (apel)',       1),
  ('en-char-b', 'lang-en', 'B', 'bi',  '/biː/',  'Konsonan', 'latin', false, 'B seperti "book" (buku)',        2),
  ('en-char-c', 'lang-en', 'C', 'si',  '/siː/',  'Konsonan', 'latin', false, 'C seperti "coffee" (kopi)',      3),
  ('en-char-d', 'lang-en', 'D', 'di',  '/diː/',  'Konsonan', 'latin', false, 'D seperti "day" (hari)',         4),
  ('en-char-e', 'lang-en', 'E', 'i',   '/iː/',   'Vokal',    'latin', false, 'E seperti "evening" (malam)',    5),
  ('en-char-f', 'lang-en', 'F', 'ef',  '/ef/',   'Konsonan', 'latin', false, 'F seperti "five" (lima)',        6),
  ('en-char-g', 'lang-en', 'G', 'ji',  '/dʒiː/', 'Konsonan', 'latin', false, 'G seperti "good" (bagus)',       7),
  ('en-char-h', 'lang-en', 'H', 'eich','/eɪtʃ/', 'Konsonan', 'latin', false, 'H seperti "hello" (halo)',       8),
  ('en-char-i', 'lang-en', 'I', 'ai',  '/aɪ/',   'Vokal',    'latin', false, 'I seperti "Indonesia"',          9),
  ('en-char-j', 'lang-en', 'J', 'jei', '/dʒeɪ/', 'Konsonan', 'latin', false, 'J seperti "juice" (jus)',        10),
  ('en-char-k', 'lang-en', 'K', 'kei', '/keɪ/',  'Konsonan', 'latin', false, 'K seperti "key" (kunci)',        11),
  ('en-char-l', 'lang-en', 'L', 'el',  '/el/',   'Konsonan', 'latin', false, 'L seperti "like" (suka)',        12),
  ('en-char-m', 'lang-en', 'M', 'em',  '/em/',   'Konsonan', 'latin', false, 'M seperti "morning" (pagi)',     13),
  ('en-char-n', 'lang-en', 'N', 'en',  '/en/',   'Konsonan', 'latin', false, 'N seperti "name" (nama)',        14),
  ('en-char-o', 'lang-en', 'O', 'ou',  '/oʊ/',   'Vokal',    'latin', false, 'O seperti "one" (satu)',         15),
  ('en-char-p', 'lang-en', 'P', 'pi',  '/piː/',  'Konsonan', 'latin', false, 'P seperti "past" (lewat)',       16),
  ('en-char-q', 'lang-en', 'Q', 'kyu', '/kjuː/', 'Konsonan', 'latin', false, 'Q seperti "question" (tanya)',   17),
  ('en-char-r', 'lang-en', 'R', 'ar',  '/ɑːr/',  'Konsonan', 'latin', false, 'R seperti "routine" (rutin)',    18),
  ('en-char-s', 'lang-en', 'S', 'es',  '/es/',   'Konsonan', 'latin', false, 'S seperti "six" (enam)',         19),
  ('en-char-t', 'lang-en', 'T', 'ti',  '/tiː/',  'Konsonan', 'latin', false, 'T seperti "time" (waktu)',       20),
  ('en-char-u', 'lang-en', 'U', 'yu',  '/juː/',  'Vokal',    'latin', false, 'U seperti "up" (bangun)',        21),
  ('en-char-v', 'lang-en', 'V', 'vi',  '/viː/',  'Konsonan', 'latin', false, 'V seperti "very" (sangat)',      22),
  ('en-char-w', 'lang-en', 'W', 'dablyu', '/ˈdʌbəl.juː/', 'Konsonan', 'latin', false, 'W seperti "wake" (bangun)', 23),
  ('en-char-x', 'lang-en', 'X', 'eks', '/eks/',  'Konsonan', 'latin', false, 'X seperti "six" (enam)',         24),
  ('en-char-y', 'lang-en', 'Y', 'wai', '/waɪ/',  'Konsonan', 'latin', false, 'Y seperti "you" (kamu)',         25),
  ('en-char-z', 'lang-en', 'Z', 'zi',  '/ziː/',  'Konsonan', 'latin', false, 'Z seperti "zero" (nol)',         26)
ON CONFLICT ("languageId", "char") DO UPDATE SET
  "romaji" = EXCLUDED."romaji",
  "phonetic" = EXCLUDED."phonetic",
  "group" = EXCLUDED."group",
  "script" = EXCLUDED."script",
  "mnemonic" = EXCLUDED."mnemonic",
  "order" = EXCLUDED."order";

-- 2. Kosakata Inggris A1 (tidak menimpa kata lama milik user seperti I/she/cat/love)
INSERT INTO "HiraganaWord" (
  "id", "languageId", "word", "chars", "romaji", "phonetic", "wordType",
  "meaningId", "category", "script", "order"
)
VALUES
  ('en-word-hello',          'lang-en', 'Hello',          ARRAY['H','E','L','L','O']::TEXT[], 'hello',          '/həˈloʊ/',           'Salam',        'Halo',                      'Salam',     'latin', 10),
  ('en-word-hi',             'lang-en', 'Hi',             ARRAY['H','I']::TEXT[],             'hi',             '/haɪ/',              'Salam',        'Hai (santai)',              'Salam',     'latin', 11),
  ('en-word-good-morning',   'lang-en', 'Good morning',   ARRAY['G','O','O','D']::TEXT[],     'good morning',   '/ɡʊd ˈmɔːrnɪŋ/',     'Frasa',        'Selamat pagi',              'Salam',     'latin', 12),
  ('en-word-good-afternoon', 'lang-en', 'Good afternoon', ARRAY['G','O','O','D']::TEXT[],     'good afternoon', '/ɡʊd ˌæftərˈnuːn/',  'Frasa',        'Selamat siang/sore',        'Salam',     'latin', 13),
  ('en-word-good-evening',   'lang-en', 'Good evening',   ARRAY['G','O','O','D']::TEXT[],     'good evening',   '/ɡʊd ˈiːvnɪŋ/',      'Frasa',        'Selamat malam (bertemu)',   'Salam',     'latin', 14),
  ('en-word-name',           'lang-en', 'name',           ARRAY['N','A','M','E']::TEXT[],     'name',           '/neɪm/',             'Kata Benda',   'nama',                      'Perkenalan','latin', 15),
  ('en-word-indonesia',      'lang-en', 'Indonesia',      ARRAY['I','N','D','O']::TEXT[],     'indonesia',      '/ˌɪndəˈniːʒə/',      'Kata Benda',   'Indonesia',                 'Perkenalan','latin', 16),
  ('en-word-one',            'lang-en', 'one',            ARRAY['O','N','E']::TEXT[],         'one',            '/wʌn/',              'Angka',        'satu (1)',                  'Angka',     'latin', 20),
  ('en-word-two',            'lang-en', 'two',            ARRAY['T','W','O']::TEXT[],         'two',            '/tuː/',              'Angka',        'dua (2)',                   'Angka',     'latin', 21),
  ('en-word-three',          'lang-en', 'three',          ARRAY['T','H','R','E','E']::TEXT[], 'three',          '/θriː/',             'Angka',        'tiga (3)',                  'Angka',     'latin', 22),
  ('en-word-four',           'lang-en', 'four',           ARRAY['F','O','U','R']::TEXT[],     'four',           '/fɔːr/',             'Angka',        'empat (4)',                 'Angka',     'latin', 23),
  ('en-word-five',           'lang-en', 'five',           ARRAY['F','I','V','E']::TEXT[],     'five',           '/faɪv/',             'Angka',        'lima (5)',                  'Angka',     'latin', 24),
  ('en-word-six',            'lang-en', 'six',            ARRAY['S','I','X']::TEXT[],         'six',            '/sɪks/',             'Angka',        'enam (6)',                  'Angka',     'latin', 25),
  ('en-word-seven',          'lang-en', 'seven',          ARRAY['S','E','V','E','N']::TEXT[], 'seven',          '/ˈsevən/',           'Angka',        'tujuh (7)',                 'Angka',     'latin', 26),
  ('en-word-eight',          'lang-en', 'eight',          ARRAY['E','I','G','H','T']::TEXT[], 'eight',          '/eɪt/',              'Angka',        'delapan (8)',               'Angka',     'latin', 27),
  ('en-word-nine',           'lang-en', 'nine',           ARRAY['N','I','N','E']::TEXT[],     'nine',           '/naɪn/',             'Angka',        'sembilan (9)',              'Angka',     'latin', 28),
  ('en-word-ten',            'lang-en', 'ten',            ARRAY['T','E','N']::TEXT[],         'ten',            '/ten/',              'Angka',        'sepuluh (10)',              'Angka',     'latin', 29),
  ('en-word-time',           'lang-en', 'time',           ARRAY['T','I','M','E']::TEXT[],     'time',           '/taɪm/',             'Kata Benda',   'waktu / jam',               'Waktu',     'latin', 30),
  ('en-word-oclock',         'lang-en', 'o''clock',       ARRAY['O','C','L','O']::TEXT[],     'o''clock',       '/əˈklɒk/',           'Waktu',        'tepat (penunjuk jam)',      'Waktu',     'latin', 31),
  ('en-word-wake-up',        'lang-en', 'wake up',        ARRAY['W','A','K','E']::TEXT[],     'wake up',        '/weɪk ʌp/',          'Kata Kerja',   'bangun tidur',              'Aktivitas', 'latin', 40),
  ('en-word-take-a-shower',  'lang-en', 'take a shower',  ARRAY['S','H','O','W']::TEXT[],     'take a shower',  '/teɪk ə ˈʃaʊər/',    'Kata Kerja',   'mandi',                     'Aktivitas', 'latin', 41),
  ('en-word-have-breakfast', 'lang-en', 'have breakfast', ARRAY['B','R','E','A']::TEXT[],     'have breakfast', '/hæv ˈbrekfəst/',    'Kata Kerja',   'sarapan',                   'Aktivitas', 'latin', 42),
  ('en-word-work',           'lang-en', 'work',           ARRAY['W','O','R','K']::TEXT[],     'work',           '/wɜːrk/',            'Kata Kerja',   'bekerja',                   'Aktivitas', 'latin', 43),
  ('en-word-coffee',         'lang-en', 'coffee',         ARRAY['C','O','F','F']::TEXT[],     'coffee',         '/ˈkɔːfi/',           'Kata Benda',   'kopi',                      'Aktivitas', 'latin', 44)
ON CONFLICT ("languageId", "word") DO NOTHING;

-- 3. Kalimat Inggris A1 (idempotent)
INSERT INTO "ReadingSentence" (
  "id", "languageId", "sentence", "romaji", "phonetic", "meaningId", "script", "level", "order", "updatedAt"
)
VALUES
  ('en-sent-my-name',      'lang-en', 'My name is Alex.',           'My name is Alex.',           NULL, 'Nama saya Alex.',                 'latin', 1, 1, CURRENT_TIMESTAMP),
  ('en-sent-from-id',      'lang-en', 'I am from Indonesia.',       'I am from Indonesia.',       NULL, 'Saya berasal dari Indonesia.',    'latin', 1, 2, CURRENT_TIMESTAMP),
  ('en-sent-nice-to-meet', 'lang-en', 'Nice to meet you.',          'Nice to meet you.',          NULL, 'Senang bertemu denganmu.',        'latin', 1, 3, CURRENT_TIMESTAMP),
  ('en-sent-what-time',    'lang-en', 'What time is it?',           'What time is it?',           NULL, 'Jam berapa sekarang?',            'latin', 1, 4, CURRENT_TIMESTAMP),
  ('en-sent-three-oclock', 'lang-en', 'It is three o''clock.',      'It is three o''clock.',      NULL, 'Sekarang jam 3 tepat.',           'latin', 1, 5, CURRENT_TIMESTAMP),
  ('en-sent-half-past',    'lang-en', 'It is half past three.',     'It is half past three.',     NULL, 'Sekarang jam 3 lewat 30 menit.',  'latin', 1, 6, CURRENT_TIMESTAMP),
  ('en-sent-wake-up',      'lang-en', 'I wake up at 6 AM.',         'I wake up at 6 AM.',         NULL, 'Saya bangun jam 6 pagi.',         'latin', 1, 7, CURRENT_TIMESTAMP),
  ('en-sent-goes-to-work', 'lang-en', 'She goes to work.',          'She goes to work.',          NULL, 'Dia (perempuan) pergi bekerja.',  'latin', 1, 8, CURRENT_TIMESTAMP),
  ('en-sent-like-coffee',  'lang-en', 'Do you like coffee?',        'Do you like coffee?',        NULL, 'Apakah kamu suka kopi?',          'latin', 1, 9, CURRENT_TIMESTAMP)
ON CONFLICT ("languageId", "sentence") DO NOTHING;

COMMIT;
