import { z } from "zod";
import { PaginationQuerySchema } from "../common/pagination.ts";

export const INTERVIEW_MODES = ["GENERIC", "TOPIC_BASED", "JOB_POST_BASED"] as const;
export const INTERVIEW_STATES = ["PROVISIONED", "LIVE", "COMPLETED", "EVALUATING", "EVALUATED", "FAILED"] as const;
export const INTERVIEW_SPEAKERS = ["INTERVIEWER", "CANDIDATE"] as const;
export const INTERVIEW_DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;

export const InterviewModeSchema = z.enum(INTERVIEW_MODES);
export const InterviewStateSchema = z.enum(INTERVIEW_STATES);
export const InterviewSpeakerSchema = z.enum(INTERVIEW_SPEAKERS);
export const InterviewDifficultySchema = z.enum(INTERVIEW_DIFFICULTIES);

export const CreateInterviewSchema = z
  .object({
    mode: InterviewModeSchema,
    persona: z.string().trim().min(2, "Persona is required").max(80).default("Senior Software Engineer"),
    topic: z.string().trim().min(2, "Topic must be at least 2 characters").max(200).optional(),
    difficulty: InterviewDifficultySchema.default("MEDIUM"),
    jobApplicationId: z.string().trim().min(1).optional(),
    resumeVersionId: z.string().trim().min(1).optional(),
    targetDurationSec: z.number().int().min(120).max(2700).default(600),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "TOPIC_BASED" && !v.topic) {
      ctx.addIssue({ code: "custom", path: ["topic"], message: "Topic is required for topic-based interviews" });
    }
    if (v.mode === "JOB_POST_BASED" && !v.jobApplicationId) {
      ctx.addIssue({ code: "custom", path: ["jobApplicationId"], message: "Application is required for job-post interviews" });
    }
  });

export const ListInterviewsQuerySchema = PaginationQuerySchema.extend({
  mode: InterviewModeSchema.optional(),
  state: InterviewStateSchema.optional(),
  jobApplicationId: z.string().trim().min(1).optional(),
});

export const InterviewTurnSchema = z.object({
  id: z.string(),
  sequenceNumber: z.number().int().nonnegative(),
  speaker: InterviewSpeakerSchema,
  transcriptText: z.string(),
  startedOffsetMs: z.number().int().nonnegative(),
  endedOffsetMs: z.number().int().nonnegative().nullable(),
  createdAt: z.string(),
});

export const InterviewSkillBreakdownSchema = z.object({
  skillSlug: z.string(),
  score: z.number().int().min(0).max(100),
  note: z.string(),
});

export const InterviewEvaluationSchema = z.object({
  id: z.string(),
  promptVersion: z.string(),
  technicalScore: z.number().int().min(0).max(100),
  problemSolvingScore: z.number().int().min(0).max(100),
  communicationScore: z.number().int().min(0).max(100),
  clarityScore: z.number().int().min(0).max(100),
  jdRelevanceScore: z.number().int().min(0).max(100),
  overallScore: z.number(),
  skillBreakdown: z.array(InterviewSkillBreakdownSchema),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  improvementPlanMd: z.string(),
  createdAt: z.string(),
});

export const InterviewSummarySchema = z.object({
  id: z.string(),
  mode: InterviewModeSchema,
  persona: z.string(),
  topic: z.string().nullable(),
  difficulty: InterviewDifficultySchema,
  jobApplicationId: z.string().nullable(),
  resumeVersionId: z.string().nullable(),
  state: InterviewStateSchema,
  voiceProvider: z.string(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  durationSeconds: z.number().int(),
  targetDurationSec: z.number().int(),
  overallScore: z.number().nullable(),
  turnCount: z.number().int(),
  errorMessage: z.string().nullable(),
  createdAt: z.string(),
});

export const InterviewDetailSchema = InterviewSummarySchema.omit({ turnCount: true, overallScore: true }).extend({
  turns: z.array(InterviewTurnSchema),
  evaluation: InterviewEvaluationSchema.nullable(),
});

export const VoiceSessionCredentialsSchema = z.object({
  provider: z.literal("GEMINI_LIVE"),
  model: z.string(),
  ephemeralToken: z.string(),
  expiresAt: z.string(),
  voiceName: z.string(),
});

export const ProvisionInterviewResponseSchema = z.object({
  interview: InterviewDetailSchema,
  voiceSession: VoiceSessionCredentialsSchema,
  wsTicket: z.string(),
  wsTicketExpiresAt: z.string(),
});

export const ResumeInterviewResponseSchema = ProvisionInterviewResponseSchema.extend({
  lastAckedSequenceNumber: z.number().int().nonnegative(),
});

// Client -> Server WebSocket messages (/ws/interviews/:id)
export const WsClientMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("session.started"), clientTimestamp: z.string() }),
  z.object({
    type: z.literal("turn.finalized"),
    sequenceNumber: z.number().int().positive(),
    speaker: InterviewSpeakerSchema,
    transcriptText: z.string().trim().min(1).max(8000),
    startedOffsetMs: z.number().int().nonnegative(),
    endedOffsetMs: z.number().int().nonnegative().nullable().optional(),
  }),
  z.object({ type: z.literal("session.heartbeat"), elapsedSeconds: z.number().int().nonnegative() }),
]);

// Server -> Client WebSocket messages
export const WsServerMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("turn.acked"), sequenceNumber: z.number().int().positive() }),
  z.object({ type: z.literal("session.time_warning"), remainingSeconds: z.number().int().nonnegative() }),
  z.object({ type: z.literal("session.error"), code: z.string(), message: z.string() }),
]);

export type InterviewMode = z.infer<typeof InterviewModeSchema>;
export type InterviewState = z.infer<typeof InterviewStateSchema>;
export type InterviewSpeaker = z.infer<typeof InterviewSpeakerSchema>;
export type InterviewDifficulty = z.infer<typeof InterviewDifficultySchema>;
export type CreateInterviewInput = z.infer<typeof CreateInterviewSchema>;
export type ListInterviewsQuery = z.infer<typeof ListInterviewsQuerySchema>;
export type InterviewTurn = z.infer<typeof InterviewTurnSchema>;
export type InterviewSkillBreakdown = z.infer<typeof InterviewSkillBreakdownSchema>;
export type InterviewEvaluation = z.infer<typeof InterviewEvaluationSchema>;
export type InterviewSummary = z.infer<typeof InterviewSummarySchema>;
export type InterviewDetail = z.infer<typeof InterviewDetailSchema>;
export type VoiceSessionCredentials = z.infer<typeof VoiceSessionCredentialsSchema>;
export type ProvisionInterviewResponse = z.infer<typeof ProvisionInterviewResponseSchema>;
export type ResumeInterviewResponse = z.infer<typeof ResumeInterviewResponseSchema>;
export type WsClientMessage = z.infer<typeof WsClientMessageSchema>;
export type WsServerMessage = z.infer<typeof WsServerMessageSchema>;
