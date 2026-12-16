import RedisMock from "ioredis-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";

const redis = new RedisMock();
vi.mock("../../config/redis.js", () => ({ redis }));

const { consumeWsTicket, mintWsTicket } = await import("./wsTicket.js");

describe("WS ticket", () => {
  beforeEach(async () => {
    await redis.flushall();
  });

  it("consumes once and rejects on second use or wrong interviewId", async () => {
    const { wsTicket } = await mintWsTicket("user_1", "int_1");
    expect(await consumeWsTicket(wsTicket, "int_other")).toBeNull();

    const fresh = await mintWsTicket("user_1", "int_1");
    expect(await consumeWsTicket(fresh.wsTicket, "int_1")).toEqual({ userId: "user_1", interviewId: "int_1" });
    expect(await consumeWsTicket(fresh.wsTicket, "int_1")).toBeNull();
  });
});
