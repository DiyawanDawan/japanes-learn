-- Migration Up: 0006_learning_units_and_materials
-- Adds LearningUnit and LearningUnitItem tables so Super Admin controls
-- curriculum units, lesson order, material notes, target groups, and unlock rules.

CREATE TABLE IF NOT EXISTS "LearningUnit" (
    "id" TEXT NOT NULL,
    "unitNumber" INTEGER NOT NULL,
    "jpTag" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "accentColor" TEXT NOT NULL DEFAULT '#9e2431',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningUnit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningUnit_unitNumber_key" ON "LearningUnit"("unitNumber");

CREATE TABLE IF NOT EXISTS "LearningUnitItem" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "sectionKey" TEXT NOT NULL,
    "stepNumber" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "materialNotes" TEXT,
    "groups" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "iconKey" TEXT NOT NULL DEFAULT 'book',
    "minUnlockedLevel" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningUnitItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningUnitItem_sectionKey_key" ON "LearningUnitItem"("sectionKey");
CREATE INDEX IF NOT EXISTS "LearningUnitItem_unitId_order_idx" ON "LearningUnitItem"("unitId", "order");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'LearningUnitItem_unitId_fkey'
    ) THEN
        ALTER TABLE "LearningUnitItem"
        ADD CONSTRAINT "LearningUnitItem_unitId_fkey"
        FOREIGN KEY ("unitId") REFERENCES "LearningUnit"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Enforce Row Level Security (server-only access via Prisma)
ALTER TABLE "LearningUnit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningUnitItem" ENABLE ROW LEVEL SECURITY;
