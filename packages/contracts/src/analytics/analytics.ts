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

export const ReadinessQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export const ReadinessSnapshotSchema = z.object({
  snapshotDate: z.string(),
  interviewComponent: z.number().nullable(),
  prepComponent: z.number().nullable(),
  habitComponent: z.number().nullable(),
  readinessScore: z.number(),
  confidenceLevel: ConfidenceLevelSchema,
  weakestSkills: z.array(z.string()),
});

export const ReadinessResponseSchema = z.object({
  current: ReadinessSnapshotSchema.nullable(),
  history: z.array(ReadinessSnapshotSchema),
});

export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;
export type SkillMastery = z.infer<typeof SkillMasterySchema>;
export type ReadinessQuery = z.infer<typeof ReadinessQuerySchema>;
export type ReadinessSnapshot = z.infer<typeof ReadinessSnapshotSchema>;
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
