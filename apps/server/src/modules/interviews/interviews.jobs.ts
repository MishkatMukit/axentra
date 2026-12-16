import { llm } from "../../infrastructure/ai/index.js";
import { EVALUATE_INTERVIEW_PROMPT } from "../../infrastructure/ai/prompts/evaluateInterview.js";
import { type JobData, publish } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { analyticsFacade } from "../analytics/index.js";
import { applicationsFacade } from "../applications/index.js";
import { interviewsRepository } from "./interviews.repository.js";
import { InterviewEvaluationLlmSchema, normalizeEvaluation } from "./rubric.js";

export const interviewsJobs: JobHandlers = {
  "interviews.evaluate": {
    async run({ userId, interviewId }: JobData<"interview.completed">, log) {
      const interview = await interviewsRepository.claimForEvaluation(userId, interviewId);
      if (!interview) return log.info("interview missing or not ready for evaluation");

      if (interview.turns.length === 0) {
        const emptySaved = await interviewsRepository.saveEvaluation(userId, interviewId, {
          promptVersion: EVALUATE_INTERVIEW_PROMPT.version,
          technicalScore: 0,
          problemSolvingScore: 0,
          communicationScore: 0,
          clarityScore: 0,
          jdRelevanceScore: 0,
          overallScore: 0,
          skillBreakdown: [],
          strengths: ["Session provisioned and closed cleanly."],
          weaknesses: ["No spoken interview turns were captured during the session."],
          improvementPlanMd: "- Complete a full voice session with at least several back-and-forth turns before evaluating.",
        });
        if (emptySaved) await publish("interview.evaluated", { userId, interviewId });
        return log.info("evaluated empty interview with baseline zero score");
      }

      const job = interview.jobApplicationId ? await applicationsFacade.getPrepContext(userId, interview.jobApplicationId) : null;
      const raw = await llm.generateStructured({
        promptVersion: EVALUATE_INTERVIEW_PROMPT.version,
        systemPrompt: EVALUATE_INTERVIEW_PROMPT.system,
        userPayload: {
          mode: interview.mode,
          persona: interview.persona,
          topic: interview.topic,
          difficulty: interview.difficulty,
          durationSeconds: interview.durationSeconds,
          job: job ? { companyName: job.companyName, position: job.position, parsedJd: job.parsedJd, missingKeywords: job.missingKeywords } : null,
          transcript: interview.turns.map((t) => ({
            seq: t.sequenceNumber,
            speaker: t.speaker,
            offsetMs: t.startedOffsetMs,
            text: t.transcriptText,
          })),
        },
        outputSchema: InterviewEvaluationLlmSchema,
        userId,
        module: "interviews",
        operation: "evaluate_interview",
      });

      const normalized = normalizeEvaluation(raw);
      const saved = await interviewsRepository.saveEvaluation(userId, interviewId, {
        promptVersion: EVALUATE_INTERVIEW_PROMPT.version,
        ...normalized,
      });
      if (!saved) return log.info("interview state changed while evaluating");

      if (normalized.skillNames.length > 0) {
        await analyticsFacade.upsertSkillTags(normalized.skillNames);
      }
      await publish("interview.evaluated", { userId, interviewId });
      log.info({ overallScore: normalized.overallScore, skills: normalized.skillBreakdown.length }, "interview evaluated");
    },
    async onFinalFailure({ userId, interviewId }: JobData<"interview.completed">, errorMessage) {
      await interviewsRepository.failEvaluation(userId, interviewId, errorMessage);
    },
  },

  "interviews.watchdog": {
    async run(_data: Record<string, never>, log) {
      const staleBefore = new Date(Date.now() - 90_000);
      const closed = await interviewsRepository.closeStaleLive(staleBefore);
      for (const item of closed) {
        await publish("interview.completed", { userId: item.userId, interviewId: item.id });
      }
      if (closed.length > 0) {
        log.info({ closed: closed.length }, "closed silent live interviews via watchdog");
      }
    },
  },
};
