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
  if (input.mode !== "TOPIC_BASED") {
    throw new AppError("Only topic-based prep sessions are enabled yet", httpStatus.BAD_REQUEST);
  }
  const title = `${input.topicQuery!} (${input.difficulty.toLowerCase()})`.slice(0, 120);
  const row = await prepRepository.createSession({
    userId,
    mode: input.mode,
    title,
    topicQuery: input.topicQuery,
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

export const prepService = { createSession, listSessions, getSession };
