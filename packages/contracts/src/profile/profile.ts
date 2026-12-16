import { z } from "zod";

const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

// Empty string from a cleared form field means "remove it"
const optionalUrl = z.union([z.url({ protocol: /^https?$/ }).max(300), z.literal("").transform(() => null), z.null()]);
const optionalText = (max: number) =>
  z.union([z.string().trim().max(max), z.null()]).transform((v) => (v ? v : null));

export const ProfileSchema = z.object({
  fullName: z.string(),
  avatarUrl: z.string().nullable(),
  headline: z.string().nullable(),
  bio: z.string().nullable(),
  location: z.string().nullable(),
  targetRoles: z.array(z.string()),
  githubUrl: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
  portfolioUrl: z.string().nullable(),
  timezone: z.string(),
  dayCutoffHour: z.number().int(),
});

export const UpdateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, "Full name is required").max(100),
    headline: optionalText(120),
    bio: optionalText(2000),
    location: optionalText(100),
    targetRoles: z.array(z.string().trim().min(1).max(60)).max(10),
    githubUrl: optionalUrl,
    linkedinUrl: optionalUrl,
    portfolioUrl: optionalUrl,
    timezone: z.string().refine(isTimeZone, "Unknown time zone"),
    // Late-night rollover: check-ins before this hour count toward the previous day
    dayCutoffHour: z.number().int().min(0, "Cutoff must be between 0 and 12").max(12, "Cutoff must be between 0 and 12"),
  })
  .partial();

export const SchedulePreferencesSchema = ProfileSchema.pick({ timezone: true, dayCutoffHour: true });

export type Profile = z.infer<typeof ProfileSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type SchedulePreferences = z.infer<typeof SchedulePreferencesSchema>;
