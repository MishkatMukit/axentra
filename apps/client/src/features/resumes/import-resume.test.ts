import { describe, expect, it } from "vitest";
import { parseImportedResume } from "./import-resume";

describe("parseImportedResume", () => {
  it("validates structured JSON resumes against ResumeJsonSchema", () => {
    const valid = JSON.stringify({
      basics: { fullName: "Ada Lovelace", email: "ada@example.com", phone: "", location: "London", links: [] },
      summary: "Mathematician and computing pioneer.",
      skills: [{ category: "Core", items: ["Algorithms"] }],
      experience: [],
      projects: [],
      education: [],
    });
    const out = parseImportedResume("ada-cv.json", valid);
    expect(out.title).toBe("Ada Lovelace");
    expect(out.structuredJson.basics.location).toBe("London");
  });

  it("extracts heading, email, and bullets from plain text or markdown resumes", () => {
    const md = `# Grace Hopper
grace@navy.mil
Rear Admiral and compiler pioneer.
- Built the first compiler toolchain
- Standardized COBOL semantics`;
    const out = parseImportedResume("grace.md", md);
    expect(out.title).toBe("grace");
    expect(out.structuredJson.basics.fullName).toBe("Grace Hopper");
    expect(out.structuredJson.basics.email).toBe("grace@navy.mil");
    expect(out.structuredJson.experience[0]?.bullets).toHaveLength(2);
  });

  it("rejects empty or invalid JSON files clearly", () => {
    expect(() => parseImportedResume("empty.txt", "   ")).toThrow("empty");
    expect(() => parseImportedResume("bad.json", "{nope")).toThrow("Invalid JSON");
  });
});
