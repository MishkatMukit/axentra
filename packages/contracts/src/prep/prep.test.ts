import { describe, expect, it } from "vitest";
import { CreatePrepSessionSchema, PrepItemPublicSchema, PrepSessionDetailSchema } from "./prep.ts";

describe("CreatePrepSessionSchema", () => {
  it("validates mode-specific required fields", () => {
    expect(CreatePrepSessionSchema.safeParse({ mode: "TOPIC_BASED" }).success).toBe(false);
    expect(CreatePrepSessionSchema.safeParse({ mode: "TOPIC_BASED", topicQuery: "Postgres Indexes" }).success).toBe(true);
    expect(CreatePrepSessionSchema.safeParse({ mode: "JOB_POST_BASED" }).success).toBe(false);
    expect(CreatePrepSessionSchema.safeParse({ mode: "GENERIC" }).success).toBe(true);
  });
});

describe("PrepSessionDetailSchema", () => {
  it("keeps referenceAnswer absent on non-graded items", () => {
    const publicItem = PrepItemPublicSchema.parse({
      id: "item_1",
      orderIndex: 0,
      questionType: "MCQ",
      skillTagSlug: "postgresql",
      promptText: "Which index supports range scans?",
      options: ["Hash", "B-Tree", "GIN", "BRIN"],
      referenceAnswer: "B-Tree",
      userResponse: null,
      answeredAt: null,
    });
    expect("referenceAnswer" in publicItem).toBe(false);

    const parsed = PrepSessionDetailSchema.parse({
      id: "sess_1",
      mode: "TOPIC_BASED",
      title: "Postgres Indexes",
      topicQuery: "Postgres Indexes",
      jobApplicationId: null,
      difficulty: "MEDIUM",
      status: "IN_PROGRESS",
      overallScore: null,
      studyBriefMd: "# Study brief",
      errorMessage: null,
      createdAt: "2026-12-16T00:00:00.000Z",
      completedAt: null,
      items: [publicItem],
    });
    expect(parsed.status).toBe("IN_PROGRESS");
    expect("referenceAnswer" in (parsed.items[0] ?? {})).toBe(false);
  });
});
