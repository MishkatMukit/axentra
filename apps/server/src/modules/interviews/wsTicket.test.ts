import { beforeEach, describe, expect, it } from "vitest";
import { clearWsTickets, consumeWsTicket, mintWsTicket } from "./wsTicket.js";

describe("WS ticket", () => {
  beforeEach(() => {
    clearWsTickets();
  });

  it("consumes once and rejects on second use or wrong interviewId", async () => {
    const { wsTicket } = await mintWsTicket("user_1", "int_1");
    expect(await consumeWsTicket(wsTicket, "int_other")).toBeNull();

    const fresh = await mintWsTicket("user_1", "int_1");
    expect(await consumeWsTicket(fresh.wsTicket, "int_1")).toEqual({ userId: "user_1", interviewId: "int_1" });
    expect(await consumeWsTicket(fresh.wsTicket, "int_1")).toBeNull();
  });
});
