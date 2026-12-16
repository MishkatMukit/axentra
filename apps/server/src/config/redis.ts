import { Redis } from "ioredis";
import config from "./index.js";
import { logger } from "./logger.js";

// Commands fail fast while disconnected instead of queueing, so callers can fail open
export const redis = new Redis(config.redis_url, {
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
});

redis.on("error", (err) => logger.warn({ err: err.message }, "redis error"));
