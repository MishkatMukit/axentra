import { afterEach, describe, expect, it, vi } from "vitest";

const add = vi.fn();
vi.mock("./queue.js", () => ({ getQueue: vi.fn(() => ({ add })) }));

const { publish, ROUTES } = await import("./event-bus.js");
const { requestContext } = await import("./middleware/requestId.js");
const { getQueue } = await import("./queue.js");

const payload = { userId: "u1", habitId: "h1", localDate: "2026-12-16" };
const defaultHabitRoute = ROUTES["habit.day_updated"];

describe("publish", () => {
  afterEach(() => {
    ROUTES["habit.day_updated"] = defaultHabitRoute;
    add.mockReset();
  });

  it("does nothing for an event with no consumer yet", async () => {
    ROUTES["habit.day_updated"] = null;
    await publish("habit.day_updated", payload);
    expect(add).not.toHaveBeenCalled();
  });

  it("enqueues the routed job for habit.day_updated with the current requestId", async () => {
    await requestContext.run({ requestId: "req_xyz" }, () => publish("habit.day_updated", payload));
    expect(getQueue).toHaveBeenCalledWith("analytics-rollup");
    expect(add).toHaveBeenCalledWith("analytics.recalc_readiness", { ...payload, requestId: "req_xyz" });
  });

  it("logs instead of throwing when queueing fails, so the committed request still succeeds", async () => {
    ROUTES["habit.day_updated"] = { queue: "analytics-rollup", job: "analytics.recalc_readiness" };
    add.mockRejectedValue(new Error("Stream isn't writeable"));
    await expect(publish("habit.day_updated", payload)).resolves.toBeUndefined();
  });
});
