-- Migration Up: 0003_add_email_otp_verification
-- Safe & backward-compatible for existing databases with existing User rows

-- 1. Add verification columns to User (default false for new accounts)
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);

-- 2. Mark pre-existing users as verified so existing accounts are not locked out
UPDATE "User"
SET "isVerified" = true,
    "verifiedAt" = COALESCE("verifiedAt", NOW())
WHERE "isVerified" = false;

-- 3. Create EmailOtp table for cryptographically hashed 6-digit OTPs
CREATE TABLE IF NOT EXISTS "EmailOtp" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "otpHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "usedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailOtp_pkey" PRIMARY KEY ("id")
);

-- 4. Indexes for fast lookup & expiry cleanup
CREATE INDEX IF NOT EXISTS "EmailOtp_email_expiresAt_idx" ON "EmailOtp"("email", "expiresAt");
CREATE INDEX IF NOT EXISTS "EmailOtp_userId_idx" ON "EmailOtp"("userId");

-- 5. Foreign key constraint with cascade delete
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'EmailOtp_userId_fkey'
    ) THEN
        ALTER TABLE "EmailOtp"
        ADD CONSTRAINT "EmailOtp_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
