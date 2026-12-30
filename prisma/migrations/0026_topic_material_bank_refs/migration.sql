-- Single Source of Truth: allow topic_materials to reference HiraganaWord / ReadingSentence directly
ALTER TABLE "topic_materials"
  ADD COLUMN IF NOT EXISTS "word_id" TEXT,
  ADD COLUMN IF NOT EXISTS "sentence_id" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'topic_materials_word_id_fkey'
  ) THEN
    ALTER TABLE "topic_materials"
      ADD CONSTRAINT "topic_materials_word_id_fkey"
      FOREIGN KEY ("word_id") REFERENCES "HiraganaWord"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'topic_materials_sentence_id_fkey'
  ) THEN
    ALTER TABLE "topic_materials"
      ADD CONSTRAINT "topic_materials_sentence_id_fkey"
      FOREIGN KEY ("sentence_id") REFERENCES "ReadingSentence"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "topic_materials_word_id_idx"
  ON "topic_materials"("word_id");

CREATE INDEX IF NOT EXISTS "topic_materials_sentence_id_idx"
  ON "topic_materials"("sentence_id");
