-- Migration Up: 0013_item_and_stage_scripts
-- Adds `scripts` column (hiragana | katakana | kanji | campuran) to LearningUnitItem
-- and GameStage so admins can scope learning materials and game stages by script type.
-- Empty array [] means all scripts (backward compatible and multi-language safe).

ALTER TABLE "LearningUnitItem"
ADD COLUMN IF NOT EXISTS "scripts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "GameStage"
ADD COLUMN IF NOT EXISTS "scripts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
