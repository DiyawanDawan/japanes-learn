-- AlterTable
ALTER TABLE "PlayerProgress"
ADD COLUMN IF NOT EXISTS "xp" INTEGER NOT NULL DEFAULT 0;

UPDATE "PlayerProgress"
SET "xp" = "totalScore"
WHERE "xp" = 0;
