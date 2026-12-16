import { QueueEvents, Worker } from "bullmq";
import { afterAll, describe, expect, it } from "vitest";
import { publish, ROUTES } from "./event-bus.js";
import { runJob } from "./jobs.js";
import { requestContext } from "./middleware/requestId.js";
import { closeQueues, workerConnection } from "./queue.js";

// Needs a real Redis: BullMQ runs Lua scripts that ioredis-mock cannot
const defaultHabitRoute = ROUTES["habit.day_updated"];

describe.skipIf(!process.env.TEST_REDIS_URL)("event bus -> BullMQ -> worker", () => {
  const seen: unknown[] = [];
  const worker = new Worker("maintenance", (job) => runJob({ "test.echo": { run: async (data) => void seen.push(data) } }, job, 5000), {
    connection: workerConnection(),
  });
  const events = new QueueEvents("maintenance", { connection: workerConnection() });

  afterAll(async () => {
    ROUTES["habit.day_updated"] = defaultHabitRoute;
    await Promise.all([worker.close(), events.close(), closeQueues()]);
  });

  it("a published event is processed by the worker with the same requestId", async () => {
    ROUTES["habit.day_updated"] = { queue: "maintenance", job: "test.echo" };
    const done = new Promise((resolve) => events.once("completed", resolve));
    await requestContext.run({ requestId: "req_int" }, () =>
      publish("habit.day_updated", { userId: "u", habitId: "h", localDate: "2026-12-16" }),
    );
    await done;
    expect(seen).toEqual([{ userId: "u", habitId: "h", localDate: "2026-12-16", requestId: "req_int" }]);
  }, 15_000);
});
