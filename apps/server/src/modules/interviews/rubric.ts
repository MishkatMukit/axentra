import { z } from "zod";
import { skillSlug } from "../analytics/index.js";

export const InterviewEvaluationLlmSchema = z.object({
  technicalScore: z.number().int().min(0).max(100),
  problemSolvingScore: z.number().int().min(0).max(100),
  communicationScore: z.number().int().min(0).max(100),
  clarityScore: z.number().int().min(0).max(100),
  jdRelevanceScore: z.number().int().min(0).max(100),
  skillBreakdown: z
    .array(
      z.object({
        skillName: z.string().trim().min(1).max(60),
        score: z.number().int().min(0).max(100),
        note: z.string().trim().min(1).max(400),
      }),
    )
    .max(10),
  strengths: z.array(z.string().trim().min(1).max(300)).min(1).max(5),
  weaknesses: z.array(z.string().trim().min(1).max(300)).min(1).max(5),
  improvementPlanMd: z.string().trim().min(10).max(4000),
});

export type InterviewEvaluationLlmOutput = z.infer<typeof InterviewEvaluationLlmSchema>;

// Spec section 5.5 weighted rubric formula
export const computeOverallScore = (scores: {
  technicalScore: number;
  problemSolvingScore: number;
  communicationScore: number;
  jdRelevanceScore: number;
  clarityScore: number;
}): number => {
  const weighted =
    0.35 * scores.technicalScore +
    0.25 * scores.problemSolvingScore +
    0.15 * scores.communicationScore +
    0.15 * scores.jdRelevanceScore +
    0.1 * scores.clarityScore;
  return Math.round(weighted * 10) / 10;
};

export const normalizeEvaluation = (raw: InterviewEvaluationLlmOutput) => {
  const skillNames: string[] = [];
  const skillBreakdown = raw.skillBreakdown
    .map((s) => {
      const slug = skillSlug(s.skillName);
      if (!slug) return null;
      skillNames.push(s.skillName);
      return { skillSlug: slug, score: s.score, note: s.note };
    })
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return {
    technicalScore: raw.technicalScore,
    problemSolvingScore: raw.problemSolvingScore,
    communicationScore: raw.communicationScore,
    clarityScore: raw.clarityScore,
    jdRelevanceScore: raw.jdRelevanceScore,
    overallScore: computeOverallScore(raw),
    skillBreakdown,
    skillNames,
    strengths: raw.strengths,
    weaknesses: raw.weaknesses,
    improvementPlanMd: raw.improvementPlanMd,
  };
};
