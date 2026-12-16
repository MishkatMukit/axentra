import { prisma } from "../../config/prisma.js";
import { nextEwma } from "./ewma.js";
import type { ReadinessCalculation } from "./readiness.js";

const dateOnly = (d: string) => new Date(`${d}T00:00:00.000Z`);

// Idempotent: existing slugs are left as they are
const createSkillTags = (tags: { slug: string; displayName: string; category: string }[]) =>
  prisma.skillTag.createMany({ data: tags, skipDuplicates: true });

const applyMasterySamples = (userId: string, assessedAt: Date, samples: { skillSlug: string; score: number }[]) =>
  prisma.$transaction(async (tx) => {
    const uniqueSlugs = [...new Set(samples.map((s) => s.skillSlug))];
    if (uniqueSlugs.length === 0) return;

    await tx.skillTag.createMany({
      data: uniqueSlugs.map((slug) => ({ slug, displayName: slug, category: "uncategorized" })),
      skipDuplicates: true,
    });

    for (const sample of samples) {
      const existing = await tx.userSkillMastery.findUnique({
        where: { userId_skillTagSlug: { userId, skillTagSlug: sample.skillSlug } },
      });
      const updated = nextEwma(existing?.ewmaScore ?? null, existing?.sampleCount ?? 0, sample.score);
      await tx.userSkillMastery.upsert({
        where: { userId_skillTagSlug: { userId, skillTagSlug: sample.skillSlug } },
        create: {
          userId,
          skillTagSlug: sample.skillSlug,
          ewmaScore: updated.ewmaScore,
          sampleCount: updated.sampleCount,
          lastAssessedAt: assessedAt,
        },
        update: {
          ewmaScore: updated.ewmaScore,
          sampleCount: updated.sampleCount,
          lastAssessedAt: assessedAt,
        },
      });
    }
  });

const listMasteries = (userId: string) =>
  prisma.userSkillMastery.findMany({
    where: { userId },
    orderBy: [{ ewmaScore: "asc" }, { sampleCount: "desc" }],
    include: { skillTag: { select: { displayName: true, category: true } } },
  });

const findWeakestSkills = (userId: string, limit: number) =>
  prisma.userSkillMastery.findMany({
    where: { userId },
    orderBy: [{ ewmaScore: "asc" }, { sampleCount: "desc" }],
    take: limit,
    include: { skillTag: { select: { displayName: true } } },
  });

const upsertReadinessSnapshot = (
  userId: string,
  snapshotDate: string,
  data: ReadinessCalculation & { weakestSkills: string[] },
) => {
  const date = dateOnly(snapshotDate);
  return prisma.readinessSnapshot.upsert({
    where: { userId_snapshotDate: { userId, snapshotDate: date } },
    create: { userId, snapshotDate: date, ...data },
    update: data,
  });
};

const deleteReadinessSnapshot = (userId: string, snapshotDate: string) =>
  prisma.readinessSnapshot.deleteMany({
    where: { userId, snapshotDate: dateOnly(snapshotDate) },
  });

const findLatestReadinessSnapshot = (userId: string) =>
  prisma.readinessSnapshot.findFirst({
    where: { userId },
    orderBy: { snapshotDate: "desc" },
  });

const listReadinessSnapshots = (userId: string, sinceDate: string) =>
  prisma.readinessSnapshot.findMany({
    where: { userId, snapshotDate: { gte: dateOnly(sinceDate) } },
    orderBy: { snapshotDate: "asc" },
  });

const listActiveUserIds = async () =>
  (await prisma.user.findMany({ where: { isActive: true }, select: { id: true } })).map((u) => u.id);

const listAiExecutionLogsSince = (userId: string, since: Date) =>
  prisma.aiExecutionLog.findMany({
    where: { userId, createdAt: { gte: since } },
    orderBy: { createdAt: "asc" },
    select: { module: true, inputTokens: true, outputTokens: true, estimatedCostUsd: true, createdAt: true },
  });

export type ReadinessSnapshotRow = Awaited<ReturnType<typeof upsertReadinessSnapshot>>;

export const analyticsRepository = {
  createSkillTags,
  applyMasterySamples,
  listMasteries,
  findWeakestSkills,
  upsertReadinessSnapshot,
  deleteReadinessSnapshot,
  findLatestReadinessSnapshot,
  listReadinessSnapshots,
  listActiveUserIds,
  listAiExecutionLogsSince,
};
