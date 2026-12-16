import { randomUUID } from "node:crypto";
import { logger } from "../config/logger.js";
import { handleFailure, type Job, type JobHandlers, runJob } from "./jobs.js";

type BackoffConfig = { type: "fixed" | "exponential"; delay: number };
type LaneConfig = { concurrency: number; timeoutMs: number; attempts: number; backoff: BackoffConfig };

export const QUEUES = {
  "ai-heavy": { concurrency: 2, timeoutMs: 90_000, attempts: 3, backoff: { type: "exponential", delay: 5_000 } },
  "document-render": { concurrency: 2, timeoutMs: 45_000, attempts: 3, backoff: { type: "fixed", delay: 5_000 } },
  "analytics-rollup": { concurrency: 5, timeoutMs: 15_000, attempts: 5, backoff: { type: "exponential", delay: 2_000 } },
  maintenance: { concurrency: 1, timeoutMs: 30_000, attempts: 3, backoff: { type: "fixed", delay: 10_000 } },
} as const satisfies Record<string, LaneConfig>;

export type QueueName = keyof typeof QUEUES;

export type InProcessQueue = {
  add: (name: string, data: Record<string, unknown>) => Promise<{ id: string }>;
};

type LaneState = {
  pending: Job[];
  running: number;
  inFlight: Map<symbol, Promise<void>>;
  timers: Set<NodeJS.Timeout>;
  idleWaiters: Set<() => void>;
};

const createLane = (): LaneState => ({
  pending: [],
  running: 0,
  inFlight: new Map(),
  timers: new Set(),
  idleWaiters: new Set(),
});

const lanes = new Map<QueueName, LaneState>();
const queueHandles = new Map<QueueName, InProcessQueue>();
let handlers: JobHandlers = {};
let closed = false;
let schedulerCleanup: (() => void) | null = null;

const getLane = (name: QueueName): LaneState => {
  let lane = lanes.get(name);
  if (!lane) {
    lane = createLane();
    lanes.set(name, lane);
  }
  return lane;
};

const notifyIfIdle = (lane: LaneState) => {
  if (lane.pending.length === 0 && lane.running === 0 && lane.timers.size === 0) {
    for (const resolve of lane.idleWaiters) resolve();
    lane.idleWaiters.clear();
  }
};

const backoffMs = (backoff: BackoffConfig, attempt: number): number =>
  backoff.type === "exponential" ? backoff.delay * 2 ** Math.max(0, attempt - 1) : backoff.delay;

const executeJob = async (name: QueueName, lane: LaneState, job: Job, cfg: LaneConfig) => {
  try {
    job.attemptsMade += 1;
    await runJob(handlers, job, cfg.timeoutMs);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    await handleFailure(handlers, job, error);
    if (!closed && job.attemptsMade < cfg.attempts) {
      const delay = backoffMs(cfg.backoff, job.attemptsMade);
      const timer = setTimeout(() => {
        lane.timers.delete(timer);
        if (closed) {
          notifyIfIdle(lane);
          return;
        }
        lane.pending.push(job);
        runNext(name);
      }, delay);
      timer.unref?.();
      lane.timers.add(timer);
    }
  }
};

const runNext = (name: QueueName) => {
  if (closed) return;
  const lane = getLane(name);
  const cfg = QUEUES[name];

  while (!closed && lane.running < cfg.concurrency && lane.pending.length > 0) {
    const job = lane.pending.shift()!;
    lane.running += 1;
    const token = Symbol(job.id);
    const task = executeJob(name, lane, job, cfg).finally(() => {
      lane.inFlight.delete(token);
      lane.running -= 1;
      runNext(name);
      notifyIfIdle(lane);
    });
    lane.inFlight.set(token, task);
  }
};

/** Registers job handlers executed by in-process queues (resets closed state on startup). */
export const registerJobHandlers = (nextHandlers: JobHandlers) => {
  handlers = nextHandlers;
  closed = false;
};

/** Returns an in-process queue handle for the given lane. */
export const getQueue = (name: QueueName): InProcessQueue => {
  let handle = queueHandles.get(name);
  if (!handle) {
    handle = {
      add: async (jobName, data) => {
        if (closed) return { id: "" };
        const id = randomUUID();
        const lane = getLane(name);
        lane.pending.push({
          id,
          name: jobName,
          data,
          attemptsMade: 0,
          opts: { attempts: QUEUES[name].attempts },
        });
        queueMicrotask(() => runNext(name));
        return { id };
      },
    };
    queueHandles.set(name, handle);
  }
  return handle;
};

/** Resolves once all queued, running, and retry-scheduled jobs across lanes finish. */
export const waitForQueuesIdle = async (): Promise<void> => {
  await Promise.all(
    [...lanes.values()].map((lane) => {
      if (lane.pending.length === 0 && lane.running === 0 && lane.timers.size === 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        lane.idleWaiters.add(resolve);
      });
    }),
  );
};

const msUntilNextUtcHour = (hour: number): number => {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, 0, 0, 0));
  if (next.getTime() <= now.getTime()) next.setUTCDate(next.getUTCDate() + 1);
  return next.getTime() - now.getTime();
};

/** Starts in-process periodic maintenance jobs (interview watchdog + nightly readiness). */
export const startMaintenanceSchedulers = () => {
  stopMaintenanceSchedulers();
  const enqueue = (jobName: string) => {
    void getQueue("maintenance")
      .add(jobName, {})
      .catch((err) => logger.warn({ err: (err as Error).message, job: jobName }, "failed to enqueue scheduled job"));
  };

  const watchdogTimer = setInterval(() => enqueue("interviews.watchdog"), 60_000);
  watchdogTimer.unref?.();

  let nightlyTimer: NodeJS.Timeout | undefined;
  let active = true;
  const scheduleNightly = () => {
    nightlyTimer = setTimeout(() => {
      if (!active) return;
      enqueue("analytics.nightly_readiness");
      scheduleNightly();
    }, msUntilNextUtcHour(2));
    nightlyTimer.unref?.();
  };
  scheduleNightly();

  schedulerCleanup = () => {
    active = false;
    clearInterval(watchdogTimer);
    if (nightlyTimer) clearTimeout(nightlyTimer);
  };
};

export const stopMaintenanceSchedulers = () => {
  schedulerCleanup?.();
  schedulerCleanup = null;
};

/** Cancels scheduled maintenance timers/retries and awaits currently running in-process jobs. */
export const closeQueues = async (): Promise<void> => {
  closed = true;
  stopMaintenanceSchedulers();
  const running: Promise<unknown>[] = [];
  for (const lane of lanes.values()) {
    lane.pending.length = 0;
    for (const timer of lane.timers) clearTimeout(timer);
    lane.timers.clear();
    running.push(...lane.inFlight.values());
    notifyIfIdle(lane);
  }
  await Promise.allSettled(running);
};
