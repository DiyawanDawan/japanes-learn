-- AlterTable
ALTER TABLE "DonationConfig"
ADD COLUMN IF NOT EXISTS "qr_image_url" TEXT;
