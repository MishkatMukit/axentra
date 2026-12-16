import { llm } from "../../infrastructure/ai/index.js";
import { GENERATE_PREP_PROMPT } from "../../infrastructure/ai/prompts/generatePrep.js";
import type { JobData } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { analyticsFacade } from "../analytics/index.js";
import { normalizeGeneratedPrep, PrepGeneratedSchema } from "./prep.helpers.js";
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
};
