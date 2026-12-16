import { describe, expect, it } from "vitest";
import { skillSlug } from "./skillSlug.js";

describe("skillSlug", () => {
  it("normalizes names and keeps symbol-only differences apart", () => {
    expect(skillSlug("Node.js")).toBe("node-js");
    expect(skillSlug("  node.JS ")).toBe("node-js");
    expect(skillSlug("C++")).toBe("c-plus-plus");
    expect(skillSlug("C#")).toBe("c-sharp");
    expect(skillSlug("C")).toBe("c");
    expect(skillSlug("CI/CD")).toBe("ci-cd");
  });
});
