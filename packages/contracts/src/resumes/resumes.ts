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

export type ResumeDownload = z.infer<typeof ResumeDownloadSchema>;
export type ResumeJson = z.infer<typeof ResumeJsonSchema>;
export type CreateResumeInput = z.infer<typeof CreateResumeSchema>;
export type CreateResumeVersionInput = z.infer<typeof CreateResumeVersionSchema>;
export type ResumeVersionSummary = z.infer<typeof ResumeVersionSummarySchema>;
export type ResumeDocument = z.infer<typeof ResumeDocumentSchema>;
export type ResumeDocumentDetail = z.infer<typeof ResumeDocumentDetailSchema>;
export type ResumeVersion = z.infer<typeof ResumeVersionSchema>;
