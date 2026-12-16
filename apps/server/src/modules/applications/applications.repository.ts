import type { CreateApplicationInput, JobStatus, ListApplicationsQuery, UpdateApplicationInput } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";

const toDate = (d: string) => new Date(`${d}T00:00:00.000Z`);

// Every query is scoped by owner and hides soft-deleted rows (spec section 8, IDOR protection)
const owned = (userId: string, id?: string): Prisma.JobApplicationWhereInput => ({ userId, deletedAt: null, ...(id && { id }) });

const create = (userId: string, input: CreateApplicationInput) =>
  prisma.jobApplication.create({
    data: {
      ...input,
      userId,
      appliedDate: toDate(input.appliedDate),
      // The first history row records the starting status, so the funnel sees every application
      statusHistory: { create: { fromStatus: null, toStatus: input.status } },
    },
  });

const list = async (userId: string, { page, limit, status, jobType, workMode, q }: ListApplicationsQuery) => {
  const where: Prisma.JobApplicationWhereInput = {
    ...owned(userId),
    ...(status && { status }),
    ...(jobType && { jobType }),
    ...(workMode && { workMode }),
    ...(q && {
      OR: [
        { companyName: { contains: q, mode: "insensitive" } },
        { position: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.jobApplication.findMany({
      where,
      orderBy: [{ appliedDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.jobApplication.count({ where }),
  ]);
  return { rows, total };
};

const findById = (userId: string, id: string) =>
  prisma.jobApplication.findFirst({
    where: owned(userId, id),
    include: { statusHistory: { orderBy: { changedAt: "asc" } } },
  });

// Returns false when the row does not exist for this user. A changed JD drops the old parse so it is never shown against new text.
const update = async (userId: string, id: string, input: UpdateApplicationInput, jdChanged = false) => {
  const { count } = await prisma.jobApplication.updateMany({
    where: owned(userId, id),
    data: {
      ...input,
      ...(input.appliedDate && { appliedDate: toDate(input.appliedDate) }),
      ...(jdChanged && { parsedJdJson: Prisma.DbNull }),
    },
  });
  return count === 1;
};

const findJobDescription = (userId: string, id: string) =>
  prisma.jobApplication.findFirst({ where: owned(userId, id), select: { jobDescriptionRaw: true } });

const findJobContext = (userId: string, id: string) =>
  prisma.jobApplication.findFirst({
    where: owned(userId, id),
    select: { id: true, companyName: true, position: true, jobDescriptionRaw: true, parsedJdJson: true },
  });

// Saves only if the JD is unchanged since it was read, so a slow job cannot overwrite a newer parse
const saveParsedJd = async (userId: string, id: string, parsedFrom: string, parsed: Prisma.InputJsonObject) => {
  const { count } = await prisma.jobApplication.updateMany({
    where: { ...owned(userId, id), jobDescriptionRaw: parsedFrom },
    data: { parsedJdJson: parsed },
  });
  return count === 1;
};

const softDelete = async (userId: string, id: string) => {
  const { count } = await prisma.jobApplication.updateMany({ where: owned(userId, id), data: { deletedAt: new Date() } });
  return count === 1;
};

const linkResumeVersion = async (userId: string, id: string, resumeVersionId: string) => {
  const { count } = await prisma.jobApplication.updateMany({ where: owned(userId, id), data: { resumeVersionId } });
  return count === 1;
};

// One transaction: status update + history row (spec section 5.2). Returns false if not found or
// if another request changed the status between our read and write.
const changeStatus = (userId: string, id: string, toStatus: JobStatus, note?: string) =>
  prisma.$transaction(async (tx) => {
    const current = await tx.jobApplication.findFirst({ where: owned(userId, id), select: { status: true } });
    if (!current) return false;
    if (current.status === toStatus) return true;
    const { count } = await tx.jobApplication.updateMany({ where: { ...owned(userId, id), status: current.status }, data: { status: toStatus } });
    if (count !== 1) return false;
    await tx.applicationStatusHistory.create({ data: { jobApplicationId: id, fromStatus: current.status, toStatus, note } });
    return true;
  });

const funnelData = (userId: string) =>
  prisma.jobApplication.findMany({
    where: owned(userId),
    select: { status: true, statusHistory: { select: { toStatus: true, changedAt: true }, orderBy: { changedAt: "asc" } } },
  });

export type ApplicationRow = Awaited<ReturnType<typeof create>>;
export type ApplicationDetailRow = NonNullable<Awaited<ReturnType<typeof findById>>>;

export const applicationsRepository = {
  create,
  list,
  findById,
  update,
  findJobDescription,
  findJobContext,
  saveParsedJd,
  softDelete,
  linkResumeVersion,
  changeStatus,
  funnelData,
};
