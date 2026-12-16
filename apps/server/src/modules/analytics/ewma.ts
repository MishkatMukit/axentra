export const EWMA_ALPHA = 0.35;

/** Spec section 5.7: M_1 = x_1 on first sample; otherwise M_t = alpha * x_t + (1 - alpha) * M_{t-1}. */
export const nextEwma = (prevScore: number | null, sampleCount: number, sampleScore: number): { ewmaScore: number; sampleCount: number } => {
  const clamped = Math.max(0, Math.min(100, sampleScore));
  const raw = prevScore === null || sampleCount === 0 ? clamped : EWMA_ALPHA * clamped + (1 - EWMA_ALPHA) * prevScore;
  return {
    ewmaScore: Math.round(raw * 10) / 10,
    sampleCount: sampleCount + 1,
  };
};
