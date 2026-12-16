import type { AiUsageResponse, ConfidenceLevel, ReadinessResponse, ReadinessSnapshot, SkillMastery } from "@axentra/contracts";

export const CONFIDENCE_META: Record<ConfidenceLevel, { label: string; detail: string; badgeClass: string }> = {
  HIGH: {
    label: "High confidence",
    detail: "All 3 weighted signals active",
    badgeClass: "border-mint-700/30 bg-mint-500/12 text-mint-700",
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

/** Builds compact SVG sparkline line and area paths from nullable 0-100 series values. */
export const buildSparklinePaths = (
  values: (number | null)[],
  width = 88,
  height = 34,
  pad = 3,
): { linePath: string; areaPath: string } | null => {
  const valid = values
    .map((v, idx) => (v === null ? null : { idx, value: Math.max(0, Math.min(100, v)) }))
    .filter((entry): entry is { idx: number; value: number } => entry !== null);

  if (valid.length === 0) return null;

  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  const pts =
    valid.length === 1
      ? [
          { x: pad, y: Math.round((pad + (1 - valid[0]!.value / 100) * innerH) * 10) / 10 },
          { x: width - pad, y: Math.round((pad + (1 - valid[0]!.value / 100) * innerH) * 10) / 10 },
        ]
      : valid.map((item, pos) => ({
          x: Math.round((pad + (pos / (valid.length - 1)) * innerW) * 10) / 10,
          y: Math.round((pad + (1 - item.value / 100) * innerH) * 10) / 10,
        }));

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const baseline = height - pad;
  const areaPath = `${linePath} L${pts.at(-1)!.x},${baseline} L${pts[0]!.x},${baseline} Z`;
  return { linePath, areaPath };
};

/** Computes point delta between the latest two non-null entries in a chronological series. */
export const computeSeriesDelta = (values: (number | null)[]): { delta: number; previous: number } | null => {
  const nonNull = values.filter((v): v is number => v !== null);
  if (nonNull.length < 2) return null;
  const latest = nonNull.at(-1)!;
  const previous = nonNull.at(-2)!;
  return { delta: Math.round((latest - previous) * 10) / 10, previous: Math.round(previous * 10) / 10 };
};

/** Computes stacked contribution heights (summing to snapshot readinessScore) from active component weights. */
export const computeWeightedContributions = (snapshot: ReadinessSnapshot) => {
  const raw = [
    { key: "interview" as const, score: snapshot.interviewComponent, weight: 0.45 },
    { key: "prep" as const, score: snapshot.prepComponent, weight: 0.3 },
    { key: "habit" as const, score: snapshot.habitComponent, weight: 0.25 },
  ];
  const weightSum = raw.reduce((sum, entry) => (entry.score === null ? sum : sum + entry.weight), 0);
  if (weightSum === 0) return { interview: 0, prep: 0, habit: 0 };

  return {
    interview: snapshot.interviewComponent === null ? 0 : Math.round(((0.45 / weightSum) * snapshot.interviewComponent) * 10) / 10,
    prep: snapshot.prepComponent === null ? 0 : Math.round(((0.3 / weightSum) * snapshot.prepComponent) * 10) / 10,
    habit: snapshot.habitComponent === null ? 0 : Math.round(((0.25 / weightSum) * snapshot.habitComponent) * 10) / 10,
  };
};

export const escapeCsvCell = (value: unknown): string => {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const downloadCsv = (filename: string, csv: string) => {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const buildAnalyticsCsv = (input: {
  days: number;
  readiness?: ReadinessResponse;
  skills?: SkillMastery[];
  aiUsage?: AiUsageResponse;
}): string => {
  const lines: string[] = [];
  lines.push(["Section", "Metric / Date", "Value", "Detail 1", "Detail 2", "Detail 3"].map(escapeCsvCell).join(","));

  for (const row of input.readiness?.history ?? []) {
    lines.push(
      [
        "Readiness",
        row.snapshotDate,
        row.readinessScore,
        `Interview:${row.interviewComponent ?? ""}`,
        `Prep:${row.prepComponent ?? ""}`,
        `Habit:${row.habitComponent ?? ""}`,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  for (const skill of input.skills ?? []) {
    lines.push(
      ["Skill mastery", skill.displayName, skill.ewmaScore, `Samples:${skill.sampleCount}`, skill.skillTagSlug, skill.lastAssessedAt]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  if (input.aiUsage) {
    lines.push(
      [
        "AI spend total",
        `${input.days}d`,
        input.aiUsage.totalCostUsd,
        `Calls:${input.aiUsage.totalCalls}`,
        `InputTokens:${input.aiUsage.totalInputTokens}`,
        `OutputTokens:${input.aiUsage.totalOutputTokens}`,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
    for (const mod of input.aiUsage.byModule) {
      lines.push(
        ["AI module", mod.module, mod.estimatedCostUsd, `Calls:${mod.calls}`, `In:${mod.inputTokens}`, `Out:${mod.outputTokens}`]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }

  return `${lines.join("\r\n")}\r\n`;
};
