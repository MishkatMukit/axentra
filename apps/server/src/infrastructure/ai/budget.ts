import httpStatus from "http-status";
import config from "../../config/index.js";
import { redis } from "../../config/redis.js";
import { AppError } from "../../shared/errors.js";

// One global counter per UTC day (spec section 9 daily spend budget)
const spendKey = () => `ai:spend:${new Date().toISOString().slice(0, 10)}`;

export const assertAiBudget = async () => {
  let spent: number;
  try {
    spent = Number((await redis.get(spendKey())) ?? 0);
  } catch {
    // Fail closed: without the counter there is no spending cap
    throw new AppError("AI is temporarily unavailable", httpStatus.SERVICE_UNAVAILABLE);
  }
  if (spent >= config.ai.daily_budget_usd) {
    throw new AppError("Daily AI budget reached, try again tomorrow", httpStatus.TOO_MANY_REQUESTS);
  }
};

export const recordAiSpend = async (usd: number) => {
  const key = spendKey();
  await redis.multi().incrbyfloat(key, usd).expire(key, 2 * 24 * 60 * 60).exec();
};
