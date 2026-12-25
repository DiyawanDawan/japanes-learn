-- Migration Up: 0011_japanese_script_types
-- Adds `script` column (hiragana | katakana | kanji | campuran) to HiraganaChar,
-- HiraganaWord, and ReadingSentence, and backfills existing rows using Unicode ranges.

ALTER TABLE "HiraganaChar"
ADD COLUMN IF NOT EXISTS "script" TEXT NOT NULL DEFAULT 'hiragana';

ALTER TABLE "HiraganaWord"
ADD COLUMN IF NOT EXISTS "script" TEXT NOT NULL DEFAULT 'hiragana';

ALTER TABLE "ReadingSentence"
ADD COLUMN IF NOT EXISTS "script" TEXT NOT NULL DEFAULT 'hiragana';

-- Backfill existing records accurately by Unicode character ranges (PostgreSQL E'' escapes)
UPDATE "HiraganaChar"
SET "script" = CASE
  WHEN (("char" ~ E'[\u3040-\u309F]')::int + ("char" ~ E'[\u30A0-\u30FF]')::int + ("char" ~ E'[\u4E00-\u9FFF]')::int) > 1 THEN 'campuran'
  WHEN "char" ~ E'[\u30A0-\u30FF]' THEN 'katakana'
  WHEN "char" ~ E'[\u4E00-\u9FFF]' THEN 'kanji'
  ELSE 'hiragana'
END;

UPDATE "HiraganaWord"
SET "script" = CASE
  WHEN (("word" ~ E'[\u3040-\u309F]')::int + ("word" ~ E'[\u30A0-\u30FF]')::int + ("word" ~ E'[\u4E00-\u9FFF]')::int) > 1 THEN 'campuran'
  WHEN "word" ~ E'[\u30A0-\u30FF]' THEN 'katakana'
  WHEN "word" ~ E'[\u4E00-\u9FFF]' THEN 'kanji'
  ELSE 'hiragana'
END;

UPDATE "ReadingSentence"
SET "script" = CASE
  WHEN (("sentence" ~ E'[\u3040-\u309F]')::int + ("sentence" ~ E'[\u30A0-\u30FF]')::int + ("sentence" ~ E'[\u4E00-\u9FFF]')::int) > 1 THEN 'campuran'
  WHEN "sentence" ~ E'[\u30A0-\u30FF]' THEN 'katakana'
  WHEN "sentence" ~ E'[\u4E00-\u9FFF]' THEN 'kanji'
  ELSE 'hiragana'
END;

CREATE INDEX IF NOT EXISTS "HiraganaChar_script_idx" ON "HiraganaChar"("script");
CREATE INDEX IF NOT EXISTS "HiraganaWord_script_idx" ON "HiraganaWord"("script");
CREATE INDEX IF NOT EXISTS "ReadingSentence_script_idx" ON "ReadingSentence"("script");
