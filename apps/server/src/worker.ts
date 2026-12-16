import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { redis } from "./config/redis.js";

// Process 2 (spec section 2): consumes background queues. Queue workers are registered here from plan step 3.1.
redis.once("ready", () => logger.info("worker ready (redis connected)"));

const shutdown = async (signal: string) => {
  logger.info(`${signal} received, stopping worker`);
  redis.disconnect();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
