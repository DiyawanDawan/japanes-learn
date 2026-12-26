-- Idempotent migration for Profile Details (Alamat, Bahasa Aktif, Materi Ajar)
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "teaching_subjects" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "active_languages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
