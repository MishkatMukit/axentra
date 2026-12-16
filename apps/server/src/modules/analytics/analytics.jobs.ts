import type { JobData } from "../../shared/event-bus.js";
import type { JobHandlers } from "../../shared/jobs.js";
import { interviewsFacade } from "../interviews/index.js";
import { prepFacade } from "../prep/index.js";
import { analyticsRepository } from "./analytics.repository.js";
import { analyticsService } from "./analytics.service.js";

type MasteryJobPayload = JobData<"prep.session_graded"> | JobData<"interview.evaluated">;

export const analyticsJobs: JobHandlers = {
  "analytics.update_mastery": {
    async run(data: MasteryJobPayload, log) {
      const source =
        "sessionId" in data
          ? await prepFacade.getGradedSkillScores(data.userId, data.sessionId)
          : await interviewsFacade.getEvaluatedSkillScores(data.userId, data.interviewId);

      if (source && source.scores.length > 0) {
        await analyticsRepository.applyMasterySamples(data.userId, source.assessedAt, source.scores);
        log.info({ samples: source.scores.length }, "skill mastery updated");
      } else {
        log.info("no graded skill samples found for mastery update");
      }

      const snapshot = await analyticsService.recalcReadiness(data.userId);
      log.info({ readiness: snapshot?.readinessScore ?? null }, "readiness updated after assessment");
    },
  },
  "analytics.recalc_readiness": {
    async run(data: JobData<"habit.day_updated"> | { userId: string }, log) {
      const snapshot = await analyticsService.recalcReadiness(data.userId);
      log.info({ readiness: snapshot?.readinessScore ?? null }, "readiness snapshot updated");
    },
  },
  "analytics.nightly_readiness": {
    async run(_data: Record<string, never>, log) {
      const userIds = await analyticsRepository.listActiveUserIds();
      let updated = 0;
      for (const userId of userIds) {
        const snapshot = await analyticsService.recalcReadiness(userId);
        if (snapshot) updated++;
      }
      log.info({ users: userIds.length, updated }, "nightly readiness snapshots updated");
    },
  },
};
