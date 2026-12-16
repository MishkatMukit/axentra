import type { InterviewDifficulty, InterviewMode, ListInterviewsQuery } from "@axentra/contracts";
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
};
