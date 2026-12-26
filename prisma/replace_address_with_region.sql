-- Replace single `address` column with structured region fields: country, province, city
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "country" TEXT,
  ADD COLUMN IF NOT EXISTS "province" TEXT,
  ADD COLUMN IF NOT EXISTS "city" TEXT;

-- Optional migration of any existing city/address text into `city` before dropping `address`
UPDATE "User"
SET "city" = "address"
WHERE ("city" IS NULL OR btrim("city") = '')
  AND "address" IS NOT NULL
  AND btrim("address") <> '';

ALTER TABLE "User"
  DROP COLUMN IF EXISTS "address";
