import { z } from "zod";

export const RESUME_KINDS = ["MASTER", "TAILORED"] as const;

const text = (max: number) => z.string().trim().max(max);
const required = (max: number, label: string) => text(max).min(1, `${label} is required`);
// Ids are minted by the client and never change, so LLM diffs can target exact lines (spec section 5.3)
const StableId = z.string().regex(/^[\w-]{1,64}$/, "Invalid id");
const YearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

export const ResumeBulletSchema = z.object({ bulletId: StableId, text: required(500, "Bullet text") });

export const ResumeJsonSchema = z
  .object({
    basics: z.object({
      fullName: required(120, "Full name"),
      email: z.union([z.email("Enter a valid email"), z.literal("")]),
      phone: text(40),
      location: text(120),
      links: z.array(z.object({ label: required(40, "Link label"), url: z.url("Enter a full URL") })).max(6),
    }),
    summary: text(1500),
    skills: z.array(z.object({ category: required(60, "Skill category"), items: z.array(required(60, "Skill")).min(1).max(40) })).max(15),
    experience: z
      .array(
        z.object({
          id: StableId,
          company: required(120, "Company"),
          role: required(120, "Role"),
          startDate: YearMonth,
          endDate: z.union([YearMonth, z.literal("Present")]),
          bullets: z.array(ResumeBulletSchema).max(12),
        }),
      )
      .max(20),
    projects: z
      .array(
        z.object({
          id: StableId,
          name: required(120, "Project name"),
          techStack: z.array(required(60, "Technology")).max(20),
          bullets: z.array(ResumeBulletSchema).max(8),
        }),
      )
      .max(15),
    education: z
      .array(z.object({ institution: required(160, "Institution"), degree: required(160, "Degree"), graduationDate: text(20) }))
      .max(8),
  })
  .superRefine((cv, ctx) => {
    const ids = [
      ...cv.experience.flatMap((e) => [e.id, ...e.bullets.map((b) => b.bulletId)]),
      ...cv.projects.flatMap((p) => [p.id, ...p.bullets.map((b) => b.bulletId)]),
    ];
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) ctx.addIssue({ code: "custom", message: `Duplicate id "${dup}"` });
  });

export const CreateResumeSchema = z.object({ title: required(80, "Title") });
export const CreateResumeVersionSchema = z.object({ structuredJson: ResumeJsonSchema });

export const ResumeVersionSummarySchema = z.object({ id: z.string(), versionNumber: z.number().int(), createdAt: z.string() });

export const ResumeDocumentSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.enum(RESUME_KINDS),
  parentDocId: z.string().nullable(),
  latestVersion: ResumeVersionSummarySchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ResumeDocumentDetailSchema = ResumeDocumentSchema.extend({ versions: z.array(ResumeVersionSummarySchema) });

export const ResumeVersionSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  versionNumber: z.number().int(),
  structuredJson: ResumeJsonSchema,
  pdfReady: z.boolean(),
  createdAt: z.string(),
});

export const ResumeDownloadSchema = z.object({ url: z.url(), expiresAt: z.string() });

export const TAILOR_STATUSES = ["PENDING", "COMPLETED", "FAILED"] as const;
export const TailorStatusSchema = z.enum(TAILOR_STATUSES);

export const CreateTailorRunSchema = z.object({
  jobApplicationId: z.string().trim().min(1, "Application is required"),
});

export const TailorSummaryDiffSchema = z.object({
  originalText: z.string(),
  proposedText: z.string().trim().min(1).max(1500),
  matchedJdKeywords: z.array(z.string()),
  rationale: z.string(),
});

export const TailorBulletDiffSchema = z.object({
  bulletId: StableId,
  section: z.enum(["experience", "projects"]),
  parentLabel: z.string(),
  originalText: z.string(),
  proposedText: required(500, "Proposed bullet"),
  matchedJdKeywords: z.array(z.string()),
  rationale: z.string(),
});

export const ProposedTailorDiffSchema = z.object({
  summary: TailorSummaryDiffSchema.nullable(),
  bullets: z.array(TailorBulletDiffSchema),
});

export const ResumeTailorRunSchema = z.object({
  id: z.string(),
  sourceVersionId: z.string(),
  jobApplicationId: z.string(),
  status: TailorStatusSchema,
  extractedJdKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  proposedDiff: ProposedTailorDiffSchema.nullable(),
  estimatedAtsBefore: z.number().int().nullable(),
  estimatedAtsAfter: z.number().int().nullable(),
  resultingVersionId: z.string().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
});

export const ListTailorRunsQuerySchema = z.object({
  versionId: z.string().trim().min(1).optional(),
  jobApplicationId: z.string().trim().min(1).optional(),
});

const editDecision = <T extends z.ZodType<string>>(textSchema: T) =>
  z
    .object({
      action: z.enum(["ACCEPT", "EDIT", "REJECT"]),
      editedText: textSchema.optional(),
    })
    .superRefine((v, ctx) => {
      if (v.action === "EDIT" && !v.editedText) {
        ctx.addIssue({ code: "custom", path: ["editedText"], message: "Edited text is required" });
      }
    });

export const ApprovedSummaryDecisionSchema = editDecision(z.string().trim().min(1, "Summary text is required").max(1500));

export const ApprovedBulletDecisionSchema = z
  .object({
    bulletId: StableId,
    action: z.enum(["ACCEPT", "EDIT", "REJECT"]),
    editedText: z.string().trim().max(500).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.action === "EDIT" && !v.editedText) {
      ctx.addIssue({ code: "custom", path: ["editedText"], message: "Edited bullet text is required" });
    }
  });

export const ApproveTailorRunSchema = z.object({
  title: required(80, "Title").optional(),
  summary: ApprovedSummaryDecisionSchema.optional(),
  bullets: z.array(ApprovedBulletDecisionSchema),
});

export const ApproveTailorResultSchema = z.object({
  run: ResumeTailorRunSchema,
  version: ResumeVersionSchema,
});

export type ResumeDownload = z.infer<typeof ResumeDownloadSchema>;
export type ResumeJson = z.infer<typeof ResumeJsonSchema>;
export type CreateResumeInput = z.infer<typeof CreateResumeSchema>;
export type CreateResumeVersionInput = z.infer<typeof CreateResumeVersionSchema>;
export type ResumeVersionSummary = z.infer<typeof ResumeVersionSummarySchema>;
export type ResumeDocument = z.infer<typeof ResumeDocumentSchema>;
export type ResumeDocumentDetail = z.infer<typeof ResumeDocumentDetailSchema>;
export type ResumeVersion = z.infer<typeof ResumeVersionSchema>;
export type TailorStatus = z.infer<typeof TailorStatusSchema>;
export type CreateTailorRunInput = z.infer<typeof CreateTailorRunSchema>;
export type TailorSummaryDiff = z.infer<typeof TailorSummaryDiffSchema>;
export type TailorBulletDiff = z.infer<typeof TailorBulletDiffSchema>;
export type ProposedTailorDiff = z.infer<typeof ProposedTailorDiffSchema>;
export type ResumeTailorRun = z.infer<typeof ResumeTailorRunSchema>;
export type ListTailorRunsQuery = z.infer<typeof ListTailorRunsQuerySchema>;
export type ApprovedBulletDecision = z.infer<typeof ApprovedBulletDecisionSchema>;
export type ApprovedSummaryDecision = z.infer<typeof ApprovedSummaryDecisionSchema>;
export type ApproveTailorRunInput = z.infer<typeof ApproveTailorRunSchema>;
export type ApproveTailorResult = z.infer<typeof ApproveTailorResultSchema>;
