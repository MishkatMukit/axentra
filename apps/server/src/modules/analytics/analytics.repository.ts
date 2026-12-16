import { prisma } from "../../config/prisma.js";

// Idempotent: existing slugs are left as they are
const createSkillTags = (tags: { slug: string; displayName: string; category: string }[]) =>
  prisma.skillTag.createMany({ data: tags, skipDuplicates: true });

export const analyticsRepository = { createSkillTags };
