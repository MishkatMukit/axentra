import type { InterviewDifficulty, InterviewMode, InterviewSkillBreakdown, ListInterviewsQuery } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

const owned = (userId: string, id?: string): Prisma.MockInterviewWhereInput => ({ userId, ...(id && { id }) });

const createInterview = (input: {
  userId: string;
  mode: InterviewMode;
  persona: string;
  topic?: string;
  difficulty: InterviewDifficulty;
  jobApplicationId?: string;
  resumeVersionId?: string;
  voiceProvider: string;
  targetDurationSec: number;
}) =>
  prisma.mockInterview.create({
    data: input,
    include: { turns: { orderBy: { sequenceNumber: "asc" } }, evaluation: true },
  });

const listInterviews = async (userId: string, { page, limit, mode, state, jobApplicationId }: ListInterviewsQuery) => {
  const where: Prisma.MockInterviewWhereInput = {
    ...owned(userId),
    ...(mode && { mode }),
    ...(state && { state }),
    ...(jobApplicationId && { jobApplicationId }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.mockInterview.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { turns: true } }, evaluation: { select: { overallScore: true } } },
    }),
    prisma.mockInterview.count({ where }),
  ]);
  return { rows, total };
};

const findDetail = (userId: string, id: string) =>
  prisma.mockInterview.findFirst({
    where: owned(userId, id),
    include: { turns: { orderBy: { sequenceNumber: "asc" } }, evaluation: true },
  });

const findForWs = (userId: string, id: string) =>
  prisma.mockInterview.findFirst({
    where: owned(userId, id),
    select: { id: true, state: true, startedAt: true, targetDurationSec: true, durationSeconds: true },
  });

const markLive = async (userId: string, id: string, startedAt: Date) => {
  const now = new Date();
  // Only PROVISIONED -> LIVE sets startedAt; reconnects refresh heartbeat without resetting startedAt
  await prisma.mockInterview.updateMany({
    where: { ...owned(userId, id), state: "PROVISIONED" },
    data: { state: "LIVE", startedAt, lastHeartbeatAt: now },
  });
  const updated = await prisma.mockInterview.updateMany({
    where: { ...owned(userId, id), state: "LIVE" },
    data: { lastHeartbeatAt: now },
  });
  if (updated.count !== 1) return null;
  return findForWs(userId, id);
};

const upsertTurn = (
  userId: string,
  interviewId: string,
  turn: { sequenceNumber: number; speaker: string; transcriptText: string; startedOffsetMs: number; endedOffsetMs?: number | null },
) =>
  prisma.$transaction(async (tx) => {
    const interview = await tx.mockInterview.findFirst({
      where: { ...owned(userId, interviewId), state: { in: ["PROVISIONED", "LIVE"] } },
      select: { id: true, state: true, startedAt: true },
    });
    if (!interview) return null;
    const now = new Date();
    await tx.mockInterview.update({
      where: { id: interviewId },
      data: {
        ...(interview.state === "PROVISIONED" && { state: "LIVE", startedAt: interview.startedAt ?? now }),
        lastHeartbeatAt: now,
      },
    });
    return tx.interviewTurn.upsert({
      where: { interviewId_sequenceNumber: { interviewId, sequenceNumber: turn.sequenceNumber } },
      create: {
        interviewId,
        sequenceNumber: turn.sequenceNumber,
        speaker: turn.speaker,
        transcriptText: turn.transcriptText,
        startedOffsetMs: turn.startedOffsetMs,
        endedOffsetMs: turn.endedOffsetMs ?? null,
      },
      update: {
        speaker: turn.speaker,
        transcriptText: turn.transcriptText,
        startedOffsetMs: turn.startedOffsetMs,
        endedOffsetMs: turn.endedOffsetMs ?? null,
      },
    });
  });

const recordHeartbeat = async (userId: string, interviewId: string, clientElapsedSec: number) => {
  const row = await findForWs(userId, interviewId);
  if (!row || (row.state !== "LIVE" && row.state !== "PROVISIONED")) return null;
  const now = new Date();
  const startedAt = row.startedAt ?? now;
  const serverElapsed = Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
  const durationSeconds = Math.min(row.targetDurationSec * 2, Math.max(row.durationSeconds, serverElapsed, clientElapsedSec));
  await prisma.mockInterview.updateMany({
    where: { ...owned(userId, interviewId), state: { in: ["PROVISIONED", "LIVE"] } },
    data: {
      ...(row.state === "PROVISIONED" && { state: "LIVE", startedAt }),
      lastHeartbeatAt: now,
      durationSeconds,
    },
  });
  return { durationSeconds, targetDurationSec: row.targetDurationSec };
};

const markCompleted = (userId: string, id: string) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.mockInterview.findFirst({
      where: owned(userId, id),
      select: { id: true, state: true, startedAt: true, durationSeconds: true, targetDurationSec: true },
    });
    if (!existing) return { kind: "NOT_FOUND" as const };
    if (existing.state !== "PROVISIONED" && existing.state !== "LIVE") return { kind: "CONFLICT" as const };

    const now = new Date();
    const serverElapsed = existing.startedAt ? Math.max(0, Math.floor((now.getTime() - existing.startedAt.getTime()) / 1000)) : 0;
    const durationSeconds = Math.min(existing.targetDurationSec * 2, Math.max(existing.durationSeconds, serverElapsed));

    const { count } = await tx.mockInterview.updateMany({
      where: { ...owned(userId, id), state: { in: ["PROVISIONED", "LIVE"] } },
      data: { state: "COMPLETED", endedAt: now, durationSeconds, errorMessage: null },
    });
    if (count !== 1) return { kind: "CONFLICT" as const };

    const updated = await tx.mockInterview.findUniqueOrThrow({
      where: { id },
      include: { turns: { orderBy: { sequenceNumber: "asc" } }, evaluation: true },
    });
    return { kind: "OK" as const, row: updated };
  });

const claimForEvaluation = async (userId: string, id: string) => {
  const { count } = await prisma.mockInterview.updateMany({
    where: { ...owned(userId, id), state: { in: ["COMPLETED", "EVALUATING", "EVALUATED", "FAILED"] } },
    data: { state: "EVALUATING", errorMessage: null },
  });
  if (count !== 1) return null;
  return findDetail(userId, id);
};

const saveEvaluation = (
  userId: string,
  interviewId: string,
  data: {
    promptVersion: string;
    technicalScore: number;
    problemSolvingScore: number;
    communicationScore: number;
    clarityScore: number;
    jdRelevanceScore: number;
    overallScore: number;
    skillBreakdown: InterviewSkillBreakdown[];
    strengths: string[];
    weaknesses: string[];
    improvementPlanMd: string;
  },
) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.mockInterview.updateMany({
      where: { ...owned(userId, interviewId), state: "EVALUATING" },
      data: { state: "EVALUATED", errorMessage: null },
    });
    if (count !== 1) return false;
    await tx.interviewEvaluation.upsert({
      where: { interviewId },
      create: {
        interviewId,
        promptVersion: data.promptVersion,
        technicalScore: data.technicalScore,
        problemSolvingScore: data.problemSolvingScore,
        communicationScore: data.communicationScore,
        clarityScore: data.clarityScore,
        jdRelevanceScore: data.jdRelevanceScore,
        overallScore: data.overallScore,
        skillBreakdownJson: data.skillBreakdown as unknown as Prisma.InputJsonValue,
        strengths: data.strengths,
        weaknesses: data.weaknesses,
        improvementPlanMd: data.improvementPlanMd,
      },
      update: {
        promptVersion: data.promptVersion,
        technicalScore: data.technicalScore,
        problemSolvingScore: data.problemSolvingScore,
        communicationScore: data.communicationScore,
        clarityScore: data.clarityScore,
        jdRelevanceScore: data.jdRelevanceScore,
        overallScore: data.overallScore,
        skillBreakdownJson: data.skillBreakdown as unknown as Prisma.InputJsonValue,
        strengths: data.strengths,
        weaknesses: data.weaknesses,
        improvementPlanMd: data.improvementPlanMd,
      },
    });
    return true;
  });

const failEvaluation = (userId: string, id: string, errorMessage: string) =>
  prisma.mockInterview.updateMany({
    where: { ...owned(userId, id), state: { in: ["COMPLETED", "EVALUATING"] } },
    data: { state: "FAILED", errorMessage: errorMessage.slice(0, 500) },
  });

const closeStaleLive = (staleBefore: Date) =>
  prisma.$transaction(async (tx) => {
    const stale = await tx.mockInterview.findMany({
      where: {
        state: "LIVE",
        OR: [
          { lastHeartbeatAt: { lt: staleBefore } },
          { lastHeartbeatAt: null, startedAt: { lt: staleBefore } },
          { lastHeartbeatAt: null, startedAt: null, createdAt: { lt: staleBefore } },
        ],
      },
      select: { id: true, userId: true, startedAt: true, durationSeconds: true, targetDurationSec: true },
      take: 50,
    });

    const now = new Date();
    const closed: { id: string; userId: string }[] = [];
    for (const row of stale) {
      const serverElapsed = row.startedAt ? Math.max(0, Math.floor((now.getTime() - row.startedAt.getTime()) / 1000)) : 0;
      const durationSeconds = Math.min(row.targetDurationSec * 2, Math.max(row.durationSeconds, serverElapsed));
      const { count } = await tx.mockInterview.updateMany({
        where: { id: row.id, state: "LIVE" },
        data: { state: "COMPLETED", endedAt: now, durationSeconds, errorMessage: null },
      });
      if (count === 1) closed.push({ id: row.id, userId: row.userId });
    }
    return closed;
  });

const refreshForResume = (userId: string, id: string) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.mockInterview.findFirst({
      where: owned(userId, id),
      include: { turns: { orderBy: { sequenceNumber: "asc" } }, evaluation: true },
    });
    if (!existing) return { kind: "NOT_FOUND" as const };
    if (existing.state !== "LIVE" && existing.state !== "PROVISIONED") return { kind: "CONFLICT" as const };

    const now = new Date();
    const serverElapsed = existing.startedAt ? Math.max(0, Math.floor((now.getTime() - existing.startedAt.getTime()) / 1000)) : 0;
    const durationSeconds = Math.min(existing.targetDurationSec * 2, Math.max(existing.durationSeconds, serverElapsed));

    if (existing.state === "LIVE") {
      const lastActive = existing.lastHeartbeatAt ?? existing.startedAt ?? existing.createdAt;
      if (now.getTime() - lastActive.getTime() > 90_000) {
        await tx.mockInterview.updateMany({
          where: { ...owned(userId, id), state: "LIVE" },
          data: { state: "COMPLETED", endedAt: now, durationSeconds, errorMessage: null },
        });
        return { kind: "EXPIRED" as const };
      }
      await tx.mockInterview.update({
        where: { id },
        data: { lastHeartbeatAt: now, durationSeconds },
      });
    }

    const refreshed = await tx.mockInterview.findUniqueOrThrow({
      where: { id },
      include: { turns: { orderBy: { sequenceNumber: "asc" } }, evaluation: true },
    });
    return { kind: "OK" as const, row: refreshed };
  });

const markForReEvaluation = (userId: string, id: string) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.mockInterview.findFirst({ where: owned(userId, id), select: { state: true } });
    if (!existing) return { kind: "NOT_FOUND" as const };
    if (existing.state === "PROVISIONED" || existing.state === "LIVE") return { kind: "NOT_ENDED" as const };
    if (existing.state === "EVALUATING") return { kind: "ALREADY_RUNNING" as const };

    const { count } = await tx.mockInterview.updateMany({
      where: { ...owned(userId, id), state: { in: ["COMPLETED", "EVALUATED", "FAILED"] } },
      data: { state: "EVALUATING", errorMessage: null },
    });
    if (count !== 1) return { kind: "ALREADY_RUNNING" as const };

    const row = await tx.mockInterview.findUniqueOrThrow({
      where: { id },
      include: { turns: { orderBy: { sequenceNumber: "asc" } }, evaluation: true },
    });
    return { kind: "OK" as const, row };
  });

const findRecentScores = (userId: string, since: Date) =>
  prisma.interviewEvaluation.findMany({
    where: { interview: { userId, state: "EVALUATED" }, createdAt: { gte: since } },
    select: { overallScore: true },
  });

export type InterviewDetailRow = NonNullable<Awaited<ReturnType<typeof findDetail>>>;
export type InterviewListRow = Awaited<ReturnType<typeof listInterviews>>["rows"][number];

export const interviewsRepository = {
  createInterview,
  listInterviews,
  findDetail,
  findForWs,
  markLive,
  upsertTurn,
  recordHeartbeat,
  markCompleted,
  claimForEvaluation,
  saveEvaluation,
  failEvaluation,
  closeStaleLive,
  refreshForResume,
  markForReEvaluation,
  findRecentScores,
};
