-- Idempotent migration for ID Card Digital & Foto Profil (Supabase PostgreSQL)
-- Run in Supabase SQL Editor if `prisma db push` is unavailable locally.

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "avatar_url" TEXT,
  ADD COLUMN IF NOT EXISTS "member_code" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_member_code_key"
  ON "User"("member_code")
  WHERE "member_code" IS NOT NULL;
