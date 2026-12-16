import type { CreateHabitInput } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";

const owned = (userId: string, id: string) => ({ id, userId, isArchived: false });

const create = (userId: string, data: CreateHabitInput) => prisma.habit.create({ data: { ...data, userId } });

const listActive = (userId: string) =>
  prisma.habit.findMany({ where: { userId, isArchived: false }, orderBy: { createdAt: "asc" } });

const findOwned = (userId: string, id: string) => prisma.habit.findFirst({ where: owned(userId, id) });

// Past days keep their frozen targetValueSnapshot, so an edit only affects days not yet rolled up
const update = async (userId: string, id: string, data: Omit<CreateHabitInput, "trackingMode">) => {
  const { count } = await prisma.habit.updateMany({ where: owned(userId, id), data });
  return count === 1;
};

const archive = async (userId: string, id: string) => {
  const { count } = await prisma.habit.updateMany({ where: owned(userId, id), data: { isArchived: true } });
  return count === 1;
};

export type HabitRow = Awaited<ReturnType<typeof create>>;

export const habitsRepository = { create, listActive, findOwned, update, archive };
