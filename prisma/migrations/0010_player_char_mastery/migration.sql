-- Migration Up: 0010_player_char_mastery
-- Adds charMastery JSON column to PlayerProgress so per-character mastery scores (0..100)
-- from Gojuon chart & Character Lessons are persisted in Supabase and synced across devices.

ALTER TABLE "PlayerProgress"
ADD COLUMN IF NOT EXISTS "charMastery" JSONB NOT NULL DEFAULT '{}'::jsonb;
