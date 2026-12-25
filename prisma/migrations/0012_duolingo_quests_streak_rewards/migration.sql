-- 0012_duolingo_quests_streak_rewards
-- Multi-language safe quests (daily/monthly), chest rewards, XP reward per lesson item,
-- global streak freeze inventory/history, and optional energy system columns.

-- 1. Reward XP per learning unit item (dynamic popover "MULAI +XX XP" from Admin)
ALTER TABLE "LearningUnitItem"
  ADD COLUMN IF NOT EXISTS "xpReward" INTEGER NOT NULL DEFAULT 20;

-- 2. Global Streak Freeze & optional Energy fields on PlayerProgress
ALTER TABLE "PlayerProgress"
  ADD COLUMN IF NOT EXISTS "streakFreezeCount" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "streakFrozenDates" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "energy" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS "energyUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "user_language_progress"
  ADD COLUMN IF NOT EXISTS "xpRewardBonus" INTEGER NOT NULL DEFAULT 0;

-- 3. Quest templates (managed in Admin, supports global languageId IS NULL or language-specific)
CREATE TABLE IF NOT EXISTS "quest_templates" (
  "id" TEXT NOT NULL,
  "languageId" TEXT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "code" TEXT NOT NULL,
  "period" TEXT NOT NULL DEFAULT 'daily',
  "metricType" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "subtitle" TEXT,
  "targetValue" INTEGER NOT NULL DEFAULT 1,
  "rewardXp" INTEGER NOT NULL DEFAULT 20,
  "rewardFreeze" INTEGER NOT NULL DEFAULT 0,
  "chestTier" TEXT NOT NULL DEFAULT 'common',
  "iconKey" TEXT NOT NULL DEFAULT 'target',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "quest_templates_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quest_templates_code_key" UNIQUE ("code")
);

CREATE INDEX IF NOT EXISTS "quest_templates_period_active_idx"
  ON "quest_templates"("period", "isActive", "sortOrder");

CREATE INDEX IF NOT EXISTS "quest_templates_language_idx"
  ON "quest_templates"("languageId");

-- 4. User quest progress & idempotent reward claims (languageScope = 'global' or languageId)
CREATE TABLE IF NOT EXISTS "user_quest_progress" (
  "id" TEXT NOT NULL,
  "playerKey" TEXT NOT NULL,
  "userId" TEXT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "languageScope" TEXT NOT NULL DEFAULT 'global',
  "questId" TEXT NOT NULL REFERENCES "quest_templates"("id") ON DELETE CASCADE,
  "periodKey" TEXT NOT NULL,
  "currentValue" INTEGER NOT NULL DEFAULT 0,
  "completedAt" TIMESTAMP(3),
  "claimedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_quest_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_quest_progress_unique_key" UNIQUE ("playerKey", "questId", "languageScope", "periodKey")
);

CREATE INDEX IF NOT EXISTS "user_quest_progress_player_period_idx"
  ON "user_quest_progress"("playerKey", "languageScope", "periodKey");

-- 5. Enable Supabase Row Level Security (server-side Prisma only; anon locked out)
ALTER TABLE "quest_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_quest_progress" ENABLE ROW LEVEL SECURITY;

-- 6. Seed default global multi-language quests (idempotent)
INSERT INTO "quest_templates" (
  "id", "languageId", "code", "period", "metricType", "title", "subtitle",
  "targetValue", "rewardXp", "rewardFreeze", "chestTier", "iconKey", "isActive", "sortOrder"
) VALUES
  (
    'quest-daily-streak',
    NULL,
    'daily_start_streak',
    'daily',
    'streak_start',
    'Mulai runtunan hari ini',
    'Selesaikan minimal 1 latihan di bahasa mana saja.',
    1, 15, 0, 'common', 'flame', true, 1
  ),
  (
    'quest-daily-sessions',
    NULL,
    'daily_two_sessions',
    'daily',
    'sessions',
    'Selesaikan 2 latihan',
    'Latih kosakata, baca, dengar, atau game pilihanmu.',
    2, 25, 0, 'rare', 'target', true, 2
  ),
  (
    'quest-daily-minutes',
    NULL,
    'daily_five_minutes',
    'daily',
    'minutes',
    'Belajar selama 5 menit',
    'Fokus belajar 5 menit hari ini (semua bahasa dihitung).',
    5, 30, 0, 'rare', 'clock', true, 3
  ),
  (
    'quest-monthly-jumbo',
    NULL,
    'monthly_twenty_sessions',
    'monthly',
    'sessions',
    'Misi Bulanan • Peti Jumbo',
    'Kumpulkan 20 sesi belajar bulan ini untuk hadiah XP besar & Pembeku Runtunan.',
    20, 150, 1, 'jumbo', 'trophy', true, 1
  )
ON CONFLICT ("code") DO NOTHING;
