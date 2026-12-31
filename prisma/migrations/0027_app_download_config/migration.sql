-- Add configurable Android APK download settings to DonationConfig (singleton site config)
ALTER TABLE "DonationConfig"
  ADD COLUMN IF NOT EXISTS "app_download_url" TEXT,
  ADD COLUMN IF NOT EXISTS "app_download_label" TEXT,
  ADD COLUMN IF NOT EXISTS "app_download_note" TEXT,
  ADD COLUMN IF NOT EXISTS "app_download_active" BOOLEAN NOT NULL DEFAULT true;

UPDATE "DonationConfig"
SET
  "app_download_url" = COALESCE(
    NULLIF(TRIM("app_download_url"), ''),
    'https://drive.google.com/drive/folders/1azofdcqBQP00qiNWNwPfdUK_4wGHSH-Z?usp=sharing'
  ),
  "app_download_label" = COALESCE(
    NULLIF(TRIM("app_download_label"), ''),
    'Download Aplikasi Android'
  ),
  "app_download_note" = COALESCE(
    NULLIF(TRIM("app_download_note"), ''),
    'Tersedia pilihan file APK sesuai perangkat (arm64-v8a / armeabi-v7a)'
  )
WHERE "id" = 'default';
