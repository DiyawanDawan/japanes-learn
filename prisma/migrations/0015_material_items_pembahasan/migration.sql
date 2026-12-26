-- Migration Up: 0015_material_items_pembahasan
-- Adds one-to-many material_items (Pembahasan) table linked to LearningUnitItem (Materi Utama)
-- and languages, with indexes and Row Level Security enabled.

CREATE TABLE IF NOT EXISTS "material_items" (
  "id"           TEXT NOT NULL,
  "material_id"  TEXT NOT NULL REFERENCES "LearningUnitItem"("id") ON DELETE CASCADE,
  "language_id"  TEXT NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "title"        TEXT NOT NULL,
  "reading"      TEXT NULL,
  "meaning"      TEXT NOT NULL,
  "example_note" TEXT NULL,
  "audio_text"   TEXT NULL,
  "sort_order"   INTEGER NOT NULL DEFAULT 1,
  "is_active"    BOOLEAN NOT NULL DEFAULT true,
  "created_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "material_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "material_items_material_active_order_idx"
  ON "material_items"("material_id", "is_active", "sort_order");

CREATE INDEX IF NOT EXISTS "material_items_language_active_idx"
  ON "material_items"("language_id", "is_active");

-- Row Level Security (server-side Prisma only, matching all existing tables)
ALTER TABLE "material_items" ENABLE ROW LEVEL SECURITY;
