-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "applications";

-- CreateEnum
CREATE TYPE "applications"."JobStatus" AS ENUM ('SAVED', 'APPLIED', 'SCREENING', 'OA_ASSIGNMENT', 'TECHNICAL_INTERVIEW', 'FINAL_INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN', 'GHOSTED');

-- CreateEnum
CREATE TYPE "applications"."JobType" AS ENUM ('FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT', 'FREELANCE');

-- CreateEnum
CREATE TYPE "applications"."WorkMode" AS ENUM ('REMOTE', 'HYBRID', 'ONSITE');

-- CreateTable
CREATE TABLE "applications"."JobApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "appliedDate" DATE NOT NULL,
    "status" "applications"."JobStatus" NOT NULL DEFAULT 'APPLIED',
    "jobType" "applications"."JobType" NOT NULL,
    "workMode" "applications"."WorkMode" NOT NULL DEFAULT 'ONSITE',
    "location" TEXT NOT NULL,
    "jobUrl" TEXT,
    "salaryRange" TEXT,
    "jobDescriptionRaw" TEXT,
    "parsedJdJson" JSONB,
    "notes" TEXT,
    "resumeVersionId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications"."ApplicationStatusHistory" (
    "id" TEXT NOT NULL,
    "jobApplicationId" TEXT NOT NULL,
    "fromStatus" "applications"."JobStatus",
    "toStatus" "applications"."JobStatus" NOT NULL,
    "note" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobApplication_userId_status_appliedDate_idx" ON "applications"."JobApplication"("userId", "status", "appliedDate" DESC);

-- CreateIndex
CREATE INDEX "JobApplication_userId_companyName_idx" ON "applications"."JobApplication"("userId", "companyName");

-- CreateIndex
CREATE INDEX "ApplicationStatusHistory_jobApplicationId_changedAt_idx" ON "applications"."ApplicationStatusHistory"("jobApplicationId", "changedAt");

-- AddForeignKey
ALTER TABLE "applications"."JobApplication" ADD CONSTRAINT "JobApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications"."ApplicationStatusHistory" ADD CONSTRAINT "ApplicationStatusHistory_jobApplicationId_fkey" FOREIGN KEY ("jobApplicationId") REFERENCES "applications"."JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
