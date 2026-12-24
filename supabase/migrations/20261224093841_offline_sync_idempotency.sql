-- Migration Up: 0008_offline_sync_idempotency
-- Adds idempotency columns (clientEventId, lastClientEventId, lastSyncedAt)
-- for safe, duplicate-free Offline Mode & Auto-Sync.

ALTER TABLE "StudyLog"
ADD COLUMN IF NOT EXISTS "clientEventId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "StudyLog_clientEventId_key"
ON "StudyLog"("clientEventId");

ALTER TABLE "PlayerProgress"
ADD COLUMN IF NOT EXISTS "lastClientEventId" TEXT,
ADD COLUMN IF NOT EXISTS "lastSyncedAt" TIMESTAMP(3);

-- Optional PostgreSQL RPC helper for monotonic (never-downgrade) progress merges
CREATE OR REPLACE FUNCTION public.merge_player_progress(
  p_player_key TEXT,
  p_unlocked_level INTEGER,
  p_unlocked_stage INTEGER,
  p_xp_delta INTEGER,
  p_score_delta INTEGER,
  p_client_event_id TEXT
)
RETURNS TABLE (
  "playerKey" TEXT,
  "unlockedLevel" INTEGER,
  "unlockedStage" INTEGER,
  "xp" INTEGER,
  "totalScore" INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing "PlayerProgress"%ROWTYPE;
BEGIN
  SELECT * INTO v_existing
  FROM "PlayerProgress"
  WHERE "playerKey" = p_player_key
  FOR UPDATE;

  IF FOUND AND p_client_event_id IS NOT NULL AND v_existing."lastClientEventId" = p_client_event_id THEN
    RETURN QUERY SELECT
      v_existing."playerKey",
      v_existing."unlockedLevel",
      v_existing."unlockedStage",
      v_existing."xp",
      v_existing."totalScore";
    RETURN;
  END IF;

  INSERT INTO "PlayerProgress" (
    "id", "playerKey", "unlockedLevel", "unlockedStage",
    "xp", "totalScore", "lastClientEventId", "lastSyncedAt", "updatedAt"
  )
  VALUES (
    md5(random()::text || clock_timestamp()::text),
    p_player_key,
    GREATEST(1, COALESCE(p_unlocked_level, 1)),
    GREATEST(1, COALESCE(p_unlocked_stage, 1)),
    GREATEST(0, COALESCE(p_xp_delta, 0)),
    GREATEST(0, COALESCE(p_score_delta, 0)),
    p_client_event_id,
    NOW(),
    NOW()
  )
  ON CONFLICT ("playerKey") DO UPDATE SET
    "unlockedLevel" = GREATEST("PlayerProgress"."unlockedLevel", GREATEST(1, COALESCE(p_unlocked_level, 1))),
    "unlockedStage" = GREATEST("PlayerProgress"."unlockedStage", GREATEST(1, COALESCE(p_unlocked_stage, 1))),
    "xp" = "PlayerProgress"."xp" + GREATEST(0, COALESCE(p_xp_delta, 0)),
    "totalScore" = "PlayerProgress"."totalScore" + GREATEST(0, COALESCE(p_score_delta, 0)),
    "lastClientEventId" = COALESCE(p_client_event_id, "PlayerProgress"."lastClientEventId"),
    "lastSyncedAt" = NOW(),
    "updatedAt" = NOW();

  RETURN QUERY
    SELECT pp."playerKey", pp."unlockedLevel", pp."unlockedStage", pp."xp", pp."totalScore"
    FROM "PlayerProgress" pp
    WHERE pp."playerKey" = p_player_key;
END;
$$;

-- Restrict direct anonymous execution of RPC helper; server uses Prisma/service_role
REVOKE ALL ON FUNCTION public.merge_player_progress(TEXT, INTEGER, INTEGER, INTEGER, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
