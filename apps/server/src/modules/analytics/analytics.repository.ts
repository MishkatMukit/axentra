import { prisma } from "../../config/prisma.js";
import { nextEwma } from "./ewma.js";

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

export const analyticsRepository = {
  createSkillTags,
  applyMasterySamples,
  listMasteries,
  findWeakestSkills,
};
