-- Migration Down / Rollback: 0003_add_email_otp_verification
-- Safely reverts EmailOtp table and User verification columns

DROP INDEX IF EXISTS "EmailOtp_userId_idx";
DROP INDEX IF EXISTS "EmailOtp_email_expiresAt_idx";

ALTER TABLE "EmailOtp" DROP CONSTRAINT IF EXISTS "EmailOtp_userId_fkey";
DROP TABLE IF EXISTS "EmailOtp";

ALTER TABLE "User"
DROP COLUMN IF EXISTS "verifiedAt",
DROP COLUMN IF EXISTS "isVerified";
