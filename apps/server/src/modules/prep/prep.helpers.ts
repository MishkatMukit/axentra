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
