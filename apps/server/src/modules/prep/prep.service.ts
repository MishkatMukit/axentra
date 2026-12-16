import {
  type CreatePrepSessionInput,
  type ListPrepSessionsQuery,
  type PageMeta,
  type PrepDifficulty,
  type PrepItemGradedDto,
  type PrepItemPublicDto,
  type PrepQuestionType,
  type PrepSessionDetail,
  type PrepSessionSummary,
} from "@axentra/contracts";
import httpStatus from "http-status";
import { AppError } from "../../shared/errors.js";
import { publish } from "../../shared/event-bus.js";
import { applicationsFacade } from "../applications/index.js";
import { type PrepSessionDetailRow, type PrepSessionListRow, prepRepository } from "./prep.repository.js";

const toPublicItem = (row: PrepSessionDetailRow["items"][number]): PrepItemPublicDto => ({
  id: row.id,
  orderIndex: row.orderIndex,
  questionType: row.questionType as PrepQuestionType,
  skillTagSlug: row.skillTagSlug,
  promptText: row.promptText,
  options: (row.optionsJson as string[] | null) ?? null,
  userResponse: row.userResponse,
  answeredAt: row.answeredAt?.toISOString() ?? null,
});

const toGradedItem = (row: PrepSessionDetailRow["items"][number]): PrepItemGradedDto => ({
  ...toPublicItem(row),
  referenceAnswer: row.referenceAnswer,
  score: row.score,
  aiFeedback: row.aiFeedback,
});

const toSummary = (row: PrepSessionListRow): PrepSessionSummary => ({
  id: row.id,
  mode: row.mode,
  title: row.title,
  topicQuery: row.topicQuery,
  jobApplicationId: row.jobApplicationId,
  difficulty: row.difficulty as PrepDifficulty,
  status: row.status,
  overallScore: row.overallScore,
  itemCount: row._count.items,
  errorMessage: row.errorMessage,
  createdAt: row.createdAt.toISOString(),
  completedAt: row.completedAt?.toISOString() ?? null,
});

export const toSessionDetail = (row: PrepSessionDetailRow): PrepSessionDetail => {
  const base = {
    id: row.id,
    mode: row.mode,
    title: row.title,
    topicQuery: row.topicQuery,
    jobApplicationId: row.jobApplicationId,
    difficulty: row.difficulty as PrepDifficulty,
    overallScore: row.overallScore,
    studyBriefMd: row.studyBriefMd,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  };
  if (row.status === "GRADED") {
    return { ...base, status: "GRADED", items: row.items.map(toGradedItem) };
  }
  return { ...base, status: row.status, items: row.items.map(toPublicItem) };
};

const createSession = async (userId: string, input: CreatePrepSessionInput): Promise<PrepSessionDetail> => {
  let title: string;
  if (input.mode === "TOPIC_BASED") {
    title = `${input.topicQuery!} (${input.difficulty.toLowerCase()})`.slice(0, 120);
  } else if (input.mode === "GENERIC") {
    title = `Core technical drill (${input.difficulty.toLowerCase()})`;
  } else {
    const app = await applicationsFacade.getJobContext(userId, input.jobApplicationId!);
    if (!app) throw new AppError("Application not found", httpStatus.NOT_FOUND);
    if (!app.parsedJd && !app.jobDescriptionRaw) {
      throw new AppError("Add a job description to this application before starting job-post prep", httpStatus.BAD_REQUEST);
    }
    title = `${app.companyName} — ${app.position} (${input.difficulty.toLowerCase()})`.slice(0, 120);
  }

  const row = await prepRepository.createSession({
    userId,
    mode: input.mode,
    title,
    topicQuery: input.mode === "TOPIC_BASED" ? input.topicQuery : undefined,
    jobApplicationId: input.mode === "JOB_POST_BASED" ? input.jobApplicationId : undefined,
    difficulty: input.difficulty,
  });
  await publish("prep.session_requested", { userId, sessionId: row.id });
  return toSessionDetail(row);
};

const listSessions = async (userId: string, query: ListPrepSessionsQuery): Promise<{ data: PrepSessionSummary[]; meta: PageMeta }> => {
  const { rows, total } = await prepRepository.listSessions(userId, query);
  return { data: rows.map(toSummary), meta: { page: query.page, limit: query.limit, total } };
};

const getSession = async (userId: string, id: string): Promise<PrepSessionDetail> => {
  const row = await prepRepository.findSessionDetail(userId, id);
  if (!row) throw new AppError("Prep session not found", httpStatus.NOT_FOUND);
  return toSessionDetail(row);
};

const saveResponse = async (userId: string, sessionId: string, itemId: string, rawResponse: string): Promise<PrepItemPublicDto> => {
  const item = await prepRepository.findItemForSession(userId, sessionId, itemId);
  if (!item) throw new AppError("Prep item not found", httpStatus.NOT_FOUND);
  if (item.session.status !== "IN_PROGRESS") {
    throw new AppError("This session is no longer editable", httpStatus.CONFLICT);
  }
  const normalized = rawResponse.trim();
  if (item.questionType === "MCQ" && normalized && Array.isArray(item.optionsJson)) {
    const valid = (item.optionsJson as string[]).includes(normalized);
    if (!valid) throw new AppError("Selected answer must be one of the provided options", httpStatus.BAD_REQUEST);
  }
  const updated = await prepRepository.saveItemResponse(item.id, normalized || null);
  return toPublicItem(updated);
};

const submitSession = async (userId: string, sessionId: string): Promise<PrepSessionDetail> => {
  const existing = await prepRepository.findSessionDetail(userId, sessionId);
  if (!existing) throw new AppError("Prep session not found", httpStatus.NOT_FOUND);
  const locked = await prepRepository.submitSession(userId, sessionId);
  if (!locked) {
    throw new AppError("Session cannot be submitted in its current state", httpStatus.CONFLICT);
  }
  await publish("prep.session_submitted", { userId, sessionId });
  return toSessionDetail(locked);
};

export const prepService = { createSession, listSessions, getSession, saveResponse, submitSession };
