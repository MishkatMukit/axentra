import type { UpdateProfileInput } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";

const findByUserId = (userId: string) => prisma.profile.findUnique({ where: { userId } });

const updateByUserId = (userId: string, data: UpdateProfileInput) =>
  prisma.profile.update({ where: { userId }, data });

const findSchedulePreferences = (userId: string) =>
  prisma.profile.findUnique({ where: { userId }, select: { timezone: true, dayCutoffHour: true } });

export const profileRepository = { findByUserId, updateByUserId, findSchedulePreferences };
