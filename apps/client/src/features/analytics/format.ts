import type { ConfidenceLevel, ReadinessSnapshot } from "@axentra/contracts";

export const CONFIDENCE_META: Record<ConfidenceLevel, { label: string; detail: string; badgeClass: string }> = {
  HIGH: {
    label: "High confidence",
    detail: "All 3 weighted signals active",
    badgeClass: "border-mint-700/30 bg-mint-500/10 text-mint-700",
  },
  MEDIUM: {
    label: "Medium confidence",
    detail: "2 of 3 weighted signals active",
    badgeClass: "border-status-warning/30 bg-status-warning/10 text-status-warning",
  },
  LOW: {
    label: "Low confidence",
    detail: "1 of 3 weighted signals active",
    badgeClass: "border-border bg-surface-muted text-text-muted",
  },
};

const MODULE_LABELS: Record<string, string> = {
  prep: "Prep drills",
  resumes: "Resume tailoring",
  interviews: "Voice interviews",
  applications: "JD parsing",
};

export const formatModuleName = (moduleName: string): string =>
  MODULE_LABELS[moduleName] ?? moduleName.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const formatUsd = (amount: number): string => {
  if (amount === 0) return "$0.00";
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(2)}`;
};

export const formatShortDay = (isoDate: string): string =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

export type ChartPoint = {
  date: string;
  score: number;
  x: number;
  y: number;
};

/** Maps readiness snapshots cleanly onto a padded SVG coordinate space. */
export const buildReadinessChartPoints = (
  history: Pick<ReadinessSnapshot, "snapshotDate" | "readinessScore">[],
  width = 560,
  height = 144,
  padX = 16,
  padY = 16,
): ChartPoint[] => {
  if (history.length === 0) return [];
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padY * 2);

  return history.map((item, index) => {
    const xRatio = history.length === 1 ? 0.5 : index / (history.length - 1);
    const clampedScore = Math.max(0, Math.min(100, item.readinessScore));
    const yRatio = 1 - clampedScore / 100;
    return {
      date: item.snapshotDate,
      score: item.readinessScore,
      x: Math.round((padX + xRatio * innerW) * 10) / 10,
      y: Math.round((padY + yRatio * innerH) * 10) / 10,
    };
  });
};
