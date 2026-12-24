-- Migration Up: 0004_add_study_log
-- Adds StudyLog table for daily study history and streak tracking

CREATE TABLE IF NOT EXISTS "StudyLog" (
    "id" TEXT NOT NULL,
    "playerKey" TEXT NOT NULL,
    "userId" TEXT,
    "mode" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "accuracy" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "StudyLog_playerKey_createdAt_idx" ON "StudyLog"("playerKey", "createdAt");
CREATE INDEX IF NOT EXISTS "StudyLog_userId_createdAt_idx" ON "StudyLog"("userId", "createdAt");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'StudyLog_userId_fkey'
    ) THEN
        ALTER TABLE "StudyLog"
        ADD CONSTRAINT "StudyLog_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
