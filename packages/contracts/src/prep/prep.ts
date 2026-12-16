import { z } from "zod";
import { PaginationQuerySchema } from "../common/pagination.ts";

export const PREP_MODES = ["GENERIC", "TOPIC_BASED", "JOB_POST_BASED"] as const;
export const SESSION_STATUSES = ["GENERATING", "IN_PROGRESS", "SUBMITTED", "GRADED", "FAILED"] as const;
export const PREP_DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export const PREP_QUESTION_TYPES = ["MCQ", "SHORT_ANSWER", "SYSTEM_DESIGN", "CODE_REVIEW", "BEHAVIORAL"] as const;

export const PrepModeSchema = z.enum(PREP_MODES);
export const SessionStatusSchema = z.enum(SESSION_STATUSES);
export const PrepDifficultySchema = z.enum(PREP_DIFFICULTIES);
export const PrepQuestionTypeSchema = z.enum(PREP_QUESTION_TYPES);

export const CreatePrepSessionSchema = z
  .object({
    mode: PrepModeSchema,
    topicQuery: z.string().trim().min(2, "Topic must be at least 2 characters").max(200).optional(),
    jobApplicationId: z.string().trim().min(1, "Application is required").optional(),
    difficulty: PrepDifficultySchema.default("MEDIUM"),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "TOPIC_BASED" && !v.topicQuery) {
      ctx.addIssue({ code: "custom", path: ["topicQuery"], message: "Topic query is required for topic prep" });
    }
    if (v.mode === "JOB_POST_BASED" && !v.jobApplicationId) {
      ctx.addIssue({ code: "custom", path: ["jobApplicationId"], message: "Application is required for job-post prep" });
    }
  });

export const ListPrepSessionsQuerySchema = PaginationQuerySchema.extend({
  mode: PrepModeSchema.optional(),
  status: SessionStatusSchema.optional(),
  jobApplicationId: z.string().trim().min(1).optional(),
});

export const SavePrepResponseSchema = z.object({
  userResponse: z.string().trim().max(8000),
});

// Confidentiality rule (spec section 5.4): public items omit referenceAnswer, score, and aiFeedback
export const PrepItemPublicSchema = z.object({
  id: z.string(),
  orderIndex: z.number().int(),
  questionType: PrepQuestionTypeSchema,
  skillTagSlug: z.string().nullable(),
  promptText: z.string(),
  options: z.array(z.string()).nullable(),
  userResponse: z.string().nullable(),
  answeredAt: z.string().nullable(),
});

export const PrepItemGradedSchema = PrepItemPublicSchema.extend({
  referenceAnswer: z.string(),
  score: z.number().int().nullable(),
  aiFeedback: z.string().nullable(),
});

const PrepSessionBaseSchema = z.object({
  id: z.string(),
  mode: PrepModeSchema,
  title: z.string(),
  topicQuery: z.string().nullable(),
  jobApplicationId: z.string().nullable(),
  difficulty: PrepDifficultySchema,
  overallScore: z.number().nullable(),
  studyBriefMd: z.string().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
});

export const PrepSessionSummarySchema = PrepSessionBaseSchema.omit({ studyBriefMd: true }).extend({
  status: SessionStatusSchema,
  itemCount: z.number().int(),
});

export const PrepSessionDetailSchema = z.discriminatedUnion("status", [
  PrepSessionBaseSchema.extend({ status: z.literal("GENERATING"), items: z.array(PrepItemPublicSchema) }),
  PrepSessionBaseSchema.extend({ status: z.literal("IN_PROGRESS"), items: z.array(PrepItemPublicSchema) }),
  PrepSessionBaseSchema.extend({ status: z.literal("SUBMITTED"), items: z.array(PrepItemPublicSchema) }),
  PrepSessionBaseSchema.extend({ status: z.literal("FAILED"), items: z.array(PrepItemPublicSchema) }),
  PrepSessionBaseSchema.extend({ status: z.literal("GRADED"), items: z.array(PrepItemGradedSchema) }),
]);

export type PrepMode = z.infer<typeof PrepModeSchema>;
export type SessionStatus = z.infer<typeof SessionStatusSchema>;
export type PrepDifficulty = z.infer<typeof PrepDifficultySchema>;
export type PrepQuestionType = z.infer<typeof PrepQuestionTypeSchema>;
export type CreatePrepSessionInput = z.infer<typeof CreatePrepSessionSchema>;
export type ListPrepSessionsQuery = z.infer<typeof ListPrepSessionsQuerySchema>;
export type SavePrepResponseInput = z.infer<typeof SavePrepResponseSchema>;
export type PrepItemPublicDto = z.infer<typeof PrepItemPublicSchema>;
export type PrepItemGradedDto = z.infer<typeof PrepItemGradedSchema>;
export type PrepSessionSummary = z.infer<typeof PrepSessionSummarySchema>;
export type PrepSessionDetail = z.infer<typeof PrepSessionDetailSchema>;
