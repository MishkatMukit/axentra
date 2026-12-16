import type { RequestHandler } from "express";
import httpStatus from "http-status";
import { redis } from "../../config/redis.js";
import { AppError } from "../errors.js";

const TTL_SECONDS = 24 * 60 * 60;
// Guards the window between the first request starting and its response being cached
const LOCK_SECONDS = 120;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Cached = { status: number; body: unknown };

// Spec section 7: [Idempotent] endpoints need an Idempotency-Key UUID; the response is cached for 24h
// per (userId, route, key) and replayed for retries. Mount after `auth`.
export const idempotency: RequestHandler = async (req, res, next) => {
  const key = req.get("idempotency-key");
  if (!key || !UUID.test(key)) {
    return next(new AppError("Idempotency-Key header (UUID) is required", httpStatus.BAD_REQUEST));
  }
  const cacheKey = `idem:${req.user!.id}:${req.method}:${req.baseUrl}${req.path}:${key.toLowerCase()}`;

  let cached: string | null;
  let locked: "OK" | null;
  try {
    cached = await redis.get(cacheKey);
    // NX: only the first of several concurrent requests gets to run the handler
    locked = cached ? null : await redis.set(cacheKey, "pending", "EX", LOCK_SECONDS, "NX");
  } catch {
    // Fail closed: running without the cache could double-bill an LLM call or double-count a check-in
    return next(new AppError("Service temporarily unavailable, please retry", httpStatus.SERVICE_UNAVAILABLE));
  }

  if (cached && cached !== "pending") {
    const { status, body } = JSON.parse(cached) as Cached;
    res.setHeader("Idempotent-Replayed", "true");
    return res.status(status).json(body);
  }
  if (!locked) {
    return next(new AppError("A request with this Idempotency-Key is still being processed", httpStatus.CONFLICT));
  }

  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    const status = res.statusCode;
    // Server errors are not cached, so the client can retry with the same key
    const store = status < 500 ? redis.set(cacheKey, JSON.stringify({ status, body } satisfies Cached), "EX", TTL_SECONDS) : redis.del(cacheKey);
    store.catch(() => undefined);
    return json(body);
  };
  next();
};
