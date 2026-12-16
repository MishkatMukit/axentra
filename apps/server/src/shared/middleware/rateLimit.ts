import type { RequestHandler } from "express";
import httpStatus from "http-status";
import { AppError } from "../errors.js";

type Options = { name: string; limit: number; windowMs: number };

const windows = new Map<string, number[]>();

export const clearRateLimitStore = () => windows.clear();

// Sliding-window log (spec section 8): timestamps within windowMs, keyed by client IP
export const rateLimit =
  ({ name, limit, windowMs }: Options): RequestHandler =>
  (req, res, next) => {
    const key = `rl:${name}:${req.ip}`;
    const now = Date.now();
    const cutoff = now - windowMs;

    if (windows.size > 5000) {
      for (const [k, hits] of windows) {
        if ((hits.at(-1) ?? 0) <= cutoff) windows.delete(k);
      }
    }

    const active = (windows.get(key) ?? []).filter((ts) => ts > cutoff);
    active.push(now);
    windows.set(key, active);

    if (active.length > limit) {
      res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
      return next(new AppError("Too many requests, please try again later", httpStatus.TOO_MANY_REQUESTS));
    }
    next();
  };
