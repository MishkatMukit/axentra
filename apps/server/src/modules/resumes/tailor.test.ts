import type { ResumeJson } from "@axentra/contracts";
import { describe, expect, it } from "vitest";
import { applyTailorDiff, containsTerm, groundTailorResult } from "./tailor.js";

const cv: ResumeJson = {
  basics: { fullName: "Ada Lovelace", email: "ada@example.com", phone: "", location: "", links: [] },
  summary: "Backend engineer focused on Node.js and PostgreSQL services.",
  skills: [{ category: "Backend", items: ["Node.js", "TypeScript", "PostgreSQL", "C++"] }],
  experience: [
    {
      id: "exp_1",
      company: "Acme",
      role: "Backend Engineer",
      startDate: "2024-01",
      endDate: "Present",
      bullets: [
        { bulletId: "exp_1_b1", text: "Built REST APIs in Node.js and PostgreSQL." },
        { bulletId: "exp_1_b2", text: "Reduced query latency by 35% with index tuning." },
      ],
    },
  ],
  projects: [
    {
      id: "proj_1",
      name: "Axentra",
      techStack: ["TypeScript"],
      bullets: [{ bulletId: "proj_1_b1", text: "Implemented job tracking workflows." }],
    },
  ],
  education: [],
};

describe("containsTerm", () => {
  it("matches exact tech tokens without false-matching prefixes or symbol variants", () => {
    expect(containsTerm("Built Go services", "Go")).toBe(true);
    expect(containsTerm("Built Google Maps integration", "Go")).toBe(false);
    expect(containsTerm("Systems programming in C++", "C++")).toBe(true);
    expect(containsTerm("Systems programming in C++", "C")).toBe(false);
  });
});

describe("groundTailorResult", () => {
  it("keeps unowned JD skills in missingKeywords and strips any bullet that fabricates them", () => {
    const result = groundTailorResult(cv, {
      extractedJdKeywords: ["Node.js", "PostgreSQL", "Kubernetes", "Kubernetes"],
      missingKeywords: ["Kubernetes", "GraphQL"],
      estimatedAtsBefore: 62,
      estimatedAtsAfter: 78,
      summarySuggestion: {
        proposedText: "Backend engineer specializing in Node.js, PostgreSQL, and Kubernetes deployments.",
        matchedJdKeywords: ["Node.js", "Kubernetes"],
        rationale: "Aligns with cloud deployment requirements",
      },
      bulletSuggestions: [
        {
          bulletId: "exp_1_b1",
          proposedText: "Engineered scalable Node.js and PostgreSQL REST APIs.",
          matchedJdKeywords: ["Node.js", "PostgreSQL"],
          rationale: "Emphasizes core backend stack",
        },
        {
          bulletId: "exp_1_b2",
          proposedText: "Optimized PostgreSQL indexes and managed Kubernetes clusters.",
          matchedJdKeywords: ["PostgreSQL", "Kubernetes"],
          rationale: "Adds container orchestration",
        },
        {
          bulletId: "unknown_bullet",
          proposedText: "Invented bullet.",
          matchedJdKeywords: [],
          rationale: "Should be dropped",
        },
      ],
    });

    expect(result.missingKeywords).toEqual(["Kubernetes", "GraphQL"]);
    expect(result.extractedJdKeywords).toEqual(["Node.js", "PostgreSQL", "Kubernetes"]);
    expect(result.proposedDiff.summary).toBeNull();
    expect(result.proposedDiff.bullets).toEqual([
      {
        bulletId: "exp_1_b1",
        section: "experience",
        parentLabel: "Acme — Backend Engineer",
        originalText: "Built REST APIs in Node.js and PostgreSQL.",
        proposedText: "Engineered scalable Node.js and PostgreSQL REST APIs.",
        matchedJdKeywords: ["Node.js", "PostgreSQL"],
        rationale: "Emphasizes core backend stack",
      },
    ]);
  });
});

describe("applyTailorDiff", () => {
  it("applies accepted and edited items while leaving rejected and untouched bullets intact", () => {
    const patched = applyTailorDiff(
      cv,
      {
        summary: { originalText: cv.summary, proposedText: "Updated summary", matchedJdKeywords: [], rationale: "Clearer" },
        bullets: [
          {
            bulletId: "exp_1_b1",
            section: "experience",
            parentLabel: "Acme — Backend Engineer",
            originalText: "Built REST APIs in Node.js and PostgreSQL.",
            proposedText: "Designed Node.js and PostgreSQL REST APIs.",
            matchedJdKeywords: ["Node.js"],
            rationale: "Stronger verb",
          },
          {
            bulletId: "exp_1_b2",
            section: "experience",
            parentLabel: "Acme — Backend Engineer",
            originalText: "Reduced query latency by 35% with index tuning.",
            proposedText: "Cut query latency 35% via PostgreSQL tuning.",
            matchedJdKeywords: ["PostgreSQL"],
            rationale: "Shorter",
          },
        ],
      },
      {
        summary: { action: "REJECT" },
        bullets: [
          { bulletId: "exp_1_b1", action: "ACCEPT" },
          { bulletId: "exp_1_b2", action: "EDIT", editedText: "Slashed PostgreSQL latency by 35% through index optimization." },
        ],
      },
    );

    expect(patched.summary).toBe(cv.summary);
    expect(patched.experience[0]?.bullets).toEqual([
      { bulletId: "exp_1_b1", text: "Designed Node.js and PostgreSQL REST APIs." },
      { bulletId: "exp_1_b2", text: "Slashed PostgreSQL latency by 35% through index optimization." },
    ]);
    expect(patched.projects[0]?.bullets[0]?.text).toBe("Implemented job tracking workflows.");
  });
});
