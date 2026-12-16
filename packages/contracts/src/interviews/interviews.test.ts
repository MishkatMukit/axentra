import { describe, expect, it } from "vitest";
import { CreateInterviewSchema, WsClientMessageSchema } from "./interviews.ts";

describe("CreateInterviewSchema", () => {
  it("enforces mode-specific requirements and 45-minute cap", () => {
    expect(CreateInterviewSchema.safeParse({ mode: "GENERIC" }).success).toBe(true);
    expect(CreateInterviewSchema.safeParse({ mode: "TOPIC_BASED" }).success).toBe(false);
    expect(CreateInterviewSchema.safeParse({ mode: "TOPIC_BASED", topic: "Distributed Locks" }).success).toBe(true);
    expect(CreateInterviewSchema.safeParse({ mode: "JOB_POST_BASED" }).success).toBe(false);
    expect(CreateInterviewSchema.safeParse({ mode: "GENERIC", targetDurationSec: 2701 }).success).toBe(false);
  });
});

describe("WsClientMessageSchema", () => {
  it("validates turn.finalized and rejects blank transcripts", () => {
    expect(
      WsClientMessageSchema.safeParse({
        type: "turn.finalized",
        sequenceNumber: 1,
        speaker: "CANDIDATE",
        transcriptText: "I used Redis SET NX for locking.",
        startedOffsetMs: 1200,
      }).success,
    ).toBe(true);
    expect(
      WsClientMessageSchema.safeParse({
        type: "turn.finalized",
        sequenceNumber: 1,
        speaker: "CANDIDATE",
        transcriptText: "   ",
        startedOffsetMs: 1200,
      }).success,
    ).toBe(false);
  });
});
