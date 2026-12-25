-- Migration: Multi-Language Learning Platform Architecture
-- Safe, idempotent migration:
-- 1. Creates master `languages` table and seeds `ja` (default) & `en`.
-- 2. Adds `languageId` (FK -> languages.id) to curriculum, game, and log tables,
--    backfilling all existing rows to Bahasa Jepang (`lang-ja`).
-- 3. Creates `user_language_progress` and backfills from `PlayerProgress`.
-- 4. Configures Row Level Security (RLS) policies.

-- ============================================================================
-- 1. Master Table: languages
-- ============================================================================
CREATE TABLE IF NOT EXISTS "languages" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "native_name" TEXT NOT NULL,
    "flag_emoji" TEXT NOT NULL DEFAULT '🌐',
    "icon_url" TEXT,
    "tts_locale" TEXT NOT NULL DEFAULT 'en-US',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "languages_code_key" ON "languages"("code");
CREATE INDEX IF NOT EXISTS "languages_active_order_idx" ON "languages"("is_active", "sort_order");

-- Seed default languages: Japanese (default #1) and English (#2)
INSERT INTO "languages" ("id", "code", "name", "native_name", "flag_emoji", "tts_locale", "is_active", "sort_order", "created_at", "updated_at")
VALUES
    ('lang-ja', 'ja', 'Bahasa Jepang', '日本語', '🇯🇵', 'ja-JP', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('lang-en', 'en', 'Bahasa Inggris', 'English', '🇺🇸', 'en-US', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

-- ============================================================================
-- 2. Add languageId & optional multi-language metadata to Curriculum & Game
-- ============================================================================

-- LearningSection
ALTER TABLE "LearningSection"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT;
UPDATE "LearningSection"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
ALTER TABLE "LearningSection"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DROP INDEX IF EXISTS "LearningSection_sectionNumber_key";
CREATE UNIQUE INDEX IF NOT EXISTS "LearningSection_languageId_sectionNumber_key"
    ON "LearningSection"("languageId", "sectionNumber");
CREATE INDEX IF NOT EXISTS "LearningSection_languageId_order_idx"
    ON "LearningSection"("languageId", "order");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningSection_languageId_fkey') THEN
        ALTER TABLE "LearningSection"
            ADD CONSTRAINT "LearningSection_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- LearningUnit
ALTER TABLE "LearningUnit"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT;
UPDATE "LearningUnit"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
ALTER TABLE "LearningUnit"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DROP INDEX IF EXISTS "LearningUnit_unitNumber_key";
CREATE UNIQUE INDEX IF NOT EXISTS "LearningUnit_languageId_unitNumber_key"
    ON "LearningUnit"("languageId", "unitNumber");
CREATE INDEX IF NOT EXISTS "LearningUnit_languageId_order_idx"
    ON "LearningUnit"("languageId", "order");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningUnit_languageId_fkey') THEN
        ALTER TABLE "LearningUnit"
            ADD CONSTRAINT "LearningUnit_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- LearningUnitItem
ALTER TABLE "LearningUnitItem"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT;
UPDATE "LearningUnitItem" AS i
    SET "languageId" = COALESCE(
        (SELECT u."languageId" FROM "LearningUnit" u WHERE u."id" = i."unitId"),
        (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    )
    WHERE i."languageId" IS NULL;
ALTER TABLE "LearningUnitItem"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DROP INDEX IF EXISTS "LearningUnitItem_sectionKey_key";
CREATE UNIQUE INDEX IF NOT EXISTS "LearningUnitItem_languageId_sectionKey_key"
    ON "LearningUnitItem"("languageId", "sectionKey");
CREATE INDEX IF NOT EXISTS "LearningUnitItem_languageId_idx"
    ON "LearningUnitItem"("languageId");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningUnitItem_languageId_fkey') THEN
        ALTER TABLE "LearningUnitItem"
            ADD CONSTRAINT "LearningUnitItem_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- HiraganaChar (Characters / Phonetics / Alphabet per language)
ALTER TABLE "HiraganaChar"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT,
    ADD COLUMN IF NOT EXISTS "phonetic" TEXT;
UPDATE "HiraganaChar"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
ALTER TABLE "HiraganaChar"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DROP INDEX IF EXISTS "HiraganaChar_char_key";
CREATE UNIQUE INDEX IF NOT EXISTS "HiraganaChar_languageId_char_key"
    ON "HiraganaChar"("languageId", "char");
CREATE INDEX IF NOT EXISTS "HiraganaChar_languageId_order_idx"
    ON "HiraganaChar"("languageId", "order");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'HiraganaChar_languageId_fkey') THEN
        ALTER TABLE "HiraganaChar"
            ADD CONSTRAINT "HiraganaChar_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- HiraganaWord (Vocabulary per language)
ALTER TABLE "HiraganaWord"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT,
    ADD COLUMN IF NOT EXISTS "phonetic" TEXT,
    ADD COLUMN IF NOT EXISTS "wordType" TEXT;
UPDATE "HiraganaWord"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
ALTER TABLE "HiraganaWord"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DROP INDEX IF EXISTS "HiraganaWord_word_key";
CREATE UNIQUE INDEX IF NOT EXISTS "HiraganaWord_languageId_word_key"
    ON "HiraganaWord"("languageId", "word");
CREATE INDEX IF NOT EXISTS "HiraganaWord_languageId_order_idx"
    ON "HiraganaWord"("languageId", "order");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'HiraganaWord_languageId_fkey') THEN
        ALTER TABLE "HiraganaWord"
            ADD CONSTRAINT "HiraganaWord_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- ReadingSentence
ALTER TABLE "ReadingSentence"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT,
    ADD COLUMN IF NOT EXISTS "phonetic" TEXT;
UPDATE "ReadingSentence"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
ALTER TABLE "ReadingSentence"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DROP INDEX IF EXISTS "ReadingSentence_sentence_key";
CREATE UNIQUE INDEX IF NOT EXISTS "ReadingSentence_languageId_sentence_key"
    ON "ReadingSentence"("languageId", "sentence");
CREATE INDEX IF NOT EXISTS "ReadingSentence_languageId_level_order_idx"
    ON "ReadingSentence"("languageId", "level", "order");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ReadingSentence_languageId_fkey') THEN
        ALTER TABLE "ReadingSentence"
            ADD CONSTRAINT "ReadingSentence_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- GameStage
ALTER TABLE "GameStage"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT,
    ADD COLUMN IF NOT EXISTS "stageNumber" INTEGER;
UPDATE "GameStage"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
UPDATE "GameStage"
    SET "stageNumber" = "id"
    WHERE "stageNumber" IS NULL;
ALTER TABLE "GameStage"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja',
    ALTER COLUMN "stageNumber" SET NOT NULL,
    ALTER COLUMN "stageNumber" SET DEFAULT 1;
CREATE INDEX IF NOT EXISTS "GameStage_languageId_order_idx"
    ON "GameStage"("languageId", "order");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GameStage_languageId_fkey') THEN
        ALTER TABLE "GameStage"
            ADD CONSTRAINT "GameStage_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- GameLevel (convert PK from `level` to `id` so each language can have levels 1..N)
ALTER TABLE "GameLevel"
    ADD COLUMN IF NOT EXISTS "id" TEXT,
    ADD COLUMN IF NOT EXISTS "languageId" TEXT;
UPDATE "GameLevel"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
UPDATE "GameLevel"
    SET "id" = 'level-ja-' || "level"::TEXT
    WHERE "id" IS NULL;
ALTER TABLE "GameLevel"
    ALTER COLUMN "id" SET NOT NULL,
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
DO $$ BEGIN
    -- Replace PK if current PK is still on `level`
    IF EXISTS (
        SELECT 1 FROM pg_index i
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        WHERE i.indrelid = '"GameLevel"'::regclass AND i.indisprimary AND a.attname = 'level'
    ) THEN
        ALTER TABLE "GameLevel" DROP CONSTRAINT "GameLevel_pkey";
        ALTER TABLE "GameLevel" ADD CONSTRAINT "GameLevel_pkey" PRIMARY KEY ("id");
    END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "GameLevel_languageId_level_key"
    ON "GameLevel"("languageId", "level");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GameLevel_languageId_fkey') THEN
        ALTER TABLE "GameLevel"
            ADD CONSTRAINT "GameLevel_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- ChallengeConfig
ALTER TABLE "ChallengeConfig"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT;
UPDATE "ChallengeConfig"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "id" = 'default' AND "languageId" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "ChallengeConfig_languageId_key"
    ON "ChallengeConfig"("languageId");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ChallengeConfig_languageId_fkey') THEN
        ALTER TABLE "ChallengeConfig"
            ADD CONSTRAINT "ChallengeConfig_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- ============================================================================
-- 3. User Progress Separation per Language & StudyLog languageId
-- ============================================================================

-- Add activeLanguageCode to global PlayerProgress
ALTER TABLE "PlayerProgress"
    ADD COLUMN IF NOT EXISTS "activeLanguageCode" TEXT NOT NULL DEFAULT 'ja';

-- Create UserLanguageProgress table
CREATE TABLE IF NOT EXISTS "user_language_progress" (
    "id" TEXT NOT NULL,
    "playerKey" TEXT NOT NULL,
    "userId" TEXT,
    "languageId" TEXT NOT NULL DEFAULT 'lang-ja',
    "unlockedLevel" INTEGER NOT NULL DEFAULT 1,
    "unlockedStage" INTEGER NOT NULL DEFAULT 1,
    "completedStages" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    "stageStreaks" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "completedSections" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "weakChars" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "charMastery" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "bestScores" JSONB NOT NULL DEFAULT '{"1":0,"2":0,"3":0}'::jsonb,
    "completedLevels" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    "writtenChars" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "lastClientEventId" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_language_progress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_language_progress_playerKey_languageId_key"
    ON "user_language_progress"("playerKey", "languageId");
CREATE INDEX IF NOT EXISTS "user_language_progress_userId_languageId_idx"
    ON "user_language_progress"("userId", "languageId");
CREATE INDEX IF NOT EXISTS "user_language_progress_languageId_score_idx"
    ON "user_language_progress"("languageId", "totalScore" DESC, "xp" DESC);

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_language_progress_userId_fkey') THEN
        ALTER TABLE "user_language_progress"
            ADD CONSTRAINT "user_language_progress_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_language_progress_languageId_fkey') THEN
        ALTER TABLE "user_language_progress"
            ADD CONSTRAINT "user_language_progress_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Backfill existing PlayerProgress into user_language_progress for Bahasa Jepang (`lang-ja`)
INSERT INTO "user_language_progress" (
    "id", "playerKey", "userId", "languageId",
    "unlockedLevel", "unlockedStage", "completedStages", "stageStreaks",
    "completedSections", "weakChars", "charMastery", "bestScores",
    "completedLevels", "writtenChars", "totalScore", "xp",
    "lastClientEventId", "lastSyncedAt", "createdAt", "updatedAt"
)
SELECT
    'ulp-ja-' || p."id",
    p."playerKey",
    p."userId",
    COALESCE((SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1), 'lang-ja'),
    p."unlockedLevel",
    p."unlockedStage",
    p."completedStages",
    p."stageStreaks",
    p."completedSections",
    p."weakChars",
    p."charMastery",
    p."bestScores",
    p."completedLevels",
    p."writtenChars",
    p."totalScore",
    p."xp",
    p."lastClientEventId",
    p."lastSyncedAt",
    p."createdAt",
    p."updatedAt"
FROM "PlayerProgress" p
ON CONFLICT ("playerKey", "languageId") DO NOTHING;

-- StudyLog.languageId
ALTER TABLE "StudyLog"
    ADD COLUMN IF NOT EXISTS "languageId" TEXT;
UPDATE "StudyLog"
    SET "languageId" = (SELECT "id" FROM "languages" WHERE "code" = 'ja' LIMIT 1)
    WHERE "languageId" IS NULL;
ALTER TABLE "StudyLog"
    ALTER COLUMN "languageId" SET NOT NULL,
    ALTER COLUMN "languageId" SET DEFAULT 'lang-ja';
CREATE INDEX IF NOT EXISTS "StudyLog_playerKey_languageId_createdAt_idx"
    ON "StudyLog"("playerKey", "languageId", "createdAt");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StudyLog_languageId_fkey') THEN
        ALTER TABLE "StudyLog"
            ADD CONSTRAINT "StudyLog_languageId_fkey"
            FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- ============================================================================
-- 4. Row Level Security (RLS) Policies
-- ============================================================================
ALTER TABLE "languages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_language_progress" ENABLE ROW LEVEL SECURITY;

-- Public & authenticated users can read active languages
DROP POLICY IF EXISTS "languages_read_active" ON "languages";
CREATE POLICY "languages_read_active" ON "languages"
    FOR SELECT
    TO anon, authenticated
    USING ("is_active" = true);

-- Super Admin can perform full CRUD on languages
DROP POLICY IF EXISTS "languages_super_admin_all" ON "languages";
CREATE POLICY "languages_super_admin_all" ON "languages"
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM "User" u
            WHERE u."id" = auth.uid()::text AND u."role" = 'SUPER_ADMIN'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "User" u
            WHERE u."id" = auth.uid()::text AND u."role" = 'SUPER_ADMIN'
        )
    );

-- Public & authenticated users can read curriculum & game materials
DROP POLICY IF EXISTS "learning_section_read_active" ON "LearningSection";
CREATE POLICY "learning_section_read_active" ON "LearningSection"
    FOR SELECT TO anon, authenticated USING ("isActive" = true);

DROP POLICY IF EXISTS "learning_unit_read_active" ON "LearningUnit";
CREATE POLICY "learning_unit_read_active" ON "LearningUnit"
    FOR SELECT TO anon, authenticated USING ("isActive" = true);

DROP POLICY IF EXISTS "learning_unit_item_read_active" ON "LearningUnitItem";
CREATE POLICY "learning_unit_item_read_active" ON "LearningUnitItem"
    FOR SELECT TO anon, authenticated USING ("isActive" = true);

DROP POLICY IF EXISTS "hiragana_char_read_all" ON "HiraganaChar";
CREATE POLICY "hiragana_char_read_all" ON "HiraganaChar"
    FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "hiragana_word_read_all" ON "HiraganaWord";
CREATE POLICY "hiragana_word_read_all" ON "HiraganaWord"
    FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "reading_sentence_read_all" ON "ReadingSentence";
CREATE POLICY "reading_sentence_read_all" ON "ReadingSentence"
    FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "game_stage_read_all" ON "GameStage";
CREATE POLICY "game_stage_read_all" ON "GameStage"
    FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "game_level_read_all" ON "GameLevel";
CREATE POLICY "game_level_read_all" ON "GameLevel"
    FOR SELECT TO anon, authenticated USING (true);

-- Authenticated users can read & write their own per-language progress
DROP POLICY IF EXISTS "user_lang_progress_own" ON "user_language_progress";
CREATE POLICY "user_lang_progress_own" ON "user_language_progress"
    FOR ALL TO authenticated
    USING ("userId" = auth.uid()::text)
    WITH CHECK ("userId" = auth.uid()::text);
