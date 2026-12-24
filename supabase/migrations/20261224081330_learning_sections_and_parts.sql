-- Migration Up: 0007_learning_sections_and_parts
-- Adds Duolingo-style LearningSection (Bagian -> Unit -> Materi) hierarchy,
-- guidebookText on LearningUnit, and configurable totalParts/partLabels (default 4)
-- on LearningUnitItem.

CREATE TABLE IF NOT EXISTS "LearningSection" (
    "id" TEXT NOT NULL,
    "sectionNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "accentColor" TEXT NOT NULL DEFAULT '#9e2431',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningSection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningSection_sectionNumber_key" ON "LearningSection"("sectionNumber");

ALTER TABLE "LearningUnit"
ADD COLUMN IF NOT EXISTS "sectionId" TEXT,
ADD COLUMN IF NOT EXISTS "guidebookText" TEXT;

CREATE INDEX IF NOT EXISTS "LearningUnit_sectionId_order_idx" ON "LearningUnit"("sectionId", "order");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'LearningUnit_sectionId_fkey'
    ) THEN
        ALTER TABLE "LearningUnit"
        ADD CONSTRAINT "LearningUnit_sectionId_fkey"
        FOREIGN KEY ("sectionId") REFERENCES "LearningSection"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

ALTER TABLE "LearningUnitItem"
ADD COLUMN IF NOT EXISTS "totalParts" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN IF NOT EXISTS "partLabels" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Enforce Row Level Security (server-only via Prisma)
ALTER TABLE "LearningSection" ENABLE ROW LEVEL SECURITY;
