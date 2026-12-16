import type { RequestHandler } from "express";
import httpStatus from "http-status";
import { AppError } from "../errors.js";

const TTL_MS = 24 * 60 * 60 * 1000;
// Guards the window between the first request starting and its response being cached
const LOCK_MS = 120 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Cached = { status: number; body: unknown };
type Entry =
  | { state: "pending"; expiresAt: number }
  | { state: "done"; value: Cached; expiresAt: number };

const entries = new Map<string, Entry>();

const pruneExpired = (now: number) => {
  for (const [k, entry] of entries) {
    if (entry.expiresAt <= now) entries.delete(k);
  }
};

export const clearIdempotencyStore = () => entries.clear();

// Spec section 7: [Idempotent] endpoints need an Idempotency-Key UUID; the response is cached for 24h
// per (userId, route, key) and replayed for retries. Mount after `auth`.
export const idempotency: RequestHandler = (req, res, next) => {
  const key = req.get("idempotency-key");
  if (!key || !UUID.test(key)) {
    return next(new AppError("Idempotency-Key header (UUID) is required", httpStatus.BAD_REQUEST));
  }
  const cacheKey = `idem:${req.user!.id}:${req.method}:${req.baseUrl}${req.path}:${key.toLowerCase()}`;
  const now = Date.now();
  if (entries.size > 1000) pruneExpired(now);

  const existing = entries.get(cacheKey);
  if (existing && existing.expiresAt > now) {
    if (existing.state === "done") {
      res.setHeader("Idempotent-Replayed", "true");
      return res.status(existing.value.status).json(existing.value.body);
    }
    return next(new AppError("A request with this Idempotency-Key is still being processed", httpStatus.CONFLICT));
  }

  entries.set(cacheKey, { state: "pending", expiresAt: now + LOCK_MS });

  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    const status = res.statusCode;
    // Server errors are not cached, so the client can retry with the same key
    if (status < 500) {
      entries.set(cacheKey, { state: "done", value: { status, body }, expiresAt: Date.now() + TTL_MS });
    } else {
      entries.delete(cacheKey);
    }
    return json(body);
  };
  next();
};
