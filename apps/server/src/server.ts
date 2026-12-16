import { createApp } from "./app.js";
import config from "./config/index.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { analyticsJobs } from "./modules/analytics/analytics.jobs.js";
import { applicationsJobs } from "./modules/applications/applications.jobs.js";
import { interviewsJobs } from "./modules/interviews/interviews.jobs.js";
import { attachInterviewWs } from "./modules/interviews/interviews.ws.js";
import { prepJobs } from "./modules/prep/prep.jobs.js";
import { resumesJobs } from "./modules/resumes/resumes.jobs.js";
import { closeQueues, registerJobHandlers, startMaintenanceSchedulers } from "./shared/queue.js";

registerJobHandlers({ ...applicationsJobs, ...resumesJobs, ...prepJobs, ...interviewsJobs, ...analyticsJobs });

const server = createApp().listen(config.port, () => {
  logger.info(`API listening on http://localhost:${config.port}`);
  startMaintenanceSchedulers();
});
const wss = attachInterviewWs(server);

const shutdown = (signal: string) => {
  logger.info(`${signal} received, closing server`);
  wss.close();
  server.close(async () => {
    await closeQueues();
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
