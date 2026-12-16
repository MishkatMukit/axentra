import type {
  ResumeDocument,
  ResumeDocumentDetail,
  ResumeDownload,
  ResumeJson,
  ResumeVersion,
  ResumeVersionSummary,
} from "@axentra/contracts";
import httpStatus from "http-status";
import { storage } from "../../infrastructure/storage/index.js";
import { AppError } from "../../shared/errors.js";
import { publish } from "../../shared/event-bus.js";
import { type ResumeDocumentRow, type ResumeVersionRow, resumesRepository } from "./resumes.repository.js";

const toSummary = (v: { id: string; versionNumber: number; createdAt: Date }): ResumeVersionSummary => ({
  id: v.id,
  versionNumber: v.versionNumber,
  createdAt: v.createdAt.toISOString(),
});

const toDocument = (row: ResumeDocumentRow): ResumeDocument => ({
  id: row.id,
  title: row.title,
  kind: row.kind,
  parentDocId: row.parentDocId,
  latestVersion: row.versions[0] ? toSummary(row.versions[0]) : null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toVersion = (row: ResumeVersionRow): ResumeVersion => ({
  ...toSummary(row),
  documentId: row.documentId,
  structuredJson: row.structuredJson as ResumeJson,
  pdfReady: Boolean(row.pdfObjectKey),
});

const docNotFound = () => new AppError("Resume not found", httpStatus.NOT_FOUND);

const list = async (userId: string): Promise<ResumeDocument[]> => (await resumesRepository.listDocuments(userId)).map(toDocument);

const toDetail = (row: ResumeDocumentRow): ResumeDocumentDetail => ({ ...toDocument(row), versions: row.versions.map(toSummary) });

const create = async (userId: string, title: string): Promise<ResumeDocumentDetail> =>
  toDetail(await resumesRepository.createDocument(userId, title));

const getDocument = async (userId: string, id: string): Promise<ResumeDocumentDetail> => {
  const row = await resumesRepository.findDocument(userId, id);
  if (!row) throw docNotFound();
  return toDetail(row);
};

const getVersion = async (userId: string, id: string): Promise<ResumeVersion> => {
  const row = await resumesRepository.findVersion(userId, id);
  if (!row) throw new AppError("Resume version not found", httpStatus.NOT_FOUND);
  return toVersion(row);
};

const createVersion = async (userId: string, documentId: string, structuredJson: ResumeJson): Promise<ResumeVersion> => {
  const row = await resumesRepository.createVersion(userId, documentId, structuredJson);
  if (!row) throw docNotFound();
  await publish("resume.version_created", { userId, versionId: row.id });
  return toVersion(row);
};

// Ownership is checked before anything is signed (spec section 8)
const download = async (userId: string, versionId: string): Promise<ResumeDownload> => {
  const row = await resumesRepository.findVersion(userId, versionId);
  if (!row) throw new AppError("Resume version not found", httpStatus.NOT_FOUND);
  if (!row.pdfObjectKey) throw new AppError("The PDF is still being built, try again in a moment", httpStatus.CONFLICT);
  const { url, expiresAt } = await storage.getSignedDownloadUrl({
    storageKey: row.pdfObjectKey,
    assetKind: "DOCUMENT",
    format: "pdf",
    ttlSeconds: 300,
    asAttachment: true,
  });
  return { url, expiresAt: expiresAt.toISOString() };
};

export const resumesService = { list, create, getDocument, getVersion, createVersion, download };
