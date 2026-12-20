ALTER TABLE "PlayerProgress"
ADD COLUMN "xp" INTEGER NOT NULL DEFAULT 0;

UPDATE "PlayerProgress"
SET "xp" = "totalScore";