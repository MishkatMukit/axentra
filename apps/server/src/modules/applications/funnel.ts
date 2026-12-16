import { JOB_STATUSES, type Funnel, type JobStatus } from "@axentra/contracts";

export type FunnelInput = {
  status: JobStatus;
  history: { toStatus: JobStatus; changedAt: Date }[]; // oldest first
}[];

const DAY_MS = 86_400_000;
export const GHOSTED_AFTER_DAYS = 21;

// Pipeline depth; reaching a deeper stage implies the shallower ones (e.g. FINAL implies TECHNICAL)
const RANK: Partial<Record<JobStatus, number>> = {
  APPLIED: 1,
  SCREENING: 2,
  OA_ASSIGNMENT: 2,
  TECHNICAL_INTERVIEW: 3,
  FINAL_INTERVIEW: 3,
  OFFER: 4,
};

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

const round = (n: number, places = 1) => Math.round(n * 10 ** places) / 10 ** places;

// Spec section 5.2: computed from ApplicationStatusHistory
export const computeFunnel = (apps: FunnelInput, now = new Date()): Funnel => {
  const stageCounts = Object.fromEntries(JOB_STATUSES.map((s) => [s, 0])) as Record<JobStatus, number>;
  const reached = [0, 0, 0, 0, 0]; // index = rank
  const stays = new Map<JobStatus, number[]>();
  let ghosted = 0;

  for (const app of apps) {
    stageCounts[app.status]++;

    const deepest = Math.max(0, ...app.history.map((h) => RANK[h.toStatus] ?? 0));
    for (let rank = 1; rank <= deepest; rank++) reached[rank]!++;

    app.history.forEach((h, i) => {
      const next = app.history[i + 1];
      if (!next) return;
      if (!stays.has(h.toStatus)) stays.set(h.toStatus, []);
      stays.get(h.toStatus)!.push((next.changedAt.getTime() - h.changedAt.getTime()) / DAY_MS);
    });

    const lastChange = app.history.at(-1)?.changedAt;
    if (app.status === "APPLIED" && lastChange && now.getTime() - lastChange.getTime() > GHOSTED_AFTER_DAYS * DAY_MS) ghosted++;
  }

  const rate = (from: number, to: number) => (reached[from] ? round(reached[to]! / reached[from]!, 3) : null);

  return {
    total: apps.length,
    stageCounts,
    conversion: {
      appliedToScreening: rate(1, 2),
      screeningToTechnical: rate(2, 3),
      technicalToOffer: rate(3, 4),
    },
    medianDaysInStage: Object.fromEntries([...stays].map(([status, days]) => [status, round(median(days))])) as Funnel["medianDaysInStage"],
    ghosted,
  };
};
