import type { InterviewSkillBreakdown } from "@axentra/contracts";
import { interviewsRepository } from "./interviews.repository.js";

// Public facade: analytics reads evaluated interview skill scores only through here
export const interviewsFacade = {
  async getEvaluatedSkillScores(userId: string, interviewId: string) {
    const row = await interviewsRepository.findDetail(userId, interviewId);
    if (!row || row.state !== "EVALUATED" || !row.evaluation) return null;
    const breakdown = (row.evaluation.skillBreakdownJson as InterviewSkillBreakdown[]) ?? [];
    return {
      assessedAt: row.evaluation.createdAt,
      scores: breakdown.map((s) => ({ skillSlug: s.skillSlug, score: s.score })),
    };
  },
  async getRecentScores(userId: string, since: Date): Promise<number[]> {
    const rows = await interviewsRepository.findRecentScores(userId, since);
    return rows.map((r) => r.overallScore);
  },
};
