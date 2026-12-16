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

export type InterviewDetailRow = NonNullable<Awaited<ReturnType<typeof findDetail>>>;
export type InterviewListRow = Awaited<ReturnType<typeof listInterviews>>["rows"][number];

export const interviewsRepository = {
  createInterview,
  listInterviews,
  findDetail,
};
