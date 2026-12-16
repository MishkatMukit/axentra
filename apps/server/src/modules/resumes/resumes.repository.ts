import type { ListTailorRunsQuery, ProposedTailorDiff, ResumeJson } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

const ownedDoc = (userId: string, id?: string): Prisma.ResumeDocumentWhereInput => ({ userId, deletedAt: null, ...(id && { id }) });
const summary = { select: { id: true, versionNumber: true, createdAt: true }, orderBy: { versionNumber: "desc" } } as const;

const listDocuments = (userId: string) =>
  prisma.resumeDocument.findMany({
    where: ownedDoc(userId),
    orderBy: { updatedAt: "desc" },
    include: { versions: { ...summary, take: 1 } },
  });

const createDocument = (userId: string, title: string) =>
  prisma.resumeDocument.create({ data: { userId, title }, include: { versions: summary } });

const findDocument = (userId: string, id: string) =>
  prisma.resumeDocument.findFirst({ where: ownedDoc(userId, id), include: { versions: summary } });

const findVersion = (userId: string, id: string) =>
  prisma.resumeVersion.findFirst({ where: { id, document: ownedDoc(userId) } });

// Versions are append-only. Two saves racing for the same number hit the unique index (P2002 -> 409).
const createVersion = (userId: string, documentId: string, structuredJson: ResumeJson) =>
  prisma.$transaction(async (tx) => {
    const doc = await tx.resumeDocument.findFirst({ where: ownedDoc(userId, documentId), select: { id: true } });
    if (!doc) return null;
    const { _max } = await tx.resumeVersion.aggregate({ where: { documentId }, _max: { versionNumber: true } });
    const version = await tx.resumeVersion.create({
      data: { documentId, versionNumber: (_max.versionNumber ?? 0) + 1, structuredJson },
    });
    await tx.resumeDocument.update({ where: { id: documentId }, data: { updatedAt: new Date() } });
    return version;
  });

// Only the first successful build sets the key, so a retried job never rewrites it
const setPdfKey = (id: string, pdfObjectKey: string) =>
  prisma.resumeVersion.updateMany({ where: { id, pdfObjectKey: null }, data: { pdfObjectKey } });

const createTailorRun = (userId: string, sourceVersionId: string, jobApplicationId: string) =>
  prisma.resumeTailorRun.create({ data: { userId, sourceVersionId, jobApplicationId } });

const findTailorRun = (userId: string, id: string) =>
  prisma.resumeTailorRun.findFirst({ where: { id, userId } });

const findTailorRunWithSource = (userId: string, id: string) =>
  prisma.resumeTailorRun.findFirst({
    where: { id, userId },
    include: { sourceVersion: { select: { documentId: true, structuredJson: true, document: { select: { title: true } } } } },
  });

const listTailorRuns = (userId: string, { versionId, jobApplicationId }: ListTailorRunsQuery) =>
  prisma.resumeTailorRun.findMany({
    where: {
      userId,
      ...(versionId && { sourceVersionId: versionId }),
      ...(jobApplicationId && { jobApplicationId }),
    },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

const findLatestCompletedMissingKeywords = async (userId: string, jobApplicationId: string): Promise<string[]> => {
  const row = await prisma.resumeTailorRun.findFirst({
    where: { userId, jobApplicationId, status: "COMPLETED" },
    orderBy: { createdAt: "desc" },
    select: { missingKeywords: true },
  });
  return row?.missingKeywords ?? [];
};

const completeTailorRun = (
  userId: string,
  id: string,
  result: {
    extractedJdKeywords: string[];
    missingKeywords: string[];
    proposedDiff: ProposedTailorDiff;
    estimatedAtsBefore: number;
    estimatedAtsAfter: number;
  },
) =>
  prisma.resumeTailorRun.updateMany({
    where: { id, userId, status: "PENDING" },
    data: {
      status: "COMPLETED",
      extractedJdKeywords: result.extractedJdKeywords,
      missingKeywords: result.missingKeywords,
      proposedDiffJson: result.proposedDiff as unknown as Prisma.InputJsonObject,
      estimatedAtsBefore: result.estimatedAtsBefore,
      estimatedAtsAfter: result.estimatedAtsAfter,
      errorMessage: null,
      completedAt: new Date(),
    },
  });

const failTailorRun = (userId: string, id: string, errorMessage: string) =>
  prisma.resumeTailorRun.updateMany({
    where: { id, userId, status: "PENDING" },
    data: { status: "FAILED", errorMessage: errorMessage.slice(0, 500), completedAt: new Date() },
  });

const approveTailorRun = (
  userId: string,
  runId: string,
  build: (params: {
    sourceCv: ResumeJson;
    diff: ProposedTailorDiff;
    sourceDocTitle: string;
    estimatedAtsAfter: number | null;
  }) => { title: string; structuredJson: ResumeJson },
) =>
  prisma.$transaction(async (tx) => {
    const run = await tx.resumeTailorRun.findFirst({
      where: { id: runId, userId },
      include: { sourceVersion: { select: { documentId: true, structuredJson: true, document: { select: { title: true } } } } },
    });
    if (!run) return { kind: "NOT_FOUND" as const };
    if (run.status !== "COMPLETED" || !run.proposedDiffJson) return { kind: "NOT_READY" as const };
    if (run.resultingVersionId) return { kind: "ALREADY_APPROVED" as const };

    const { title, structuredJson } = build({
      sourceCv: run.sourceVersion.structuredJson as ResumeJson,
      diff: run.proposedDiffJson as ProposedTailorDiff,
      sourceDocTitle: run.sourceVersion.document.title,
      estimatedAtsAfter: run.estimatedAtsAfter,
    });

    const doc = await tx.resumeDocument.create({
      data: {
        userId,
        title,
        kind: "TAILORED",
        parentDocId: run.sourceVersion.documentId,
        versions: {
          create: {
            versionNumber: 1,
            structuredJson,
            atsMatchScore: run.estimatedAtsAfter,
          },
        },
      },
      include: { versions: true },
    });
    const version = doc.versions[0]!;

    const { count } = await tx.resumeTailorRun.updateMany({
      where: { id: runId, userId, status: "COMPLETED", resultingVersionId: null },
      data: { resultingVersionId: version.id },
    });
    if (count !== 1) throw new Error("Tailor run already approved");

    const updatedRun = await tx.resumeTailorRun.findUniqueOrThrow({ where: { id: runId } });
    return { kind: "OK" as const, run: updatedRun, version };
  });

export type ResumeDocumentRow = Awaited<ReturnType<typeof findDocument>> & {};
export type ResumeVersionRow = Awaited<ReturnType<typeof findVersion>> & {};
export type ResumeTailorRunRow = Awaited<ReturnType<typeof createTailorRun>>;

export const resumesRepository = {
  listDocuments,
  createDocument,
  findDocument,
  findVersion,
  createVersion,
  setPdfKey,
  createTailorRun,
  findTailorRun,
  findTailorRunWithSource,
  listTailorRuns,
  findLatestCompletedMissingKeywords,
  completeTailorRun,
  failTailorRun,
  approveTailorRun,
};
