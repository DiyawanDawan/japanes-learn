-- Migration Up: 0017_bank_item_levels
-- Adds proficiency level rank (1 = N5/A1, 2 = N4/A2, 3 = N3/B1, ...) to HiraganaChar and HiraganaWord
-- so bank vocabulary, characters, and reading sentences share consistent per-language proficiency levels.

ALTER TABLE "HiraganaChar"
  ADD COLUMN IF NOT EXISTS "level" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "HiraganaWord"
  ADD COLUMN IF NOT EXISTS "level" INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS "HiraganaChar_languageId_level_order_idx"
  ON "HiraganaChar"("languageId", "level", "order");

CREATE INDEX IF NOT EXISTS "HiraganaWord_languageId_level_order_idx"
  ON "HiraganaWord"("languageId", "level", "order");
