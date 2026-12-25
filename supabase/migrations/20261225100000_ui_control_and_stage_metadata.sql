-- Migration: UI Control Feature Flags & Stage Monster Metadata
-- Safe, idempotent migration:
-- 1. Adds `ui_config` (JSONB) and `description` (TEXT) to `languages`.
-- 2. Sets sensible default `ui_config` for `en` (disables Hiragana Writing Canvas & Gojuon).
-- 3. Adds optional `monsterName`, `monsterIcon`, `rewardCoins` to `GameStage`.

ALTER TABLE "languages"
    ADD COLUMN IF NOT EXISTS "ui_config" JSONB NOT NULL DEFAULT '{"enableWritingCanvas":true,"enableGojuon":true,"enableKotoBlade":true}'::jsonb,
    ADD COLUMN IF NOT EXISTS "description" TEXT;

UPDATE "languages"
    SET "ui_config" = '{"enableWritingCanvas":false,"enableGojuon":false,"enableKotoBlade":true}'::jsonb
    WHERE "code" = 'en'
      AND ("ui_config"->>'enableGojuon')::boolean = true;

ALTER TABLE "GameStage"
    ADD COLUMN IF NOT EXISTS "monsterName" TEXT,
    ADD COLUMN IF NOT EXISTS "monsterIcon" TEXT,
    ADD COLUMN IF NOT EXISTS "rewardCoins" INTEGER;
