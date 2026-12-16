import type { ReadinessQuery, ReadinessResponse, ReadinessSnapshot, SkillMastery } from "@axentra/contracts";
import { DateTime } from "luxon";
import { habitsFacade } from "../habits/index.js";
import { interviewsFacade } from "../interviews/index.js";
import { prepFacade } from "../prep/index.js";
import { analyticsRepository, type ReadinessSnapshotRow } from "./analytics.repository.js";
import { computeHabitWindowScore, computeReadiness, READINESS_WINDOW_DAYS } from "./readiness.js";

const toReadinessSnapshot = (row: ReadinessSnapshotRow): ReadinessSnapshot => ({
  snapshotDate: row.snapshotDate.toISOString().slice(0, 10),
  interviewComponent: row.interviewComponent,
  prepComponent: row.prepComponent,
  habitComponent: row.habitComponent,
  readinessScore: row.readinessScore,
  confidenceLevel: row.confidenceLevel,
  weakestSkills: row.weakestSkills,
});

const listSkills = async (userId: string): Promise<SkillMastery[]> =>
  (await analyticsRepository.listMasteries(userId)).map((row) => ({
    skillTagSlug: row.skillTagSlug,
    displayName: row.skillTag.displayName,
    category: row.skillTag.category,
    ewmaScore: row.ewmaScore,
    sampleCount: row.sampleCount,
    lastAssessedAt: row.lastAssessedAt.toISOString(),
  }));

const recalcReadiness = async (userId: string, at = new Date()): Promise<ReadinessSnapshot | null> => {
  const since = new Date(at.getTime() - READINESS_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const [habitWindow, interviewScores, prepScores, weakest] = await Promise.all([
    habitsFacade.getCareerHabitWindow(userId, READINESS_WINDOW_DAYS, at),
    interviewsFacade.getRecentScores(userId, since),
    prepFacade.getRecentScores(userId, since),
    analyticsRepository.findWeakestSkills(userId, 5),
  ]);

  const habitComponent = computeHabitWindowScore(
    habitWindow.habits,
    habitWindow.rollups,
    habitWindow.from,
    habitWindow.today,
    habitWindow.today,
  );
  const calculation = computeReadiness({ interviewScores, prepScores, habitComponent });

  if (!calculation) {
    await analyticsRepository.deleteReadinessSnapshot(userId, habitWindow.today);
    return null;
  }

  const row = await analyticsRepository.upsertReadinessSnapshot(userId, habitWindow.today, {
    ...calculation,
    weakestSkills: weakest.map((w) => w.skillTag.displayName),
  });
  return toReadinessSnapshot(row);
};

const getReadiness = async (userId: string, query: ReadinessQuery): Promise<ReadinessResponse> => {
  const today = await habitsFacade.getLocalToday(userId);
  const sinceDate = DateTime.fromISO(today, { zone: "utc" }).minus({ days: query.days - 1 }).toISODate()!;

  const [latest, history] = await Promise.all([
    analyticsRepository.findLatestReadinessSnapshot(userId),
    analyticsRepository.listReadinessSnapshots(userId, sinceDate),
  ]);

  return {
    current: latest ? toReadinessSnapshot(latest) : null,
    history: history.map(toReadinessSnapshot),
  };
};

export const analyticsService = { listSkills, recalcReadiness, getReadiness };
