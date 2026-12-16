import { describe, expect, it } from "vitest";
import { UpdateProfileSchema } from "./profile.ts";

describe("UpdateProfileSchema", () => {
  it("accepts IANA zones and rejects unknown ones", () => {
    expect(UpdateProfileSchema.safeParse({ timezone: "America/New_York" }).success).toBe(true);
    expect(UpdateProfileSchema.safeParse({ timezone: "Mars/Olympus" }).success).toBe(false);
  });

  it("keeps the cutoff between 0 and 12", () => {
    expect(UpdateProfileSchema.safeParse({ dayCutoffHour: 0 }).success).toBe(true);
    expect(UpdateProfileSchema.safeParse({ dayCutoffHour: 13 }).success).toBe(false);
  });

  it("turns cleared optional fields into null", () => {
    expect(UpdateProfileSchema.parse({ githubUrl: "", headline: "  " })).toEqual({ githubUrl: null, headline: null });
  });

  it("rejects non-http links", () => {
    expect(UpdateProfileSchema.safeParse({ githubUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});
