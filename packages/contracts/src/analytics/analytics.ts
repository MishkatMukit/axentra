import { z } from "zod";

export const CONFIDENCE_LEVELS = ["LOW", "MEDIUM", "HIGH"] as const;
export const ConfidenceLevelSchema = z.enum(CONFIDENCE_LEVELS);

export const SkillMasterySchema = z.object({
  skillTagSlug: z.string(),
  displayName: z.string(),
  category: z.string(),
  ewmaScore: z.number(),
  sampleCount: z.number().int().nonnegative(),
  lastAssessedAt: z.string(),
});

export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;
export type SkillMastery = z.infer<typeof SkillMasterySchema>;
