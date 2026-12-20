-- Create public schema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerProgress" (
    "id" TEXT NOT NULL,
    "playerKey" TEXT NOT NULL,
    "userId" TEXT,
    "playerName" TEXT NOT NULL DEFAULT 'Pemain Dojo',
    "unlockedLevel" INTEGER NOT NULL DEFAULT 1,
    "unlockedStage" INTEGER NOT NULL DEFAULT 1,
    "completedStages" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "stageStreaks" JSONB NOT NULL DEFAULT '{}',
    "completedSections" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "weakChars" JSONB NOT NULL DEFAULT '{}',
    "bestScores" JSONB NOT NULL DEFAULT '{"1":0,"2":0,"3":0}',
    "completedLevels" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "writtenChars" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlayerProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HiraganaChar" (
    "id" TEXT NOT NULL,
    "char" TEXT NOT NULL,
    "romaji" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "isDakuten" BOOLEAN NOT NULL DEFAULT false,
    "mnemonic" TEXT,
    "strokes" JSONB,
    "order" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HiraganaChar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HiraganaWord" (
    "id" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "chars" TEXT[],
    "romaji" TEXT NOT NULL,
    "meaningId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HiraganaWord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameStage" (
    "id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "groups" TEXT[],
    "questionCount" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GameStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameLevel" (
    "level" INTEGER NOT NULL,
    "jpTitle" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "questionCount" INTEGER NOT NULL,
    "timePerQuestion" INTEGER NOT NULL,
    "minScore" INTEGER NOT NULL,
    "requireZeroMistakes" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GameLevel_pkey" PRIMARY KEY ("level")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "PlayerProgress_playerKey_key" ON "PlayerProgress"("playerKey");
CREATE UNIQUE INDEX "PlayerProgress_userId_key" ON "PlayerProgress"("userId");
CREATE UNIQUE INDEX "HiraganaChar_char_key" ON "HiraganaChar"("char");
CREATE UNIQUE INDEX "HiraganaWord_word_key" ON "HiraganaWord"("word");

-- AddForeignKey
ALTER TABLE "PlayerProgress" ADD CONSTRAINT "PlayerProgress_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep application tables server-only; no anonymous Data API policies are added.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlayerProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HiraganaChar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HiraganaWord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameStage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameLevel" ENABLE ROW LEVEL SECURITY;