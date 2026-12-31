-- AlterTable: Add optional Japanese Kanji & Furigana columns to words, sentences, and topic materials
ALTER TABLE "HiraganaWord"
ADD COLUMN IF NOT EXISTS "kanji" TEXT,
ADD COLUMN IF NOT EXISTS "furigana" TEXT;

ALTER TABLE "ReadingSentence"
ADD COLUMN IF NOT EXISTS "kanji_sentence" TEXT,
ADD COLUMN IF NOT EXISTS "furigana" TEXT;

ALTER TABLE "topic_materials"
ADD COLUMN IF NOT EXISTS "kanji_form" TEXT,
ADD COLUMN IF NOT EXISTS "furigana" TEXT;
