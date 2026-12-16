import { logger } from "../config/logger.js";
import { requestContext } from "./middleware/requestId.js";
import { getQueue, type QueueName } from "./queue.js";

// Spec section 6 domain event catalog. Each event is added with the step that publishes it.
export type DomainEvents = {
  "application.jd_updated": { userId: string; applicationId: string };
  "resume.version_created": { userId: string; versionId: string };
  "resume.tailor_requested": { userId: string; runId: string };
  "prep.session_requested": { userId: string; sessionId: string };
  "prep.session_submitted": { userId: string; sessionId: string };
  "prep.session_graded": { userId: string; sessionId: string };
  "interview.completed": { userId: string; interviewId: string };
  "interview.evaluated": { userId: string; interviewId: string };
  "habit.day_updated": { userId: string; habitId: string; localDate: string };
};
export type EventName = keyof DomainEvents;
export type JobData<E extends EventName> = DomainEvents[E] & { requestId?: string };

// Event -> consumer job. shortcut: null routes nowhere until the consumer exists (habit.day_updated -> analytics.recalc_readiness lands in M5).
export const ROUTES: { [E in EventName]: { queue: QueueName; job: string } | null } = {
  "application.jd_updated": { queue: "ai-heavy", job: "applications.parse_jd" },
  "resume.version_created": { queue: "document-render", job: "resumes.compile_pdf" },
  "resume.tailor_requested": { queue: "ai-heavy", job: "resumes.run_tailor" },
  "prep.session_requested": { queue: "ai-heavy", job: "prep.generate_session" },
  "prep.session_submitted": { queue: "ai-heavy", job: "prep.grade_session" },
  "prep.session_graded": { queue: "analytics-rollup", job: "analytics.update_mastery" },
  "interview.completed": { queue: "ai-heavy", job: "interviews.evaluate" },
  "interview.evaluated": { queue: "analytics-rollup", job: "analytics.update_mastery" },
  "habit.day_updated": { queue: "analytics-rollup", job: "analytics.recalc_readiness" },
};

// Called after the DB write commits. The HTTP requestId rides in the job data so worker logs correlate (spec section 9).
export const publish = async <E extends EventName>(event: E, payload: DomainEvents[E]): Promise<void> => {
  const route = ROUTES[event];
  if (!route) return;
  const requestId = requestContext.getStore()?.requestId;
  try {
    await getQueue(route.queue).add(route.job, { ...payload, requestId });
  } catch (err) {
    // shortcut: no outbox, so an event is lost if Redis is down right after the commit; add a transactional outbox if lost jobs start to matter
    logger.error({ err, event, requestId }, "event publish failed");
  }
};
