-- Migration Up: 0016_learning_path_tree
-- Implements unified 6-level learning path tree:
--   languages -> language_levels -> curriculum_units (theme_color) ->
--   unit_sections (node_type: star|book|headphone) ->
--   section_topics (exercise_types[]) -> topic_materials (1-to-many) +
--   user_topic_progress (ring segment completion tracking)
-- Includes indexes, RLS on all new tables, and safe idempotent backfill for Japanese N5.

-- 1. Add theme_color to curriculum_units (for sticky Duolingo Unit banners)
ALTER TABLE "curriculum_units"
  ADD COLUMN IF NOT EXISTS "theme_color" TEXT NOT NULL DEFAULT '#7d061d';

UPDATE "curriculum_units"
SET "theme_color" = COALESCE(NULLIF("accent_color", ''), '#7d061d')
WHERE "theme_color" = '#7d061d' AND "accent_color" IS NOT NULL AND "accent_color" <> '';

-- 2. unit_sections (Bagian = 1 Node di Peta Belajar)
CREATE TABLE IF NOT EXISTS "unit_sections" (
  "id"              TEXT NOT NULL,
  "unit_id"         TEXT NOT NULL REFERENCES "curriculum_units"("id") ON DELETE CASCADE,
  "language_id"     TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "title"           TEXT NOT NULL,
  "description"     TEXT NULL,
  "node_type"       TEXT NOT NULL DEFAULT 'star',
  "xp_reward"       INTEGER NOT NULL DEFAULT 25,
  "sequential_lock" BOOLEAN NOT NULL DEFAULT true,
  "sort_order"      INTEGER NOT NULL DEFAULT 1,
  "is_active"       BOOLEAN NOT NULL DEFAULT true,
  "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "unit_sections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "unit_sections_unit_active_order_idx"
  ON "unit_sections"("unit_id", "is_active", "sort_order");

CREATE INDEX IF NOT EXISTS "unit_sections_lang_order_idx"
  ON "unit_sections"("language_id", "sort_order");

-- 3. section_topics (Pembahasan = 1 Segmen pada Progress Ring Node)
CREATE TABLE IF NOT EXISTS "section_topics" (
  "id"             TEXT NOT NULL,
  "section_id"     TEXT NOT NULL REFERENCES "unit_sections"("id") ON DELETE CASCADE,
  "language_id"    TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "title"          TEXT NOT NULL,
  "subtitle"       TEXT NULL,
  "exercise_types" TEXT[] NOT NULL DEFAULT ARRAY['audio_card', 'multiple_choice']::TEXT[],
  "xp_reward"      INTEGER NOT NULL DEFAULT 20,
  "sort_order"     INTEGER NOT NULL DEFAULT 1,
  "is_active"      BOOLEAN NOT NULL DEFAULT true,
  "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "section_topics_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "section_topics_section_active_order_idx"
  ON "section_topics"("section_id", "is_active", "sort_order");

CREATE INDEX IF NOT EXISTS "section_topics_lang_order_idx"
  ON "section_topics"("language_id", "sort_order");

-- 4. topic_materials (Materi = Banyak item di dalam 1 Pembahasan)
CREATE TABLE IF NOT EXISTS "topic_materials" (
  "id"           TEXT NOT NULL,
  "topic_id"     TEXT NOT NULL REFERENCES "section_topics"("id") ON DELETE CASCADE,
  "language_id"  TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "expression"   TEXT NOT NULL,
  "reading"      TEXT NULL,
  "meaning"      TEXT NOT NULL,
  "example_note" TEXT NULL,
  "audio_url"    TEXT NULL,
  "audio_text"   TEXT NULL,
  "sort_order"   INTEGER NOT NULL DEFAULT 1,
  "is_active"    BOOLEAN NOT NULL DEFAULT true,
  "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "topic_materials_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "topic_materials_topic_active_order_idx"
  ON "topic_materials"("topic_id", "is_active", "sort_order");

CREATE INDEX IF NOT EXISTS "topic_materials_lang_active_idx"
  ON "topic_materials"("language_id", "is_active");

-- 5. user_topic_progress (Progres per Pembahasan / Segmen Ring)
CREATE TABLE IF NOT EXISTS "user_topic_progress" (
  "id"              TEXT NOT NULL,
  "player_key"      TEXT NOT NULL,
  "user_id"         TEXT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "language_id"     TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "topic_id"        TEXT NOT NULL REFERENCES "section_topics"("id") ON DELETE CASCADE,
  "is_completed"    BOOLEAN NOT NULL DEFAULT true,
  "best_accuracy"   INTEGER NOT NULL DEFAULT 100,
  "attempts"        INTEGER NOT NULL DEFAULT 1,
  "completed_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "client_event_id" TEXT NULL,
  "updated_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_topic_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_topic_progress_player_topic_key" UNIQUE ("player_key", "topic_id"),
  CONSTRAINT "user_topic_progress_client_event_id_key" UNIQUE ("client_event_id")
);

CREATE INDEX IF NOT EXISTS "user_topic_progress_player_lang_completed_idx"
  ON "user_topic_progress"("player_key", "language_id", "is_completed");

-- 6. Row Level Security on all new tables (server-side Prisma only)
ALTER TABLE "unit_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "section_topics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "topic_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_topic_progress" ENABLE ROW LEVEL SECURITY;

-- 7. Safe idempotent backfill of existing Japanese N5 curriculum_units -> sections -> topics -> materials
--    Only maps existing rows that belong to lang-ja and have material_items (or preserves structure safely)
INSERT INTO "unit_sections" (
  "id", "unit_id", "language_id", "title", "description", "node_type", "xp_reward", "sort_order", "is_active", "updated_at"
)
SELECT
  'sec-ja-' || item."id",
  item."curriculum_unit_id",
  item."languageId",
  item."title",
  NULLIF(item."subtitle", ''),
  CASE
    WHEN item."iconKey" IN ('headphones', 'listening') THEN 'headphone'
    WHEN item."iconKey" IN ('book', 'style') THEN 'book'
    ELSE 'star'
  END,
  item."xpReward",
  item."order",
  item."isActive",
  CURRENT_TIMESTAMP
FROM "LearningUnitItem" item
WHERE item."languageId" = 'lang-ja'
  AND item."curriculum_unit_id" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "material_items" mi WHERE mi."material_id" = item."id")
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "section_topics" (
  "id", "section_id", "language_id", "title", "subtitle", "exercise_types", "xp_reward", "sort_order", "is_active", "updated_at"
)
SELECT
  'top-ja-' || item."id",
  'sec-ja-' || item."id",
  item."languageId",
  item."title",
  NULLIF(item."subtitle", ''),
  ARRAY['word_bank', 'multiple_choice', 'match_pairs']::TEXT[],
  item."xpReward",
  1,
  item."isActive",
  CURRENT_TIMESTAMP
FROM "LearningUnitItem" item
WHERE item."languageId" = 'lang-ja'
  AND EXISTS (SELECT 1 FROM "unit_sections" sec WHERE sec."id" = 'sec-ja-' || item."id")
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "topic_materials" (
  "id", "topic_id", "language_id", "expression", "reading", "meaning", "example_note", "audio_text", "sort_order", "is_active", "updated_at"
)
SELECT
  'tm-ja-' || mi."id",
  'top-ja-' || mi."material_id",
  mi."language_id",
  mi."title",
  mi."reading",
  mi."meaning",
  mi."example_note",
  mi."audio_text",
  mi."sort_order",
  mi."is_active",
  CURRENT_TIMESTAMP
FROM "material_items" mi
WHERE mi."language_id" = 'lang-ja'
  AND EXISTS (SELECT 1 FROM "section_topics" top WHERE top."id" = 'top-ja-' || mi."material_id")
ON CONFLICT ("id") DO NOTHING;
