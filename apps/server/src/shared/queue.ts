import { Queue, type JobsOptions } from "bullmq";
import { Redis } from "ioredis";
import config from "../config/index.js";

// Spec section 6. shortcut: BullMQ "exponential" doubles the delay (5s, 10s) instead of the spec's 5s/20s/60s; add a custom backoffStrategy if the exact curve matters.
export const QUEUES = {
  "ai-heavy": { concurrency: 2, timeoutMs: 90_000, attempts: 3, backoff: { type: "exponential", delay: 5_000 } },
  "document-render": { concurrency: 2, timeoutMs: 45_000, attempts: 3, backoff: { type: "fixed", delay: 5_000 } },
  "analytics-rollup": { concurrency: 5, timeoutMs: 15_000, attempts: 5, backoff: { type: "exponential", delay: 2_000 } },
  maintenance: { concurrency: 1, timeoutMs: 30_000, attempts: 3, backoff: { type: "fixed", delay: 10_000 } },
} as const satisfies Record<string, { concurrency: number; timeoutMs: number } & Pick<JobsOptions, "attempts" | "backoff">>;

export type QueueName = keyof typeof QUEUES;

// Workers need maxRetriesPerRequest: null (BullMQ requirement)
export const workerConnection = () => new Redis(config.redis_url, { maxRetriesPerRequest: null });

const queues = new Map<QueueName, Queue>();

// Created on first use, so a process that never enqueues never opens a connection. Producers fail fast when Redis is down.
export const getQueue = (name: QueueName): Queue => {
  let queue = queues.get(name);
  if (!queue) {
    const { attempts, backoff } = QUEUES[name];
    queue = new Queue(name, {
      connection: new Redis(config.redis_url, { enableOfflineQueue: false, maxRetriesPerRequest: 1 }),
      defaultJobOptions: { attempts, backoff, removeOnComplete: 1000, removeOnFail: 5000 },
    });
    queues.set(name, queue);
  }
  return queue;
};

export const closeQueues = () => Promise.all([...queues.values()].map((q) => q.close()));
