import { describe, expect, it } from "vitest";
import { EWMA_ALPHA, nextEwma } from "./ewma.js";

describe("nextEwma", () => {
  it("sets M_1 = x_1 on the first sample", () => {
    expect(EWMA_ALPHA).toBe(0.35);
    expect(nextEwma(null, 0, 80)).toEqual({ ewmaScore: 80, sampleCount: 1 });
    expect(nextEwma(50, 0, 80)).toEqual({ ewmaScore: 80, sampleCount: 1 });
  });

  it("applies 0.35 * x_t + 0.65 * M_{t-1} on subsequent samples", () => {
    // 0.35 * 100 + 0.65 * 60 = 35 + 39 = 74
    expect(nextEwma(60, 1, 100)).toEqual({ ewmaScore: 74, sampleCount: 2 });
    // 0.35 * 40 + 0.65 * 74 = 14 + 48.1 = 62.1
    expect(nextEwma(74, 2, 40)).toEqual({ ewmaScore: 62.1, sampleCount: 3 });
  });
});
