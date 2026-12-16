-- CreateEnum
CREATE TYPE "resumes"."TailorStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "resumes"."ResumeTailorRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceVersionId" TEXT NOT NULL,
    "jobApplicationId" TEXT NOT NULL,
    "status" "resumes"."TailorStatus" NOT NULL DEFAULT 'PENDING',
    "extractedJdKeywords" TEXT[],
    "missingKeywords" TEXT[],
    "proposedDiffJson" JSONB,
    "estimatedAtsBefore" INTEGER,
    "estimatedAtsAfter" INTEGER,
    "resultingVersionId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ResumeTailorRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeTailorRun_userId_jobApplicationId_idx" ON "resumes"."ResumeTailorRun"("userId", "jobApplicationId");

-- AddForeignKey
ALTER TABLE "resumes"."ResumeTailorRun" ADD CONSTRAINT "ResumeTailorRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumes"."ResumeTailorRun" ADD CONSTRAINT "ResumeTailorRun_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "resumes"."ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
