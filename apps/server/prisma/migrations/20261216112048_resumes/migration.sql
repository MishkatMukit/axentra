-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "resumes";

-- CreateEnum
CREATE TYPE "resumes"."ResumeKind" AS ENUM ('MASTER', 'TAILORED');

-- CreateTable
CREATE TABLE "resumes"."ResumeDocument" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "resumes"."ResumeKind" NOT NULL DEFAULT 'MASTER',
    "parentDocId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResumeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resumes"."ResumeVersion" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "structuredJson" JSONB NOT NULL,
    "templateKey" TEXT NOT NULL DEFAULT 'ats-clean-v1',
    "storageProvider" TEXT NOT NULL DEFAULT 'cloudinary',
    "pdfObjectKey" TEXT,
    "atsMatchScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeDocument_userId_kind_idx" ON "resumes"."ResumeDocument"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeVersion_documentId_versionNumber_key" ON "resumes"."ResumeVersion"("documentId", "versionNumber");

-- AddForeignKey
ALTER TABLE "applications"."JobApplication" ADD CONSTRAINT "JobApplication_resumeVersionId_fkey" FOREIGN KEY ("resumeVersionId") REFERENCES "resumes"."ResumeVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumes"."ResumeDocument" ADD CONSTRAINT "ResumeDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumes"."ResumeDocument" ADD CONSTRAINT "ResumeDocument_parentDocId_fkey" FOREIGN KEY ("parentDocId") REFERENCES "resumes"."ResumeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumes"."ResumeVersion" ADD CONSTRAINT "ResumeVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "resumes"."ResumeDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
