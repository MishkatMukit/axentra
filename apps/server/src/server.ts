import { createApp } from "./app.js";
import config from "./config/index.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { attachInterviewWs } from "./modules/interviews/interviews.ws.js";

const server = createApp().listen(config.port, () => {
  logger.info(`API listening on http://localhost:${config.port}`);
});
const wss = attachInterviewWs(server);

const shutdown = (signal: string) => {
  logger.info(`${signal} received, closing server`);
  wss.close();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
