import type { Profile, SchedulePreferences, UpdateProfileInput } from "@axentra/contracts";
import httpStatus from "http-status";
import { AppError } from "../../shared/errors.js";
import { profileRepository } from "./profile.repository.js";

type ProfileRow = NonNullable<Awaited<ReturnType<typeof profileRepository.findByUserId>>>;

const notFound = () => new AppError("Profile not found", httpStatus.NOT_FOUND);

const toProfile = (row: ProfileRow): Profile => ({
  fullName: row.fullName,
  avatarUrl: row.avatarUrl,
  headline: row.headline,
  bio: row.bio,
  location: row.location,
  targetRoles: row.targetRoles,
  githubUrl: row.githubUrl,
  linkedinUrl: row.linkedinUrl,
  portfolioUrl: row.portfolioUrl,
  timezone: row.timezone,
  dayCutoffHour: row.dayCutoffHour,
});

const getMe = async (userId: string): Promise<Profile> => {
  const row = await profileRepository.findByUserId(userId);
  if (!row) throw notFound();
  return toProfile(row);
};

// P2025 (no profile row) maps to 404 in the global error handler
const updateMe = async (userId: string, input: UpdateProfileInput): Promise<Profile> =>
  toProfile(await profileRepository.updateByUserId(userId, input));

const getSchedulePreferences = async (userId: string): Promise<SchedulePreferences> => {
  const prefs = await profileRepository.findSchedulePreferences(userId);
  if (!prefs) throw notFound();
  return prefs;
};

export const profileService = { getMe, updateMe, getSchedulePreferences };
