import { Worker } from "bullmq";
import { logger } from "./config/logger.js";
import { analyticsJobs } from "./modules/analytics/analytics.jobs.js";
import { applicationsJobs } from "./modules/applications/applications.jobs.js";
import { interviewsJobs } from "./modules/interviews/interviews.jobs.js";
import { prepJobs } from "./modules/prep/prep.jobs.js";
import { resumesJobs } from "./modules/resumes/resumes.jobs.js";
import { prisma } from "./config/prisma.js";
import { redis } from "./config/redis.js";
import { handleFailure, type JobHandlers, runJob } from "./shared/jobs.js";
import { closeQueues, getQueue, QUEUES, type QueueName, workerConnection } from "./shared/queue.js";

// Process 2 (spec section 2). Each module's *.jobs.ts handlers are registered here.
const handlers: JobHandlers = { ...applicationsJobs, ...resumesJobs, ...prepJobs, ...interviewsJobs, ...analyticsJobs };

const workers = (Object.keys(QUEUES) as QueueName[]).map((name) => {
  const worker = new Worker(name, (job) => runJob(handlers, job, QUEUES[name].timeoutMs), {
    connection: workerConnection(),
    concurrency: QUEUES[name].concurrency,
  });
  worker.on("failed", (job, err) => void handleFailure(handlers, job, err));
  worker.on("error", (err) => logger.warn({ err: err.message, queue: name }, "worker error"));
  return worker;
});

redis.once("ready", () => {
  logger.info({ queues: Object.keys(QUEUES) }, "worker ready (redis connected)");
  const maintenance = getQueue("maintenance");
  void maintenance
    .upsertJobScheduler("interviews-watchdog", { every: 60_000 }, { name: "interviews.watchdog", data: {} })
    .catch((err) => logger.warn({ err: (err as Error).message }, "failed to schedule interviews.watchdog"));
  void maintenance
    .upsertJobScheduler("analytics-nightly-readiness", { pattern: "0 2 * * *" }, { name: "analytics.nightly_readiness", data: {} })
    .catch((err) => logger.warn({ err: (err as Error).message }, "failed to schedule analytics.nightly_readiness"));
});

const shutdown = async (signal: string) => {
  logger.info(`${signal} received, stopping worker`);
  await Promise.all(workers.map((w) => w.close()));
  await closeQueues();
  redis.disconnect();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
