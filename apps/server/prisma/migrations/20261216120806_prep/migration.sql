-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "prep";

-- CreateEnum
CREATE TYPE "prep"."PrepMode" AS ENUM ('GENERIC', 'TOPIC_BASED', 'JOB_POST_BASED');

-- CreateEnum
CREATE TYPE "prep"."SessionStatus" AS ENUM ('GENERATING', 'IN_PROGRESS', 'SUBMITTED', 'GRADED', 'FAILED');

-- CreateTable
CREATE TABLE "prep"."PrepSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "prep"."PrepMode" NOT NULL,
    "title" TEXT NOT NULL,
    "topicQuery" TEXT,
    "jobApplicationId" TEXT,
    "difficulty" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" "prep"."SessionStatus" NOT NULL DEFAULT 'GENERATING',
    "studyBriefMd" TEXT,
    "overallScore" DOUBLE PRECISION,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PrepSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prep"."PrepItem" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "questionType" TEXT NOT NULL,
    "skillTagSlug" TEXT,
    "promptText" TEXT NOT NULL,
    "optionsJson" JSONB,
    "referenceAnswer" TEXT NOT NULL,
    "userResponse" TEXT,
    "score" INTEGER,
    "aiFeedback" TEXT,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "PrepItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrepSession_userId_mode_createdAt_idx" ON "prep"."PrepSession"("userId", "mode", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "PrepSession_jobApplicationId_idx" ON "prep"."PrepSession"("jobApplicationId");

-- CreateIndex
CREATE UNIQUE INDEX "PrepItem_sessionId_orderIndex_key" ON "prep"."PrepItem"("sessionId", "orderIndex");

-- AddForeignKey
ALTER TABLE "prep"."PrepSession" ADD CONSTRAINT "PrepSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prep"."PrepItem" ADD CONSTRAINT "PrepItem_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "prep"."PrepSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
