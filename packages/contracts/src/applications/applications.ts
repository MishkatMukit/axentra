import { z } from "zod";
import { DateStringSchema, PaginationQuerySchema } from "../common/pagination.ts";

export const JOB_STATUSES = [
  "SAVED",
  "APPLIED",
  "SCREENING",
  "OA_ASSIGNMENT",
  "TECHNICAL_INTERVIEW",
  "FINAL_INTERVIEW",
  "OFFER",
  "REJECTED",
  "WITHDRAWN",
  "GHOSTED",
] as const;
export const JOB_TYPES = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT", "FREELANCE"] as const;
export const WORK_MODES = ["REMOTE", "HYBRID", "ONSITE"] as const;

export const JobStatusSchema = z.enum(JOB_STATUSES);
export const JobTypeSchema = z.enum(JOB_TYPES);
export const WorkModeSchema = z.enum(WORK_MODES);

// Spec section 8: JDs are capped at 15,000 characters
export const JD_MAX_CHARS = 15_000;

const optionalText = (max: number) =>
  z.union([z.string().trim().max(max), z.null()]).transform((v) => (v ? v : null));

export const CreateApplicationSchema = z.object({
  companyName: z.string().trim().min(1, "Company is required").max(120),
  position: z.string().trim().min(1, "Position is required").max(160),
  appliedDate: DateStringSchema,
  status: JobStatusSchema.default("APPLIED"),
  jobType: JobTypeSchema,
  workMode: WorkModeSchema.default("ONSITE"),
  location: z.string().trim().min(1, "Location is required").max(120),
  jobUrl: z.union([z.url({ protocol: /^https?$/ }).max(500), z.literal("").transform(() => null), z.null()]).optional(),
  salaryRange: optionalText(80).optional(),
  jobDescriptionRaw: optionalText(JD_MAX_CHARS).optional(),
  notes: optionalText(5000).optional(),
});

// Status changes go through PATCH /applications/:id/status so history stays complete
export const UpdateApplicationSchema = CreateApplicationSchema.omit({ status: true }).partial();

export const UpdateStatusSchema = z.object({
  status: JobStatusSchema,
  note: z.string().trim().max(500).optional(),
});

export const ListApplicationsQuerySchema = PaginationQuerySchema.extend({
  status: JobStatusSchema.optional(),
  jobType: JobTypeSchema.optional(),
  workMode: WorkModeSchema.optional(),
  q: z.string().trim().max(100).optional(),
});

export const StatusHistoryEntrySchema = z.object({
  id: z.string(),
  fromStatus: JobStatusSchema.nullable(),
  toStatus: JobStatusSchema,
  note: z.string().nullable(),
  changedAt: z.string(),
});

export const ParsedJdSchema = z.object({
  roleLevel: z.string(),
  requiredSkills: z.array(z.string()),
  niceToHaveSkills: z.array(z.string()),
  coreResponsibilities: z.array(z.string()),
  domainKeywords: z.array(z.string()),
});

export const ApplicationSchema = z.object({
  id: z.string(),
  companyName: z.string(),
  position: z.string(),
  appliedDate: DateStringSchema,
  status: JobStatusSchema,
  jobType: JobTypeSchema,
  workMode: WorkModeSchema,
  location: z.string(),
  jobUrl: z.string().nullable(),
  salaryRange: z.string().nullable(),
  notes: z.string().nullable(),
  resumeVersionId: z.string().nullable(),
  hasJobDescription: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ApplicationDetailSchema = ApplicationSchema.extend({
  jobDescriptionRaw: z.string().nullable(),
  parsedJd: ParsedJdSchema.nullable(),
  statusHistory: z.array(StatusHistoryEntrySchema),
});

export type JobStatus = z.infer<typeof JobStatusSchema>;
export type JobType = z.infer<typeof JobTypeSchema>;
export type WorkMode = z.infer<typeof WorkModeSchema>;
export type CreateApplicationInput = z.infer<typeof CreateApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof UpdateApplicationSchema>;
export type UpdateStatusInput = z.infer<typeof UpdateStatusSchema>;
export type ListApplicationsQuery = z.infer<typeof ListApplicationsQuerySchema>;
export type ParsedJd = z.infer<typeof ParsedJdSchema>;
export type Application = z.infer<typeof ApplicationSchema>;
export type ApplicationDetail = z.infer<typeof ApplicationDetailSchema>;

export const FunnelSchema = z.object({
  total: z.number(),
  stageCounts: z.record(JobStatusSchema, z.number()),
  // Share (0-1) of applications that reached the first stage and went on to reach the second; null when none reached the first
  conversion: z.object({
    appliedToScreening: z.number().nullable(),
    screeningToTechnical: z.number().nullable(),
    technicalToOffer: z.number().nullable(),
  }),
  // Median days spent in a status before leaving it (completed stays only)
  medianDaysInStage: z.partialRecord(JobStatusSchema, z.number()),
  ghosted: z.number(),
});

export type Funnel = z.infer<typeof FunnelSchema>;
