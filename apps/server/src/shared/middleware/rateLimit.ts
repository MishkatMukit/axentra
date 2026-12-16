import type { RequestHandler } from "express";
import httpStatus from "http-status";
import { randomUUID } from "node:crypto";
import { logger } from "../../config/logger.js";
import { redis } from "../../config/redis.js";
import { AppError } from "../errors.js";

type Options = { name: string; limit: number; windowMs: number };

// Sliding-window log (spec section 8): one sorted-set entry per request, keyed by client IP
export const rateLimit =
  ({ name, limit, windowMs }: Options): RequestHandler =>
  async (req, res, next) => {
    const key = `rl:${name}:${req.ip}`;
    const now = Date.now();
    let count: number;
    try {
      const results = await redis
        .multi()
        .zremrangebyscore(key, 0, now - windowMs)
        .zadd(key, now, `${now}:${randomUUID()}`)
        .zcard(key)
        .pexpire(key, windowMs)
        .exec();
      count = Number(results?.[2]?.[1] ?? 0);
    } catch (err) {
      // Fail open: a Redis outage should not lock everyone out of signing in
      logger.warn({ err: (err as Error).message, requestId: req.id }, "rate limiter unavailable");
      return next();
    }
    if (count > limit) {
      res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
      return next(new AppError("Too many requests, please try again later", httpStatus.TOO_MANY_REQUESTS));
    }
    next();
  };
