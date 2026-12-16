import { PrepQuestionTypeSchema } from "@axentra/contracts";
import { z } from "zod";
import { skillSlug } from "../analytics/index.js";

export const PrepGeneratedItemSchema = z
  .object({
    questionType: PrepQuestionTypeSchema,
    skillTag: z.string().trim().min(1).max(60),
    promptText: z.string().trim().min(10).max(2000),
    options: z.array(z.string().trim().min(1).max(300)).nullable(),
    referenceAnswer: z.string().trim().min(1).max(4000),
  })
  .superRefine((item, ctx) => {
    if (item.questionType !== "MCQ") return;
    if (!item.options || item.options.length < 2 || item.options.length > 6) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "MCQ items require 2 to 6 options" });
      return;
    }
    const matches = item.options.some((opt) => opt.toLowerCase() === item.referenceAnswer.toLowerCase());
    if (!matches) {
      ctx.addIssue({ code: "custom", path: ["referenceAnswer"], message: "MCQ referenceAnswer must match one of the options verbatim" });
    }
  });

export const PrepGeneratedSchema = z.object({
  title: z.string().trim().min(3).max(120),
  studyBriefMd: z.string().trim().min(20).max(8000),
  items: z.array(PrepGeneratedItemSchema).min(5).max(10),
});

export type PrepGeneratedOutput = z.infer<typeof PrepGeneratedSchema>;

export const normalizeGeneratedPrep = (raw: PrepGeneratedOutput) => {
  const skillNames: string[] = [];
  const items = raw.items.map((item, orderIndex) => {
    const slug = skillSlug(item.skillTag) || null;
    if (slug) skillNames.push(item.skillTag);
    const options = item.questionType === "MCQ" ? item.options : null;
    const referenceAnswer =
      item.questionType === "MCQ" && options
        ? (options.find((opt) => opt.toLowerCase() === item.referenceAnswer.toLowerCase()) ?? item.referenceAnswer)
        : item.referenceAnswer;
    return {
      orderIndex,
      questionType: item.questionType,
      skillTagSlug: slug,
      promptText: item.promptText,
      optionsJson: options,
      referenceAnswer,
    };
  });
  return { title: raw.title, studyBriefMd: raw.studyBriefMd, items, skillNames };
};

export const PrepGradedOpenSchema = z.object({
  evaluations: z.array(
    z.object({
      itemId: z.string(),
      score: z.number().int().min(0).max(100),
      aiFeedback: z.string().trim().min(1).max(2000),
    }),
  ),
});

export type PrepGradedOpenOutput = z.infer<typeof PrepGradedOpenSchema>;

export const gradeMcqItem = (userResponse: string | null, referenceAnswer: string): { score: number; aiFeedback: string } => {
  const answer = userResponse?.trim();
  if (!answer) return { score: 0, aiFeedback: `No answer selected. Correct answer: ${referenceAnswer}` };
  if (answer.toLowerCase() === referenceAnswer.trim().toLowerCase()) {
    return { score: 100, aiFeedback: "Correct." };
  }
  return { score: 0, aiFeedback: `Incorrect. Correct answer: ${referenceAnswer}` };
};

export const combineGrades = (
  items: { id: string; questionType: string; referenceAnswer: string; userResponse: string | null }[],
  openEvaluations: PrepGradedOpenOutput["evaluations"],
) => {
  const byId = new Map(openEvaluations.map((e) => [e.itemId, e]));
  const grades = items.map((item) => {
    if (item.questionType === "MCQ") {
      return { itemId: item.id, ...gradeMcqItem(item.userResponse, item.referenceAnswer) };
    }
    if (!item.userResponse?.trim()) {
      return { itemId: item.id, score: 0, aiFeedback: "No response submitted." };
    }
    const found = byId.get(item.id);
    if (!found) {
      return { itemId: item.id, score: 0, aiFeedback: "No grading feedback returned for this item." };
    }
    return { itemId: item.id, score: found.score, aiFeedback: found.aiFeedback };
  });

  const total = grades.reduce((acc, g) => acc + g.score, 0);
  const overallScore = grades.length > 0 ? Math.round((total / grades.length) * 10) / 10 : 0;
  return { grades, overallScore };
};
