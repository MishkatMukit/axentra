import type {
  CreateInterviewInput,
  InterviewDetail,
  InterviewDifficulty,
  InterviewEvaluation,
  InterviewSkillBreakdown,
  InterviewSpeaker,
  InterviewSummary,
  ListInterviewsQuery,
  PageMeta,
  ProvisionInterviewResponse,
  ResumeInterviewResponse,
} from "@axentra/contracts";
import httpStatus from "http-status";
import config from "../../config/index.js";
import { voiceSession } from "../../infrastructure/ai/index.js";
import { compileInterviewerInstruction } from "../../infrastructure/ai/prompts/interviewSystem.js";
import { AppError } from "../../shared/errors.js";
import { publish } from "../../shared/event-bus.js";
import { applicationsFacade } from "../applications/index.js";
import { resumesFacade } from "../resumes/index.js";
import { type InterviewDetailRow, type InterviewListRow, interviewsRepository } from "./interviews.repository.js";
import { mintWsTicket } from "./wsTicket.js";

const toEvaluation = (row: NonNullable<InterviewDetailRow["evaluation"]>): InterviewEvaluation => ({
  id: row.id,
  promptVersion: row.promptVersion,
  technicalScore: row.technicalScore,
  problemSolvingScore: row.problemSolvingScore,
  communicationScore: row.communicationScore,
  clarityScore: row.clarityScore,
  jdRelevanceScore: row.jdRelevanceScore,
  overallScore: row.overallScore,
  skillBreakdown: row.skillBreakdownJson as InterviewSkillBreakdown[],
  strengths: row.strengths,
  weaknesses: row.weaknesses,
  improvementPlanMd: row.improvementPlanMd,
  createdAt: row.createdAt.toISOString(),
});

export const toInterviewDetail = (row: InterviewDetailRow): InterviewDetail => ({
  id: row.id,
  mode: row.mode,
  persona: row.persona,
  topic: row.topic,
  difficulty: row.difficulty as InterviewDifficulty,
  jobApplicationId: row.jobApplicationId,
  resumeVersionId: row.resumeVersionId,
  state: row.state,
  voiceProvider: row.voiceProvider,
  startedAt: row.startedAt?.toISOString() ?? null,
  endedAt: row.endedAt?.toISOString() ?? null,
  durationSeconds: row.durationSeconds,
  targetDurationSec: row.targetDurationSec,
  errorMessage: row.errorMessage,
  createdAt: row.createdAt.toISOString(),
  turns: row.turns.map((t) => ({
    id: t.id,
    sequenceNumber: t.sequenceNumber,
    speaker: t.speaker as InterviewSpeaker,
    transcriptText: t.transcriptText,
    startedOffsetMs: t.startedOffsetMs,
    endedOffsetMs: t.endedOffsetMs,
    createdAt: t.createdAt.toISOString(),
  })),
  evaluation: row.evaluation ? toEvaluation(row.evaluation) : null,
});

const toSummary = (row: InterviewListRow): InterviewSummary => ({
  id: row.id,
  mode: row.mode,
  persona: row.persona,
  topic: row.topic,
  difficulty: row.difficulty as InterviewDifficulty,
  jobApplicationId: row.jobApplicationId,
  resumeVersionId: row.resumeVersionId,
  state: row.state,
  voiceProvider: row.voiceProvider,
  startedAt: row.startedAt?.toISOString() ?? null,
  endedAt: row.endedAt?.toISOString() ?? null,
  durationSeconds: row.durationSeconds,
  targetDurationSec: row.targetDurationSec,
  overallScore: row.evaluation?.overallScore ?? null,
  turnCount: row._count.turns,
  errorMessage: row.errorMessage,
  createdAt: row.createdAt.toISOString(),
});

const provision = async (userId: string, input: CreateInterviewInput): Promise<ProvisionInterviewResponse> => {
  let job = null;
  if (input.jobApplicationId) {
    job = await applicationsFacade.getPrepContext(userId, input.jobApplicationId);
    if (!job) throw new AppError("Application not found", httpStatus.NOT_FOUND);
    if (input.mode === "JOB_POST_BASED" && !job.parsedJd && !job.jobDescriptionRaw) {
      throw new AppError("Add a job description to this application before starting a job-post interview", httpStatus.BAD_REQUEST);
    }
  }

  let resume = null;
  if (input.resumeVersionId) {
    resume = await resumesFacade.getResumeHighlights(userId, input.resumeVersionId);
    if (!resume) throw new AppError("Resume version not found", httpStatus.NOT_FOUND);
  }

  const systemInstruction = compileInterviewerInstruction({
    persona: input.persona,
    mode: input.mode,
    difficulty: input.difficulty,
    topic: input.topic,
    targetDurationSec: input.targetDurationSec,
    job,
    resume,
  });

  const credentials = await voiceSession.mintEphemeralSession({
    systemInstruction,
    voiceName: config.ai.gemini_voice_name,
    maxDurationSec: input.targetDurationSec,
  });

  const row = await interviewsRepository.createInterview({
    userId,
    mode: input.mode,
    persona: input.persona,
    topic: input.mode === "TOPIC_BASED" ? input.topic : undefined,
    difficulty: input.difficulty,
    jobApplicationId: input.jobApplicationId,
    resumeVersionId: input.resumeVersionId,
    voiceProvider: credentials.provider,
    targetDurationSec: input.targetDurationSec,
  });

  const ticket = await mintWsTicket(userId, row.id);
  return {
    interview: toInterviewDetail(row),
    voiceSession: credentials,
    ...ticket,
  };
};

const list = async (userId: string, query: ListInterviewsQuery): Promise<{ data: InterviewSummary[]; meta: PageMeta }> => {
  const { rows, total } = await interviewsRepository.listInterviews(userId, query);
  return { data: rows.map(toSummary), meta: { page: query.page, limit: query.limit, total } };
};

const get = async (userId: string, id: string): Promise<InterviewDetail> => {
  const row = await interviewsRepository.findDetail(userId, id);
  if (!row) throw new AppError("Interview not found", httpStatus.NOT_FOUND);
  return toInterviewDetail(row);
};

const end = async (userId: string, id: string): Promise<InterviewDetail> => {
  const res = await interviewsRepository.markCompleted(userId, id);
  if (res.kind === "NOT_FOUND") throw new AppError("Interview not found", httpStatus.NOT_FOUND);
  if (res.kind === "CONFLICT") throw new AppError("Interview has already ended", httpStatus.CONFLICT);
  await publish("interview.completed", { userId, interviewId: id });
  return toInterviewDetail(res.row);
};

const resume = async (userId: string, id: string): Promise<ResumeInterviewResponse> => {
  const res = await interviewsRepository.refreshForResume(userId, id);
  if (res.kind === "NOT_FOUND") throw new AppError("Interview not found", httpStatus.NOT_FOUND);
  if (res.kind === "EXPIRED") {
    await publish("interview.completed", { userId, interviewId: id });
    throw new AppError("Interview session timed out and is being evaluated", httpStatus.CONFLICT);
  }
  if (res.kind === "CONFLICT") {
    throw new AppError("Interview can no longer be resumed", httpStatus.CONFLICT);
  }

  const row = res.row;
  const [job, resumeHighlights] = await Promise.all([
    row.jobApplicationId ? applicationsFacade.getPrepContext(userId, row.jobApplicationId) : Promise.resolve(null),
    row.resumeVersionId ? resumesFacade.getResumeHighlights(userId, row.resumeVersionId) : Promise.resolve(null),
  ]);

  const systemInstruction = compileInterviewerInstruction({
    persona: row.persona,
    mode: row.mode,
    difficulty: row.difficulty,
    topic: row.topic,
    targetDurationSec: row.targetDurationSec,
    job,
    resume: resumeHighlights,
    priorTurns: row.turns.map((t) => ({ speaker: t.speaker, transcriptText: t.transcriptText })),
  });

  const credentials = await voiceSession.mintEphemeralSession({
    systemInstruction,
    voiceName: config.ai.gemini_voice_name,
    maxDurationSec: Math.max(120, row.targetDurationSec - row.durationSeconds),
  });
  const ticket = await mintWsTicket(userId, row.id);
  const lastAckedSequenceNumber = row.turns.reduce((max, t) => Math.max(max, t.sequenceNumber), 0);

  return {
    interview: toInterviewDetail(row),
    voiceSession: credentials,
    ...ticket,
    lastAckedSequenceNumber,
  };
};

const reEvaluate = async (userId: string, id: string): Promise<InterviewDetail> => {
  const res = await interviewsRepository.markForReEvaluation(userId, id);
  if (res.kind === "NOT_FOUND") throw new AppError("Interview not found", httpStatus.NOT_FOUND);
  if (res.kind === "NOT_ENDED") throw new AppError("End the interview before re-evaluating", httpStatus.CONFLICT);
  if (res.kind === "ALREADY_RUNNING") throw new AppError("Evaluation is already in progress", httpStatus.CONFLICT);
  await publish("interview.completed", { userId, interviewId: id });
  return toInterviewDetail(res.row);
};

export const interviewsService = { provision, list, get, end, resume, reEvaluate };
