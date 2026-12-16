import httpStatus from "http-status";
import config from "../../config/index.js";
import { AppError } from "../../shared/errors.js";

const utcDay = () => new Date().toISOString().slice(0, 10);

let currentDay = utcDay();
let spentUsd = 0;

const syncDay = () => {
  const today = utcDay();
  if (today !== currentDay) {
    currentDay = today;
    spentUsd = 0;
  }
};

export const resetAiSpend = (usd = 0) => {
  currentDay = utcDay();
  spentUsd = usd;
};

export const getAiSpendToday = () => {
  syncDay();
  return spentUsd;
};

export const assertAiBudget = async () => {
  syncDay();
  if (spentUsd >= config.ai.daily_budget_usd) {
    throw new AppError("Daily AI budget reached, try again tomorrow", httpStatus.TOO_MANY_REQUESTS);
  }
};

export const recordAiSpend = async (usd: number) => {
  syncDay();
  spentUsd += usd;
};
