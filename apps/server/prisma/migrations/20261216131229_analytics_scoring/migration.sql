-- CreateEnum
CREATE TYPE "analytics"."ConfidenceLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "analytics"."UserSkillMastery" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skillTagSlug" TEXT NOT NULL,
    "ewmaScore" DOUBLE PRECISION NOT NULL,
    "sampleCount" INTEGER NOT NULL DEFAULT 0,
    "lastAssessedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSkillMastery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics"."ReadinessSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "snapshotDate" DATE NOT NULL,
    "interviewComponent" DOUBLE PRECISION,
    "prepComponent" DOUBLE PRECISION,
    "habitComponent" DOUBLE PRECISION,
    "readinessScore" DOUBLE PRECISION NOT NULL,
    "confidenceLevel" "analytics"."ConfidenceLevel" NOT NULL,
    "weakestSkills" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadinessSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserSkillMastery_userId_ewmaScore_idx" ON "analytics"."UserSkillMastery"("userId", "ewmaScore" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "UserSkillMastery_userId_skillTagSlug_key" ON "analytics"."UserSkillMastery"("userId", "skillTagSlug");

-- CreateIndex
CREATE UNIQUE INDEX "ReadinessSnapshot_userId_snapshotDate_key" ON "analytics"."ReadinessSnapshot"("userId", "snapshotDate");

-- AddForeignKey
ALTER TABLE "analytics"."UserSkillMastery" ADD CONSTRAINT "UserSkillMastery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics"."UserSkillMastery" ADD CONSTRAINT "UserSkillMastery_skillTagSlug_fkey" FOREIGN KEY ("skillTagSlug") REFERENCES "analytics"."SkillTag"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics"."ReadinessSnapshot" ADD CONSTRAINT "ReadinessSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
