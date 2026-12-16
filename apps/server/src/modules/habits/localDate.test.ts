import { describe, expect, it } from "vitest";
import { isoWeekday, resolveLocalDate } from "./localDate.js";

const dhaka = { timezone: "Asia/Dhaka", dayCutoffHour: 4 }; // UTC+6, no DST
const ny = { timezone: "America/New_York", dayCutoffHour: 4 };

describe("resolveLocalDate", () => {
  it("rolls 03:59 into the previous day and keeps 04:01 on the same day", () => {
    expect(resolveLocalDate(new Date("2026-12-15T21:59:00Z"), dhaka)).toBe("2026-12-15"); // 03:59 Dec 16 local
    expect(resolveLocalDate(new Date("2026-12-15T22:01:00Z"), dhaka)).toBe("2026-12-16"); // 04:01 Dec 16 local
  });

  it("counts a 01:30 check-in toward the previous day", () => {
    expect(resolveLocalDate(new Date("2026-12-15T19:30:00Z"), dhaka)).toBe("2026-12-15"); // 01:30 Dec 16 local
  });

  it("uses the user's zone, not UTC", () => {
    const at = new Date("2026-06-01T02:00:00Z");
    expect(resolveLocalDate(at, { timezone: "Asia/Tokyo", dayCutoffHour: 0 })).toBe("2026-06-01"); // 11:00
    expect(resolveLocalDate(at, { timezone: "America/Los_Angeles", dayCutoffHour: 0 })).toBe("2026-05-31"); // 19:00
    expect(resolveLocalDate(at, { timezone: "Asia/Kolkata", dayCutoffHour: 4 })).toBe("2026-06-01"); // 07:30, half-hour zone
  });

  it("handles a cutoff of 0 as plain midnight", () => {
    expect(resolveLocalDate(new Date("2026-12-15T18:00:00Z"), { ...dhaka, dayCutoffHour: 0 })).toBe("2026-12-16"); // 00:00 local
  });

  describe("DST boundaries (New York)", () => {
    it("spring forward: 04:30 EDT is today even though only 3.5 hours passed since midnight", () => {
      // 2026-03-08: clocks jump 02:00 -> 03:00
      expect(resolveLocalDate(new Date("2026-03-08T08:30:00Z"), ny)).toBe("2026-03-08"); // 04:30 EDT
      expect(resolveLocalDate(new Date("2026-03-08T07:59:00Z"), ny)).toBe("2026-03-07"); // 03:59 EDT
    });

    it("fall back: both 01:30s belong to the previous day; 04:00 starts the new one", () => {
      // 2026-11-01: clocks fall 02:00 -> 01:00
      expect(resolveLocalDate(new Date("2026-11-01T05:30:00Z"), ny)).toBe("2026-10-31"); // 01:30 EDT
      expect(resolveLocalDate(new Date("2026-11-01T06:30:00Z"), ny)).toBe("2026-10-31"); // 01:30 EST
      expect(resolveLocalDate(new Date("2026-11-01T09:00:00Z"), ny)).toBe("2026-11-01"); // 04:00 EST
    });
  });

  it("rejects an unknown zone", () => {
    expect(() => resolveLocalDate(new Date(), { timezone: "Mars/Olympus", dayCutoffHour: 4 })).toThrow();
  });
});

describe("isoWeekday", () => {
  it("returns 1 for Monday and 7 for Sunday", () => {
    expect(isoWeekday("2026-12-14")).toBe(1);
    expect(isoWeekday("2026-12-20")).toBe(7);
  });
});
