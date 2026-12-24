-- Migration Up: 0005_super_admin_and_security_rls
-- Adds UserRole, OtpPurpose, StudyLog.xpEarned, ReadingSentence, DonationConfig,
-- and enforces Row Level Security (server-only) on every application table.

-- 1. Create enums safely
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'UserRole') THEN
        CREATE TYPE "UserRole" AS ENUM ('USER', 'SUPER_ADMIN');
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OtpPurpose') THEN
        CREATE TYPE "OtpPurpose" AS ENUM ('ACTIVATION', 'RESET_PASSWORD');
    END IF;
END $$;

-- 2. Add role column to User
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "role" "UserRole" NOT NULL DEFAULT 'USER';

-- 3. Add purpose column & composite index to EmailOtp
ALTER TABLE "EmailOtp"
ADD COLUMN IF NOT EXISTS "purpose" "OtpPurpose" NOT NULL DEFAULT 'ACTIVATION';

CREATE INDEX IF NOT EXISTS "EmailOtp_userId_purpose_idx" ON "EmailOtp"("userId", "purpose");

-- 4. Add xpEarned column to StudyLog
ALTER TABLE "StudyLog"
ADD COLUMN IF NOT EXISTS "xpEarned" INTEGER NOT NULL DEFAULT 0;

-- 5. Create ReadingSentence table (replaces hardcoded sentences in /api/game-data)
CREATE TABLE IF NOT EXISTS "ReadingSentence" (
    "id" TEXT NOT NULL,
    "sentence" TEXT NOT NULL,
    "romaji" TEXT NOT NULL,
    "meaningId" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "order" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingSentence_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ReadingSentence_sentence_key" ON "ReadingSentence"("sentence");

-- 6. Create DonationConfig table (replaces hardcoded donation info in /api/game-data)
CREATE TABLE IF NOT EXISTS "DonationConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "recipient" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "supportUrl" TEXT NOT NULL,
    "message" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonationConfig_pkey" PRIMARY KEY ("id")
);

-- 7. Enforce Row Level Security on all public application tables (no anon Data API policies)
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailOtp" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudyLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HiraganaChar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HiraganaWord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameStage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameLevel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReadingSentence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DonationConfig" ENABLE ROW LEVEL SECURITY;
