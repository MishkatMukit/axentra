-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "interviews";

-- CreateEnum
CREATE TYPE "interviews"."InterviewMode" AS ENUM ('GENERIC', 'TOPIC_BASED', 'JOB_POST_BASED');

-- CreateEnum
CREATE TYPE "interviews"."InterviewState" AS ENUM ('PROVISIONED', 'LIVE', 'COMPLETED', 'EVALUATING', 'EVALUATED', 'FAILED');

-- CreateTable
CREATE TABLE "interviews"."MockInterview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "interviews"."InterviewMode" NOT NULL,
    "persona" TEXT NOT NULL DEFAULT 'Senior Software Engineer',
    "topic" TEXT,
    "difficulty" TEXT NOT NULL DEFAULT 'MEDIUM',
    "jobApplicationId" TEXT,
    "resumeVersionId" TEXT,
    "state" "interviews"."InterviewState" NOT NULL DEFAULT 'PROVISIONED',
    "voiceProvider" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "lastHeartbeatAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "targetDurationSec" INTEGER NOT NULL DEFAULT 600,
    "storageProvider" TEXT NOT NULL DEFAULT 'cloudinary',
    "audioObjectKey" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MockInterview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."InterviewTurn" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "sequenceNumber" INTEGER NOT NULL,
    "speaker" TEXT NOT NULL,
    "transcriptText" TEXT NOT NULL,
    "startedOffsetMs" INTEGER NOT NULL,
    "endedOffsetMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewTurn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interviews"."InterviewEvaluation" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "technicalScore" INTEGER NOT NULL,
    "problemSolvingScore" INTEGER NOT NULL,
    "communicationScore" INTEGER NOT NULL,
    "clarityScore" INTEGER NOT NULL,
    "jdRelevanceScore" INTEGER NOT NULL,
    "overallScore" DOUBLE PRECISION NOT NULL,
    "skillBreakdownJson" JSONB NOT NULL,
    "strengths" TEXT[],
    "weaknesses" TEXT[],
    "improvementPlanMd" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MockInterview_userId_createdAt_idx" ON "interviews"."MockInterview"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "MockInterview_state_lastHeartbeatAt_idx" ON "interviews"."MockInterview"("state", "lastHeartbeatAt");

-- CreateIndex
CREATE INDEX "MockInterview_jobApplicationId_idx" ON "interviews"."MockInterview"("jobApplicationId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewTurn_interviewId_sequenceNumber_key" ON "interviews"."InterviewTurn"("interviewId", "sequenceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewEvaluation_interviewId_key" ON "interviews"."InterviewEvaluation"("interviewId");

-- AddForeignKey
ALTER TABLE "interviews"."MockInterview" ADD CONSTRAINT "MockInterview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews"."InterviewTurn" ADD CONSTRAINT "InterviewTurn_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "interviews"."MockInterview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews"."InterviewEvaluation" ADD CONSTRAINT "InterviewEvaluation_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "interviews"."MockInterview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
