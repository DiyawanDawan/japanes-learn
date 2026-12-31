-- AlterTable: Add optional word_hints JSONB glossary column to reading sentences and topic materials
ALTER TABLE "ReadingSentence"
ADD COLUMN IF NOT EXISTS "word_hints" JSONB;

ALTER TABLE "topic_materials"
ADD COLUMN IF NOT EXISTS "word_hints" JSONB;
