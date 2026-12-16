import { prepRepository } from "./prep.repository.js";

// Public facade: analytics reads graded prep skill scores only through here
export const prepFacade = {
  async getGradedSkillScores(userId: string, sessionId: string) {
    const row = await prepRepository.findSessionDetail(userId, sessionId);
    if (!row || row.status !== "GRADED") return null;
    const scores = row.items
      .filter((item): item is typeof item & { skillTagSlug: string; score: number } => Boolean(item.skillTagSlug) && item.score !== null)
      .map((item) => ({ skillSlug: item.skillTagSlug, score: item.score }));
    return { assessedAt: row.completedAt ?? row.createdAt, scores };
  },
  async getRecentScores(userId: string, since: Date): Promise<number[]> {
    const rows = await prepRepository.findRecentScores(userId, since);
    return rows.flatMap((r) => (r.overallScore === null ? [] : [r.overallScore]));
  },
};
