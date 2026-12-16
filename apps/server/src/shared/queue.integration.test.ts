import { afterAll, describe, expect, it } from "vitest";
import { publish, ROUTES } from "./event-bus.js";
import { requestContext } from "./middleware/requestId.js";
import { closeQueues, registerJobHandlers, waitForQueuesIdle } from "./queue.js";

const defaultHabitRoute = ROUTES["habit.day_updated"];

describe("event bus -> in-process runner", () => {
  afterAll(async () => {
    ROUTES["habit.day_updated"] = defaultHabitRoute;
    await closeQueues();
  });

  it("processes a published event with the same requestId", async () => {
    const seen: unknown[] = [];
    registerJobHandlers({
      "test.echo": {
        run: async (data) => {
          seen.push(data);
        },
      },
    });
    ROUTES["habit.day_updated"] = { queue: "maintenance", job: "test.echo" };

    await requestContext.run({ requestId: "req_int" }, () =>
      publish("habit.day_updated", { userId: "u", habitId: "h", localDate: "2026-12-16" }),
    );
    await waitForQueuesIdle();

    expect(seen).toEqual([{ userId: "u", habitId: "h", localDate: "2026-12-16", requestId: "req_int" }]);
  });
});
