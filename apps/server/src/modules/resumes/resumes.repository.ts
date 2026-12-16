import type { ResumeJson } from "@axentra/contracts";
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

export type ResumeDocumentRow = Awaited<ReturnType<typeof findDocument>> & {};
export type ResumeVersionRow = Awaited<ReturnType<typeof findVersion>> & {};

export const resumesRepository = { listDocuments, createDocument, findDocument, findVersion, createVersion, setPdfKey };
