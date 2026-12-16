import type { JobData } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { interviewsFacade } from "../interviews/index.js";
import { prepFacade } from "../prep/index.js";
import { analyticsRepository } from "./analytics.repository.js";

type MasteryJobPayload = JobData<"prep.session_graded"> | JobData<"interview.evaluated">;

export const analyticsJobs: JobHandlers = {
  "analytics.update_mastery": {
    async run(data: MasteryJobPayload, log) {
      const source =
        "sessionId" in data
          ? await prepFacade.getGradedSkillScores(data.userId, data.sessionId)
          : await interviewsFacade.getEvaluatedSkillScores(data.userId, data.interviewId);

      if (!source || source.scores.length === 0) {
        return log.info("no graded skill samples found for mastery update");
      }

      await analyticsRepository.applyMasterySamples(data.userId, source.assessedAt, source.scores);
      log.info({ samples: source.scores.length }, "skill mastery updated");
    },
  },
};
