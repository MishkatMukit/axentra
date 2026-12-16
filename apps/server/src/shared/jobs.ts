import type { Logger } from "pino";
import { logger } from "../config/logger.js";

export type Job = {
  id: string;
  name: string;
  data: { requestId?: string; [key: string]: unknown };
  attemptsMade: number;
  opts: { attempts?: number };
};

export type JobHandler = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each handler types its own payload
  run: (data: any, log: Logger) => Promise<void>;
  // FAILED convention (spec section 6): after the last attempt, set the parent record to FAILED with errorMessage so the client can retry
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each handler types its own payload
  onFinalFailure?: (data: any, errorMessage: string) => Promise<void>;
};
export type JobHandlers = Record<string, JobHandler>;

const jobLogger = (job: Job) => logger.child({ requestId: job.data?.requestId, jobId: job.id, job: job.name });

export const runJob = async (handlers: JobHandlers, job: Job, timeoutMs: number): Promise<void> => {
  const handler = handlers[job.name];
  if (!handler) throw new Error(`No handler registered for job "${job.name}"`);
  const log = jobLogger(job);
  log.info({ attempt: job.attemptsMade + 1 }, "job started");
  let timer: NodeJS.Timeout | undefined;
  // shortcut: the timeout fails the attempt but cannot cancel the handler's in-flight work; pass an AbortSignal if a handler needs to stop early
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Job timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    await Promise.race([handler.run(job.data, log), timeout]);
  } finally {
    clearTimeout(timer);
  }
  log.info("job completed");
};

export const handleFailure = async (handlers: JobHandlers, job: Job | undefined, err: Error): Promise<void> => {
  if (!job) return;
  const log = jobLogger(job);
  const final = job.attemptsMade >= (job.opts.attempts ?? 1);
  log.warn({ err: err.message, attemptsMade: job.attemptsMade, final }, "job failed");
  if (!final) return;
  try {
    await handlers[job.name]?.onFinalFailure?.(job.data, err.message);
  } catch (e) {
    log.error({ err: e }, "marking job FAILED did not complete");
  }
};
