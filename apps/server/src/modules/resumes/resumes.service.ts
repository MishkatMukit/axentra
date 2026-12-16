import type {
  ApproveTailorResult,
  ApproveTailorRunInput,
  ListTailorRunsQuery,
  ProposedTailorDiff,
  ResumeDocument,
  ResumeDocumentDetail,
  ResumeDownload,
  ResumeJson,
  ResumeTailorRun,
  ResumeVersion,
  ResumeVersionSummary,
} from "@axentra/contracts";
import httpStatus from "http-status";
import { storage } from "../../infrastructure/storage/index.js";
import { AppError } from "../../shared/errors.js";
import { publish } from "../../shared/event-bus.js";
import { applicationsFacade } from "../applications/index.js";
import { type ResumeDocumentRow, type ResumeTailorRunRow, type ResumeVersionRow, resumesRepository } from "./resumes.repository.js";
import { applyTailorDiff } from "./tailor.js";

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

const toTailorRun = (row: ResumeTailorRunRow): ResumeTailorRun => ({
  id: row.id,
  sourceVersionId: row.sourceVersionId,
  jobApplicationId: row.jobApplicationId,
  status: row.status,
  extractedJdKeywords: row.extractedJdKeywords,
  missingKeywords: row.missingKeywords,
  proposedDiff: (row.proposedDiffJson as ProposedTailorDiff | null) ?? null,
  estimatedAtsBefore: row.estimatedAtsBefore,
  estimatedAtsAfter: row.estimatedAtsAfter,
  resultingVersionId: row.resultingVersionId,
  errorMessage: row.errorMessage,
  createdAt: row.createdAt.toISOString(),
  completedAt: row.completedAt?.toISOString() ?? null,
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

const requestTailor = async (userId: string, versionId: string, jobApplicationId: string): Promise<ResumeTailorRun> => {
  const version = await resumesRepository.findVersion(userId, versionId);
  if (!version) throw new AppError("Resume version not found", httpStatus.NOT_FOUND);
  const app = await applicationsFacade.getJobContext(userId, jobApplicationId);
  if (!app) throw new AppError("Application not found", httpStatus.NOT_FOUND);
  if (!app.parsedJd && !app.jobDescriptionRaw) {
    throw new AppError("Add a job description to this application before tailoring", httpStatus.BAD_REQUEST);
  }
  const run = await resumesRepository.createTailorRun(userId, versionId, jobApplicationId);
  await publish("resume.tailor_requested", { userId, runId: run.id });
  return toTailorRun(run);
};

const getTailorRun = async (userId: string, runId: string): Promise<ResumeTailorRun> => {
  const row = await resumesRepository.findTailorRun(userId, runId);
  if (!row) throw new AppError("Tailor run not found", httpStatus.NOT_FOUND);
  return toTailorRun(row);
};

const listTailorRuns = async (userId: string, query: ListTailorRunsQuery): Promise<ResumeTailorRun[]> =>
  (await resumesRepository.listTailorRuns(userId, query)).map(toTailorRun);

const approveTailorRun = async (userId: string, runId: string, input: ApproveTailorRunInput): Promise<ApproveTailorResult> => {
  const existing = await resumesRepository.findTailorRun(userId, runId);
  if (!existing) throw new AppError("Tailor run not found", httpStatus.NOT_FOUND);
  const job = await applicationsFacade.getJobContext(userId, existing.jobApplicationId);
  const defaultSuffix = job ? `${job.companyName} — ${job.position}` : "Tailored";

  const result = await resumesRepository.approveTailorRun(userId, runId, ({ sourceCv, diff, sourceDocTitle }) => ({
    title: (input.title ?? `${sourceDocTitle} (${defaultSuffix})`).slice(0, 80),
    structuredJson: applyTailorDiff(sourceCv, diff, input),
  }));

  if (result.kind === "NOT_FOUND") throw new AppError("Tailor run not found", httpStatus.NOT_FOUND);
  if (result.kind === "NOT_READY") throw new AppError("Tailor run is not ready to approve", httpStatus.CONFLICT);
  if (result.kind === "ALREADY_APPROVED") throw new AppError("Tailor run has already been approved", httpStatus.CONFLICT);

  await applicationsFacade.linkResumeVersion(userId, result.run.jobApplicationId, result.version.id);
  await publish("resume.version_created", { userId, versionId: result.version.id });
  return { run: toTailorRun(result.run), version: toVersion(result.version) };
};

export const resumesService = {
  list,
  create,
  getDocument,
  getVersion,
  createVersion,
  download,
  requestTailor,
  getTailorRun,
  listTailorRuns,
  approveTailorRun,
};
