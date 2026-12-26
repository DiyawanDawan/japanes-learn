-- Migration Up: 0014_curriculum_levels_and_units
-- Adds language_levels (JLPT/CEFR), curriculum_units, level_exams, user_level_exam_attempts,
-- nullable foreign keys on LearningUnitItem, GameStage, and user_language_progress,
-- RLS policies, default level/exam seeds, and safe backfill for existing Japanese data.

-- 1. language_levels
CREATE TABLE IF NOT EXISTS "language_levels" (
  "id"              TEXT NOT NULL,
  "language_id"     TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "code"            TEXT NOT NULL,
  "name"            TEXT NOT NULL,
  "description"     TEXT,
  "standard_label"  TEXT,
  "accent_color"    TEXT NOT NULL DEFAULT '#9e2431',
  "sequential_lock" BOOLEAN NOT NULL DEFAULT true,
  "require_exam"    BOOLEAN NOT NULL DEFAULT true,
  "sort_order"      INTEGER NOT NULL DEFAULT 1,
  "is_active"       BOOLEAN NOT NULL DEFAULT true,
  "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "language_levels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "language_levels_lang_code_key" UNIQUE ("language_id", "code")
);

CREATE INDEX IF NOT EXISTS "language_levels_lang_active_order_idx"
  ON "language_levels"("language_id", "is_active", "sort_order");

-- 2. curriculum_units
CREATE TABLE IF NOT EXISTS "curriculum_units" (
  "id"              TEXT NOT NULL,
  "level_id"        TEXT NOT NULL REFERENCES "language_levels"("id") ON DELETE CASCADE,
  "language_id"     TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "legacy_unit_id"  TEXT NULL REFERENCES "LearningUnit"("id") ON DELETE SET NULL,
  "unit_number"     INTEGER NOT NULL DEFAULT 1,
  "title"           TEXT NOT NULL,
  "description"     TEXT,
  "guidebook_text"  TEXT,
  "accent_color"    TEXT NOT NULL DEFAULT '#9e2431',
  "sequential_lock" BOOLEAN NOT NULL DEFAULT true,
  "sort_order"      INTEGER NOT NULL DEFAULT 1,
  "is_active"       BOOLEAN NOT NULL DEFAULT true,
  "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "curriculum_units_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "curriculum_units_level_order_idx"
  ON "curriculum_units"("level_id", "is_active", "sort_order");

CREATE INDEX IF NOT EXISTS "curriculum_units_lang_order_idx"
  ON "curriculum_units"("language_id", "sort_order");

-- 3. level_exams
CREATE TABLE IF NOT EXISTS "level_exams" (
  "id"                    TEXT NOT NULL,
  "level_id"              TEXT NOT NULL REFERENCES "language_levels"("id") ON DELETE CASCADE,
  "language_id"           TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "title"                 TEXT NOT NULL,
  "description"           TEXT,
  "question_count"        INTEGER NOT NULL DEFAULT 20,
  "min_pass_score"        INTEGER NOT NULL DEFAULT 80,
  "time_limit_seconds"    INTEGER NOT NULL DEFAULT 900,
  "max_attempts_per_day"  INTEGER NOT NULL DEFAULT 0,
  "include_chars"         BOOLEAN NOT NULL DEFAULT true,
  "include_words"         BOOLEAN NOT NULL DEFAULT true,
  "include_sentences"     BOOLEAN NOT NULL DEFAULT true,
  "include_listening"     BOOLEAN NOT NULL DEFAULT false,
  "selected_word_ids"     TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "selected_sentence_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "reward_xp"             INTEGER NOT NULL DEFAULT 150,
  "is_active"             BOOLEAN NOT NULL DEFAULT true,
  "created_at"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "level_exams_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "level_exams_level_id_key" UNIQUE ("level_id"),
  CONSTRAINT "level_exams_pass_score_check" CHECK ("min_pass_score" BETWEEN 1 AND 100),
  CONSTRAINT "level_exams_question_count_check" CHECK ("question_count" BETWEEN 1 AND 100)
);

CREATE INDEX IF NOT EXISTS "level_exams_lang_active_idx"
  ON "level_exams"("language_id", "is_active");

-- 4. user_level_exam_attempts
CREATE TABLE IF NOT EXISTS "user_level_exam_attempts" (
  "id"               TEXT NOT NULL,
  "player_key"       TEXT NOT NULL,
  "user_id"          TEXT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "language_id"      TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "level_id"         TEXT NOT NULL REFERENCES "language_levels"("id") ON DELETE CASCADE,
  "exam_id"          TEXT NOT NULL REFERENCES "level_exams"("id") ON DELETE CASCADE,
  "score_percent"    INTEGER NOT NULL,
  "correct_count"    INTEGER NOT NULL,
  "total_questions"  INTEGER NOT NULL,
  "min_pass_score"   INTEGER NOT NULL,
  "duration_seconds" INTEGER NOT NULL DEFAULT 0,
  "passed"           BOOLEAN NOT NULL DEFAULT false,
  "weak_summary"     JSONB NOT NULL DEFAULT '{}'::jsonb,
  "client_event_id"  TEXT NULL,
  "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_level_exam_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_level_exam_attempts_client_event_id_key" UNIQUE ("client_event_id")
);

CREATE INDEX IF NOT EXISTS "user_level_exam_attempts_player_level_idx"
  ON "user_level_exam_attempts"("player_key", "level_id", "passed", "score_percent" DESC);

CREATE INDEX IF NOT EXISTS "user_level_exam_attempts_user_lang_idx"
  ON "user_level_exam_attempts"("user_id", "language_id");

-- 5. Relasi FK aman pada tabel Materi, Stage, dan Progres Bahasa
ALTER TABLE "LearningUnitItem"
  ADD COLUMN IF NOT EXISTS "level_id" TEXT NULL REFERENCES "language_levels"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "curriculum_unit_id" TEXT NULL REFERENCES "curriculum_units"("id") ON DELETE SET NULL;

ALTER TABLE "GameStage"
  ADD COLUMN IF NOT EXISTS "level_id" TEXT NULL REFERENCES "language_levels"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "curriculum_unit_id" TEXT NULL REFERENCES "curriculum_units"("id") ON DELETE SET NULL;

ALTER TABLE "user_language_progress"
  ADD COLUMN IF NOT EXISTS "active_level_id" TEXT NULL REFERENCES "language_levels"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "LearningUnitItem_level_unit_idx"
  ON "LearningUnitItem"("level_id", "curriculum_unit_id");

CREATE INDEX IF NOT EXISTS "GameStage_level_unit_idx"
  ON "GameStage"("level_id", "curriculum_unit_id");

-- 6. Row Level Security (server-side Prisma only)
ALTER TABLE "language_levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curriculum_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "level_exams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_level_exam_attempts" ENABLE ROW LEVEL SECURITY;

-- 7. Seed default language_levels (idempotent)
INSERT INTO "language_levels" (
  "id", "language_id", "code", "name", "description", "standard_label",
  "accent_color", "sequential_lock", "require_exam", "sort_order", "is_active"
)
SELECT v."id", v."language_id", v."code", v."name", v."description", v."standard_label",
       v."accent_color", v."sequential_lock", v."require_exam", v."sort_order", v."is_active"
FROM (
  VALUES
    ('level-ja-n5', 'lang-ja', 'N5', 'JLPT N5 - Pemula', 'Hiragana, Katakana, kosakata dasar, dan kalimat sederhana.', 'JLPT', '#9e2431', false, true, 1, true),
    ('level-ja-n4', 'lang-ja', 'N4', 'JLPT N4 - Dasar', 'Tata bahasa dasar lanjutan, kosakata harian, dan bacaan pendek.', 'JLPT', '#005e5a', true, true, 2, true),
    ('level-ja-n3', 'lang-ja', 'N3', 'JLPT N3 - Menengah', 'Komunikasi sehari-hari dan pemahaman bacaan tingkat menengah.', 'JLPT', '#1d4ed8', true, true, 3, true),
    ('level-ja-n2', 'lang-ja', 'N2', 'JLPT N2 - Menengah Atas', 'Artikel berita, percakapan alami, dan ungkapan formal.', 'JLPT', '#6d28d9', true, true, 4, true),
    ('level-ja-n1', 'lang-ja', 'N1', 'JLPT N1 - Mahir', 'Penguasaan tingkat lanjut untuk bacaan kompleks dan nuansa halus.', 'JLPT', '#92400e', true, true, 5, true),
    ('level-en-a1', 'lang-en', 'A1', 'CEFR A1 - Dasar', 'Salam, perkenalan diri, angka, dan kalimat paling dasar.', 'CEFR', '#0f766e', false, true, 1, true),
    ('level-en-a2', 'lang-en', 'A2', 'CEFR A2 - Dasar Lanjutan', 'Rutinitas harian, belanja, dan percakapan sederhana.', 'CEFR', '#0369a1', true, true, 2, true),
    ('level-en-b1', 'lang-en', 'B1', 'CEFR B1 - Menengah', 'Menceritakan pengalaman, rencana, dan opini sederhana.', 'CEFR', '#1d4ed8', true, true, 3, true),
    ('level-en-b2', 'lang-en', 'B2', 'CEFR B2 - Menengah Atas', 'Diskusi aktif, argumen terstruktur, dan teks profesional.', 'CEFR', '#6d28d9', true, true, 4, true),
    ('level-en-c1', 'lang-en', 'C1', 'CEFR C1 - Mahir', 'Komunikasi lancar dan fleksibel di bidang akademik & kerja.', 'CEFR', '#9e2431', true, true, 5, true),
    ('level-en-c2', 'lang-en', 'C2', 'CEFR C2 - Fasih', 'Pemahaman setara penutur asli dengan nuansa makna tinggi.', 'CEFR', '#92400e', true, true, 6, true)
) AS v("id", "language_id", "code", "name", "description", "standard_label", "accent_color", "sequential_lock", "require_exam", "sort_order", "is_active")
WHERE EXISTS (SELECT 1 FROM "languages" l WHERE l."id" = v."language_id")
ON CONFLICT ("language_id", "code") DO NOTHING;

-- 8. Seed default level_exams (idempotent)
INSERT INTO "level_exams" (
  "id", "level_id", "language_id", "title", "description",
  "question_count", "min_pass_score", "time_limit_seconds", "max_attempts_per_day",
  "include_chars", "include_words", "include_sentences", "include_listening",
  "reward_xp", "is_active"
)
SELECT
  'exam-' || lv."id",
  lv."id",
  lv."language_id",
  'Ujian Kelulusan ' || lv."code",
  'Raih minimal 80% untuk lulus ' || lv."name" || ' dan membuka jenjang berikutnya.',
  20,
  80,
  900,
  0,
  CASE WHEN lv."language_id" = 'lang-ja' THEN true ELSE false END,
  true,
  true,
  false,
  150,
  true
FROM "language_levels" lv
ON CONFLICT ("level_id") DO NOTHING;

-- 9. Backfill curriculum_units from existing Japanese LearningUnit rows (safe & idempotent)
INSERT INTO "curriculum_units" (
  "id", "level_id", "language_id", "legacy_unit_id", "unit_number",
  "title", "description", "guidebook_text", "accent_color",
  "sequential_lock", "sort_order", "is_active"
)
SELECT
  'cu-' || u."id",
  'level-ja-n5',
  u."languageId",
  u."id",
  u."unitNumber",
  u."title",
  u."subtitle",
  u."guidebookText",
  u."accentColor",
  u."sequentialLock",
  u."order",
  u."isActive"
FROM "LearningUnit" u
WHERE u."languageId" = 'lang-ja'
  AND EXISTS (SELECT 1 FROM "language_levels" lv WHERE lv."id" = 'level-ja-n5')
ON CONFLICT ("id") DO NOTHING;

-- 10. Backfill LearningUnitItem -> level-ja-n5 & corresponding curriculum_unit_id
UPDATE "LearningUnitItem" i
SET
  "level_id" = COALESCE(i."level_id", 'level-ja-n5'),
  "curriculum_unit_id" = COALESCE(
    i."curriculum_unit_id",
    (SELECT cu."id" FROM "curriculum_units" cu WHERE cu."legacy_unit_id" = i."unitId" LIMIT 1)
  )
WHERE i."languageId" = 'lang-ja'
  AND EXISTS (SELECT 1 FROM "language_levels" lv WHERE lv."id" = 'level-ja-n5');

-- 11. Backfill GameStage -> level-ja-n5 & Unit 3 (or Unit 1 fallback)
UPDATE "GameStage" s
SET
  "level_id" = COALESCE(s."level_id", 'level-ja-n5'),
  "curriculum_unit_id" = COALESCE(
    s."curriculum_unit_id",
    (SELECT cu."id" FROM "curriculum_units" cu WHERE cu."id" = 'cu-unit-3' LIMIT 1),
    (SELECT cu."id" FROM "curriculum_units" cu WHERE cu."level_id" = 'level-ja-n5' ORDER BY cu."sort_order" ASC LIMIT 1)
  )
WHERE s."languageId" = 'lang-ja'
  AND EXISTS (SELECT 1 FROM "language_levels" lv WHERE lv."id" = 'level-ja-n5');
