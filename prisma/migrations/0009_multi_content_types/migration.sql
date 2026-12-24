-- Migration Up: 0009_multi_content_types
-- Allows a single LearningUnitItem (materi or game stage) to combine
-- multiple content/activity types (chars, words, sentences, meaning, arrange).

ALTER TABLE "LearningUnitItem"
ADD COLUMN IF NOT EXISTS "contentTypes" TEXT[] DEFAULT ARRAY[]::TEXT[];

UPDATE "LearningUnitItem"
SET "contentTypes" = ARRAY[COALESCE(NULLIF("contentType", ''), 'chars')]
WHERE array_length("contentTypes", 1) IS NULL OR array_length("contentTypes", 1) = 0;
