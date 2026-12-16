import type { CreateHabitInput } from "@axentra/contracts";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { computeCompletion } from "./rollup.js";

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

const dateOnly = (d: string) => new Date(`${d}T00:00:00.000Z`);

type HabitForRollup = { id: string; userId: string; trackingMode: CreateHabitInput["trackingMode"]; targetValue: number; targetTimeBlocks: string[] };

// Recomputes (habitId, localDate) from that day's check-ins. targetValueSnapshot is set only when the
// day's rollup is first created, so later target edits never rewrite past days (spec section 5.6).
const recomputeDay = async (tx: Prisma.TransactionClient, habit: HabitForRollup, localDate: Date) => {
  const checkIns = await tx.habitCheckIn.findMany({ where: { habitId: habit.id, localDate }, select: { valueDelta: true, timeBlock: true } });
  const achievedValue = checkIns.reduce((sum, c) => sum + c.valueDelta, 0);
  const completedTimeBlocks = [...new Set(checkIns.flatMap((c) => (c.timeBlock ? [c.timeBlock] : [])))];

  const existing = await tx.habitDailyRollup.findUnique({ where: { habitId_localDate: { habitId: habit.id, localDate } } });
  const targetValueSnapshot = existing?.targetValueSnapshot ?? habit.targetValue;
  const completion = computeCompletion({ trackingMode: habit.trackingMode, achievedValue, targetValueSnapshot, completedTimeBlocks, targetTimeBlocks: habit.targetTimeBlocks });
  const values = { achievedValue, completedTimeBlocks, ...completion };

  return tx.habitDailyRollup.upsert({
    where: { habitId_localDate: { habitId: habit.id, localDate } },
    create: { habitId: habit.id, userId: habit.userId, localDate, targetValueSnapshot, ...values },
    update: values,
  });
};

// Serializes writes per habit so two concurrent check-ins can't both sum before seeing each other
const lockHabit = (tx: Prisma.TransactionClient, habitId: string) =>
  tx.$queryRaw`SELECT id FROM habits."Habit" WHERE id = ${habitId} FOR UPDATE`;

const addCheckIn = (
  habit: HabitForRollup,
  data: { localDate: string; valueDelta: number; timeBlock?: string; note?: string },
) =>
  prisma.$transaction(async (tx) => {
    await lockHabit(tx, habit.id);
    const localDate = dateOnly(data.localDate);
    const checkIn = await tx.habitCheckIn.create({
      data: { habitId: habit.id, userId: habit.userId, localDate, valueDelta: data.valueDelta, timeBlock: data.timeBlock, note: data.note },
    });
    return { checkIn, rollup: await recomputeDay(tx, habit, localDate) };
  });

// Returns null when the check-in does not exist for this habit and user
const removeCheckIn = (habit: HabitForRollup, checkInId: string) =>
  prisma.$transaction(async (tx) => {
    await lockHabit(tx, habit.id);
    const checkIn = await tx.habitCheckIn.findFirst({ where: { id: checkInId, habitId: habit.id, userId: habit.userId } });
    if (!checkIn) return null;
    await tx.habitCheckIn.delete({ where: { id: checkIn.id } });
    return recomputeDay(tx, habit, checkIn.localDate);
  });

export type HabitRow = Awaited<ReturnType<typeof create>>;

// Everything the Today view needs for one habit day, in two queries
const dayActivity = async (userId: string, localDate: string) => {
  const date = dateOnly(localDate);
  const [checkIns, rollups] = await prisma.$transaction([
    prisma.habitCheckIn.findMany({ where: { userId, localDate: date }, orderBy: { occurredAt: "asc" } }),
    prisma.habitDailyRollup.findMany({ where: { userId, localDate: date } }),
  ]);
  return { checkIns, rollups };
};

// The matrix reads rollups only: one indexed range query (userId, localDate) for every habit
const rollupsBetween = (userId: string, from: string, to: string) =>
  prisma.habitDailyRollup.findMany({ where: { userId, localDate: { gte: dateOnly(from), lte: dateOnly(to) } } });

export type CheckInRow = Awaited<ReturnType<typeof addCheckIn>>["checkIn"];
export type RollupRow = Awaited<ReturnType<typeof addCheckIn>>["rollup"];

export const habitsRepository = { create, listActive, findOwned, update, archive, addCheckIn, removeCheckIn, dayActivity, rollupsBetween };
