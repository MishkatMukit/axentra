import { llm } from "../../infrastructure/ai/index.js";
import { GENERATE_PREP_PROMPT } from "../../infrastructure/ai/prompts/generatePrep.js";
import { GRADE_PREP_PROMPT } from "../../infrastructure/ai/prompts/gradePrep.js";
import { type JobData, publish } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { analyticsFacade } from "../analytics/index.js";
import { combineGrades, normalizeGeneratedPrep, PrepGeneratedSchema, PrepGradedOpenSchema } from "./prep.helpers.js";
import { prepRepository } from "./prep.repository.js";

export const prepJobs: JobHandlers = {
  "prep.generate_session": {
    async run({ userId, sessionId }: JobData<"prep.session_requested">, log) {
      const session = await prepRepository.findSessionDetail(userId, sessionId);
      if (!session || session.status !== "GENERATING") return log.info("prep session missing or already generated");

      const generated = await llm.generateStructured({
        promptVersion: GENERATE_PREP_PROMPT.version,
        systemPrompt: GENERATE_PREP_PROMPT.system,
        userPayload: {
          mode: session.mode,
          difficulty: session.difficulty,
          topicQuery: session.topicQuery,
        },
        outputSchema: PrepGeneratedSchema,
        userId,
        module: "prep",
        operation: "generate_session",
      });

      const normalized = normalizeGeneratedPrep(generated);
      const saved = await prepRepository.completeGeneration(
        userId,
        sessionId,
        normalized.title,
        normalized.studyBriefMd,
        normalized.items,
      );
      if (!saved) return log.info("prep session state changed while generating");

      if (normalized.skillNames.length > 0) {
        await analyticsFacade.upsertSkillTags(normalized.skillNames);
      }
      log.info({ items: normalized.items.length }, "prep session generated");
    },
    async onFinalFailure({ userId, sessionId }: JobData<"prep.session_requested">, errorMessage) {
      await prepRepository.failGeneration(userId, sessionId, errorMessage);
    },
  },

  "prep.grade_session": {
    async run({ userId, sessionId }: JobData<"prep.session_submitted">, log) {
      const session = await prepRepository.findSessionDetail(userId, sessionId);
      if (!session || session.status !== "SUBMITTED") return log.info("prep session missing or not awaiting grading");

      const openToGrade = session.items.filter((i) => i.questionType !== "MCQ" && Boolean(i.userResponse?.trim()));
      const openEvaluations =
        openToGrade.length > 0
          ? (
              await llm.generateStructured({
                promptVersion: GRADE_PREP_PROMPT.version,
                systemPrompt: GRADE_PREP_PROMPT.system,
                userPayload: {
                  items: openToGrade.map((i) => ({
                    itemId: i.id,
                    questionType: i.questionType,
                    promptText: i.promptText,
                    referenceAnswer: i.referenceAnswer,
                    userResponse: i.userResponse,
                  })),
                },
                outputSchema: PrepGradedOpenSchema,
                userId,
                module: "prep",
                operation: "grade_session",
              })
            ).evaluations
          : [];

      const { grades, overallScore } = combineGrades(session.items, openEvaluations);
      const saved = await prepRepository.completeGrading(userId, sessionId, overallScore, grades);
      if (!saved) return log.info("prep session state changed while grading");

      await publish("prep.session_graded", { userId, sessionId });
      log.info({ overallScore, graded: grades.length }, "prep session graded");
    },
    async onFinalFailure({ userId, sessionId }: JobData<"prep.session_submitted">, errorMessage) {
      await prepRepository.failGrading(userId, sessionId, errorMessage);
    },
  },
};
