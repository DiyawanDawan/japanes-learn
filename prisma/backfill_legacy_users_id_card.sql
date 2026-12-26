-- ============================================================================
-- Backfill / Seed Legacy Users untuk Fitur ID Card Digital (AwanNippon)
-- Aman dijalankan berulang kali (idempotent) di Supabase SQL Editor.
-- ============================================================================

-- 1. Pastikan kolom & index unik sudah tersedia
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "avatar_url" TEXT,
  ADD COLUMN IF NOT EXISTS "member_code" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_member_code_key"
  ON "User"("member_code")
  WHERE "member_code" IS NOT NULL;

-- 2. Aktifkan pgcrypto untuk SHA-256 (bawaan Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 3. Isi member_code untuk seluruh user lama yang belum memilikinya
--    Format identik dengan src/lib/memberProfile.ts: AN-YYYY-XXXXXX
WITH missing AS (
  SELECT
    u.id,
    CONCAT(
      'AN-',
      EXTRACT(YEAR FROM COALESCE(u."createdAt", NOW()))::int,
      '-',
      UPPER(SUBSTRING(ENCODE(digest('awannippon-member:' || u.id, 'sha256'), 'hex') FROM 1 FOR 6))
    ) AS candidate_code
  FROM "User" u
  WHERE u.member_code IS NULL OR btrim(u.member_code) = ''
),
deduped AS (
  SELECT
    m.id,
    CASE
      WHEN EXISTS (SELECT 1 FROM "User" x WHERE x.member_code = m.candidate_code AND x.id <> m.id)
        OR ROW_NUMBER() OVER (PARTITION BY m.candidate_code ORDER BY m.id) > 1
      THEN CONCAT(
        'AN-',
        EXTRACT(YEAR FROM NOW())::int,
        '-',
        UPPER(SUBSTRING(ENCODE(digest('awannippon-member-alt:' || m.id, 'sha256'), 'hex') FROM 1 FOR 6))
      )
      ELSE m.candidate_code
    END AS final_code
  FROM missing m
)
UPDATE "User" u
SET
  member_code = d.final_code,
  "updatedAt" = NOW()
FROM deduped d
WHERE u.id = d.id;

-- 4. [OPSIONAL] Jika Anda sudah mengunggah foto default ke Supabase Storage
--    (bucket: avatars), hapus komentar di bawah dan ganti <PROJECT_REF> dengan
--    referensi proyek Supabase Anda.
--    Jika dibiarkan NULL, aplikasi otomatis menampilkan inisial nama yang rapi.
--
-- UPDATE "User"
-- SET
--   avatar_url = CASE role::text
--     WHEN 'super_admin' THEN 'https://<PROJECT_REF>.supabase.co/storage/v1/object/public/avatars/default-admin.png'
--     WHEN 'teacher'     THEN 'https://<PROJECT_REF>.supabase.co/storage/v1/object/public/avatars/default-teacher.png'
--     ELSE                    'https://<PROJECT_REF>.supabase.co/storage/v1/object/public/avatars/default-student.png'
--   END,
--   "updatedAt" = NOW()
-- WHERE avatar_url IS NULL OR btrim(avatar_url) = '';

-- 5. Verifikasi hasil backfill
SELECT
  COUNT(*) AS total_users,
  COUNT(*) FILTER (WHERE member_code IS NOT NULL AND btrim(member_code) <> '') AS with_member_code,
  COUNT(*) FILTER (WHERE member_code IS NULL OR btrim(member_code) = '') AS missing_member_code,
  COUNT(*) FILTER (WHERE avatar_url IS NOT NULL AND btrim(avatar_url) <> '') AS with_avatar,
  COUNT(*) FILTER (WHERE avatar_url IS NULL OR btrim(avatar_url) = '') AS using_initials_fallback
FROM "User";
