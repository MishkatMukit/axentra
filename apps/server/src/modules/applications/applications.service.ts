import type {
  Application,
  ApplicationDetail,
  CreateApplicationInput,
  Funnel,
  ListApplicationsQuery,
  PageMeta,
  ParsedJd,
  UpdateApplicationInput,
  UpdateStatusInput,
} from "@axentra/contracts";
import httpStatus from "http-status";
import { AppError } from "../../shared/errors.js";
import { publish } from "../../shared/event-bus.js";
import { computeFunnel } from "./funnel.js";
import { type ApplicationDetailRow, type ApplicationRow, applicationsRepository } from "./applications.repository.js";

const notFound = () => new AppError("Application not found", httpStatus.NOT_FOUND);

const toApplication = (row: ApplicationRow): Application => ({
  id: row.id,
  companyName: row.companyName,
  position: row.position,
  appliedDate: row.appliedDate.toISOString().slice(0, 10),
  status: row.status,
  jobType: row.jobType,
  workMode: row.workMode,
  location: row.location,
  jobUrl: row.jobUrl,
  salaryRange: row.salaryRange,
  notes: row.notes,
  resumeVersionId: row.resumeVersionId,
  hasJobDescription: Boolean(row.jobDescriptionRaw),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toDetail = (row: ApplicationDetailRow): ApplicationDetail => ({
  ...toApplication(row),
  jobDescriptionRaw: row.jobDescriptionRaw,
  parsedJd: (row.parsedJdJson as ParsedJd | null) ?? null,
  statusHistory: row.statusHistory.map((h) => ({
    id: h.id,
    fromStatus: h.fromStatus,
    toStatus: h.toStatus,
    note: h.note,
    changedAt: h.changedAt.toISOString(),
  })),
});

const getDetail = async (userId: string, id: string): Promise<ApplicationDetail> => {
  const row = await applicationsRepository.findById(userId, id);
  if (!row) throw notFound();
  return toDetail(row);
};

const create = async (userId: string, input: CreateApplicationInput): Promise<ApplicationDetail> => {
  const row = await applicationsRepository.create(userId, input);
  if (row.jobDescriptionRaw) await publish("application.jd_updated", { userId, applicationId: row.id });
  return getDetail(userId, row.id);
};

const list = async (userId: string, query: ListApplicationsQuery): Promise<{ data: Application[]; meta: PageMeta }> => {
  const { rows, total } = await applicationsRepository.list(userId, query);
  return { data: rows.map(toApplication), meta: { page: query.page, limit: query.limit, total } };
};

const update = async (userId: string, id: string, input: UpdateApplicationInput): Promise<ApplicationDetail> => {
  const before = await applicationsRepository.findJobDescription(userId, id);
  if (!before) throw notFound();
  // Re-parse only when the text actually changed: the edit form resends the JD on every save
  const jdChanged = input.jobDescriptionRaw !== undefined && input.jobDescriptionRaw !== before.jobDescriptionRaw;
  if (!(await applicationsRepository.update(userId, id, input, jdChanged))) throw notFound();
  if (jdChanged && input.jobDescriptionRaw) await publish("application.jd_updated", { userId, applicationId: id });
  return getDetail(userId, id);
};

const changeStatus = async (userId: string, id: string, { status, note }: UpdateStatusInput): Promise<ApplicationDetail> => {
  if (!(await applicationsRepository.changeStatus(userId, id, status, note))) throw notFound();
  return getDetail(userId, id);
};

const funnel = async (userId: string): Promise<Funnel> =>
  computeFunnel((await applicationsRepository.funnelData(userId)).map((a) => ({ status: a.status, history: a.statusHistory })));

const remove = async (userId: string, id: string): Promise<void> => {
  if (!(await applicationsRepository.softDelete(userId, id))) throw notFound();
};

export const applicationsService = { create, list, getDetail, update, changeStatus, remove, funnel };
