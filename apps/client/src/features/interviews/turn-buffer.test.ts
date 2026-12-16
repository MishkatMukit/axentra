import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ackBufferedTurn, enqueueBufferedTurn, getWsBaseUrl, loadBufferedTurns } from "./turn-buffer";

describe("turn-buffer", () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("persists turns, deduplicates by sequenceNumber, and removes on ack", () => {
    enqueueBufferedTurn("int_1", { sequenceNumber: 2, speaker: "CANDIDATE", transcriptText: "Second", startedOffsetMs: 2000 });
    enqueueBufferedTurn("int_1", { sequenceNumber: 1, speaker: "INTERVIEWER", transcriptText: "First", startedOffsetMs: 500 });
    enqueueBufferedTurn("int_1", { sequenceNumber: 2, speaker: "CANDIDATE", transcriptText: "Second edited", startedOffsetMs: 2000 });

    expect(loadBufferedTurns("int_1").map((t) => [t.sequenceNumber, t.transcriptText])).toEqual([
      [1, "First"],
      [2, "Second edited"],
    ]);

    ackBufferedTurn("int_1", 1);
    expect(loadBufferedTurns("int_1").map((t) => t.sequenceNumber)).toEqual([2]);

    ackBufferedTurn("int_1", 2);
    expect(loadBufferedTurns("int_1")).toEqual([]);
  });

  it("derives WS base URL from NEXT_PUBLIC_API_BASE_URL when NEXT_PUBLIC_WS_BASE_URL is unset", () => {
    expect(getWsBaseUrl()).toBe("ws://api.test/ws");
  });
});
