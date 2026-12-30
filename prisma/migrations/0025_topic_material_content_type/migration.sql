ALTER TABLE "topic_materials"
  ADD COLUMN IF NOT EXISTS "content_type" TEXT NOT NULL DEFAULT 'auto';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'topic_materials_content_type_check'
  ) THEN
    ALTER TABLE "topic_materials"
      ADD CONSTRAINT "topic_materials_content_type_check"
      CHECK ("content_type" IN ('auto', 'character', 'word', 'sentence'));
  END IF;
END
$$;
