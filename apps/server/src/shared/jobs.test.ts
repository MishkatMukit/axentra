import type { Job } from "bullmq";
import { describe, expect, it, vi } from "vitest";
import { logger } from "../config/logger.js";
import { handleFailure, runJob } from "./jobs.js";

const fakeJob = (over: Partial<Job> = {}) =>
  ({ id: "1", name: "demo.job", data: { requestId: "req_abc", x: 1 }, attemptsMade: 0, opts: { attempts: 3 }, ...over }) as Job;

describe("runJob", () => {
  it("runs the handler with a logger that carries the requestId", async () => {
    const child = vi.spyOn(logger, "child");
    const run = vi.fn().mockResolvedValue(undefined);
    await runJob({ "demo.job": { run } }, fakeJob(), 1000);
    expect(run).toHaveBeenCalledWith({ requestId: "req_abc", x: 1 }, expect.anything());
    expect(child).toHaveBeenCalledWith(expect.objectContaining({ requestId: "req_abc", job: "demo.job" }));
  });

  it("fails jobs with no handler and jobs that exceed the timeout", async () => {
    await expect(runJob({}, fakeJob(), 1000)).rejects.toThrow(/No handler/);
    const run = () => new Promise<void>(() => {});
    await expect(runJob({ "demo.job": { run } }, fakeJob(), 10)).rejects.toThrow(/timed out/);
  });
});

describe("handleFailure (FAILED convention)", () => {
  it("marks the parent FAILED only after the last attempt", async () => {
    const onFinalFailure = vi.fn().mockResolvedValue(undefined);
    const handlers = { "demo.job": { run: vi.fn(), onFinalFailure } };
    await handleFailure(handlers, fakeJob({ attemptsMade: 2 }), new Error("boom"));
    expect(onFinalFailure).not.toHaveBeenCalled();
    await handleFailure(handlers, fakeJob({ attemptsMade: 3 }), new Error("boom"));
    expect(onFinalFailure).toHaveBeenCalledWith({ requestId: "req_abc", x: 1 }, "boom");
  });
});
