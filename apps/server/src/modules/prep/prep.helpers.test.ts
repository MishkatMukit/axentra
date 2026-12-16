import { describe, expect, it } from "vitest";
import { normalizeGeneratedPrep, PrepGeneratedSchema } from "./prep.helpers.js";

const validItems = [
  {
    questionType: "MCQ" as const,
    skillTag: "PostgreSQL",
    promptText: "Which index type is PostgreSQL's default for equality and range predicates?",
    options: ["GIN", "B-Tree", "BRIN", "Hash"],
    referenceAnswer: "b-tree",
  },
  {
    questionType: "MCQ" as const,
    skillTag: "PostgreSQL",
    promptText: "Which command shows the actual execution plan and timing?",
    options: ["EXPLAIN", "EXPLAIN ANALYZE", "ANALYZE TABLE", "VACUUM"],
    referenceAnswer: "EXPLAIN ANALYZE",
  },
  {
    questionType: "SHORT_ANSWER" as const,
    skillTag: "Database Indexing",
    promptText: "Explain why a composite index (a, b) helps WHERE a = 1 AND b > 5 but not WHERE b > 5 alone.",
    options: null,
    referenceAnswer: "Leftmost prefix ordering in B-Tree keeps rows sorted by a first.",
  },
  {
    questionType: "SYSTEM_DESIGN" as const,
    skillTag: "C++",
    promptText: "Design a write-heavy append log without blocking readers.",
    options: null,
    referenceAnswer: "Use segmented immutable files with atomic index updates.",
  },
  {
    questionType: "CODE_REVIEW" as const,
    skillTag: "SQL",
    promptText: "Identify the index anti-pattern in WHERE LOWER(email) = 'a@b.com'.",
    options: null,
    referenceAnswer: "Wrapping the column disables standard B-Tree use; use an expression index.",
  },
];

describe("PrepGeneratedSchema & normalizeGeneratedPrep", () => {
  it("validates 5-10 items and rejects MCQ whose referenceAnswer is not an option", () => {
    expect(PrepGeneratedSchema.safeParse({ title: "Postgres", studyBriefMd: "# Brief\nKey ideas here.", items: validItems }).success).toBe(true);
    const badMcq = { ...validItems[0], referenceAnswer: "GiST" };
    expect(
      PrepGeneratedSchema.safeParse({
        title: "Postgres",
        studyBriefMd: "# Brief\nKey ideas here.",
        items: [badMcq, ...validItems.slice(1)],
      }).success,
    ).toBe(false);
  });

  it("canonicalizes MCQ referenceAnswer casing and computes skill slugs", () => {
    const parsed = PrepGeneratedSchema.parse({
      title: "PostgreSQL Indexing",
      studyBriefMd: "# Study Brief\nFocus on B-Tree vs GIN.",
      items: validItems,
    });
    const normalized = normalizeGeneratedPrep(parsed);
    expect(normalized.items[0]).toMatchObject({
      orderIndex: 0,
      skillTagSlug: "postgresql",
      referenceAnswer: "B-Tree",
    });
    expect(normalized.items[3]?.skillTagSlug).toBe("c-plus-plus");
  });
});
