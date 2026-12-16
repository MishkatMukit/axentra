import type { SkillMastery } from "@axentra/contracts";
import { analyticsRepository } from "./analytics.repository.js";

const listSkills = async (userId: string): Promise<SkillMastery[]> =>
  (await analyticsRepository.listMasteries(userId)).map((row) => ({
    skillTagSlug: row.skillTagSlug,
    displayName: row.skillTag.displayName,
    category: row.skillTag.category,
    ewmaScore: row.ewmaScore,
    sampleCount: row.sampleCount,
    lastAssessedAt: row.lastAssessedAt.toISOString(),
  }));

export const analyticsService = { listSkills };
