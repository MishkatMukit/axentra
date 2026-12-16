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

export const AiUsageQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
});

export const AiUsageModuleSchema = z.object({
  module: z.string(),
  calls: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  estimatedCostUsd: z.number(),
});

export const AiUsageDaySchema = z.object({
  date: z.string(),
  calls: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  estimatedCostUsd: z.number(),
});

export const AiUsageResponseSchema = z.object({
  days: z.number().int().positive(),
  totalCalls: z.number().int().nonnegative(),
  totalInputTokens: z.number().int().nonnegative(),
  totalOutputTokens: z.number().int().nonnegative(),
  totalCostUsd: z.number(),
  byModule: z.array(AiUsageModuleSchema),
  byDate: z.array(AiUsageDaySchema),
});

export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;
export type SkillMastery = z.infer<typeof SkillMasterySchema>;
export type ReadinessQuery = z.infer<typeof ReadinessQuerySchema>;
export type ReadinessSnapshot = z.infer<typeof ReadinessSnapshotSchema>;
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;
export type AiUsageQuery = z.infer<typeof AiUsageQuerySchema>;
export type AiUsageModule = z.infer<typeof AiUsageModuleSchema>;
export type AiUsageDay = z.infer<typeof AiUsageDaySchema>;
export type AiUsageResponse = z.infer<typeof AiUsageResponseSchema>;
