import type { ListPrepSessionsQuery, PrepDifficulty, PrepMode, PrepQuestionType } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";

const owned = (userId: string, id?: string): Prisma.PrepSessionWhereInput => ({ userId, ...(id && { id }) });

const createSession = (input: {
  userId: string;
  mode: PrepMode;
  title: string;
  topicQuery?: string;
  jobApplicationId?: string;
  difficulty: PrepDifficulty;
}) =>
  prisma.prepSession.create({
    data: input,
    include: { items: { orderBy: { orderIndex: "asc" } } },
  });

const listSessions = async (userId: string, { page, limit, mode, status, jobApplicationId }: ListPrepSessionsQuery) => {
  const where: Prisma.PrepSessionWhereInput = {
    ...owned(userId),
    ...(mode && { mode }),
    ...(status && { status }),
    ...(jobApplicationId && { jobApplicationId }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.prepSession.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { items: true } } },
    }),
    prisma.prepSession.count({ where }),
  ]);
  return { rows, total };
};

const findSessionDetail = (userId: string, id: string) =>
  prisma.prepSession.findFirst({
    where: owned(userId, id),
    include: { items: { orderBy: { orderIndex: "asc" } } },
  });

const findItemForSession = (userId: string, sessionId: string, itemId: string) =>
  prisma.prepItem.findFirst({
    where: { id: itemId, sessionId, session: { userId } },
    include: { session: { select: { status: true } } },
  });

const saveItemResponse = (itemId: string, userResponse: string | null) =>
  prisma.prepItem.update({
    where: { id: itemId },
    data: { userResponse, answeredAt: userResponse ? new Date() : null },
  });

const completeGeneration = (
  userId: string,
  sessionId: string,
  title: string,
  studyBriefMd: string,
  items: {
    orderIndex: number;
    questionType: PrepQuestionType;
    skillTagSlug: string | null;
    promptText: string;
    optionsJson: string[] | null;
    referenceAnswer: string;
  }[],
) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.prepSession.updateMany({
      where: { id: sessionId, userId, status: "GENERATING" },
      data: { title, studyBriefMd, status: "IN_PROGRESS", errorMessage: null },
    });
    if (count !== 1) return false;
    await tx.prepItem.createMany({
      data: items.map((item) => ({
        sessionId,
        orderIndex: item.orderIndex,
        questionType: item.questionType,
        skillTagSlug: item.skillTagSlug,
        promptText: item.promptText,
        optionsJson: item.optionsJson ?? Prisma.DbNull,
        referenceAnswer: item.referenceAnswer,
      })),
    });
    return true;
  });

const failGeneration = (userId: string, sessionId: string, errorMessage: string) =>
  prisma.prepSession.updateMany({
    where: { id: sessionId, userId, status: "GENERATING" },
    data: { status: "FAILED", errorMessage: errorMessage.slice(0, 500) },
  });

const submitSession = async (userId: string, sessionId: string) => {
  const { count } = await prisma.prepSession.updateMany({
    where: {
      id: sessionId,
      userId,
      OR: [{ status: "IN_PROGRESS" }, { status: "FAILED", items: { some: {} } }],
    },
    data: { status: "SUBMITTED", errorMessage: null },
  });
  if (count !== 1) return null;
  return findSessionDetail(userId, sessionId);
};

const completeGrading = (
  userId: string,
  sessionId: string,
  overallScore: number,
  grades: { itemId: string; score: number; aiFeedback: string }[],
) =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.prepSession.updateMany({
      where: { id: sessionId, userId, status: "SUBMITTED" },
      data: { status: "GRADED", overallScore, errorMessage: null, completedAt: new Date() },
    });
    if (count !== 1) return false;
    for (const g of grades) {
      await tx.prepItem.update({
        where: { id: g.itemId },
        data: { score: g.score, aiFeedback: g.aiFeedback },
      });
    }
    return true;
  });

const failGrading = (userId: string, sessionId: string, errorMessage: string) =>
  prisma.prepSession.updateMany({
    where: { id: sessionId, userId, status: "SUBMITTED" },
    data: { status: "FAILED", errorMessage: errorMessage.slice(0, 500) },
  });

const findRecentScores = (userId: string, since: Date) =>
  prisma.prepSession.findMany({
    where: {
      userId,
      status: "GRADED",
      overallScore: { not: null },
      OR: [{ completedAt: { gte: since } }, { completedAt: null, createdAt: { gte: since } }],
    },
    select: { overallScore: true },
  });

export type PrepSessionDetailRow = NonNullable<Awaited<ReturnType<typeof findSessionDetail>>>;
export type PrepSessionListRow = Awaited<ReturnType<typeof listSessions>>["rows"][number];

export const prepRepository = {
  createSession,
  listSessions,
  findSessionDetail,
  findItemForSession,
  saveItemResponse,
  completeGeneration,
  failGeneration,
  submitSession,
  completeGrading,
  failGrading,
  findRecentScores,
};
