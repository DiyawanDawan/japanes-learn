ALTER TABLE "topic_materials"
  ADD COLUMN IF NOT EXISTS "content_type" TEXT NOT NULL DEFAULT 'auto';

ALTER TABLE "topic_materials"
  ADD CONSTRAINT "topic_materials_content_type_check"
  CHECK ("content_type" IN ('auto', 'character', 'word', 'sentence'));
