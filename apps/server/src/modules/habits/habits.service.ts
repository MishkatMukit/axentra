import {
  type CheckIn,
  type CheckInResult,
  type CreateCheckInInput,
  CreateHabitSchema,
  type CreateHabitInput,
  type Habit,
  MATRIX_MAX_DAYS,
  type Matrix,
  type MatrixQuery,
  type Rollup,
  type TimeBlock,
  type Today,
  type UpdateHabitInput,
} from "@axentra/contracts";
import httpStatus from "http-status";
import { AppError } from "../../shared/errors.js";
import { publish } from "../../shared/event-bus.js";
import { profileFacade } from "../profile/index.js";
import { type CheckInRow, type HabitRow, habitsRepository, type RollupRow } from "./habits.repository.js";
import { DateTime } from "luxon";
import { isoWeekday, resolveLocalDate } from "./localDate.js";
import { computeMatrixRow, dateRange } from "./matrix.js";

const notFound = () => new AppError("Habit not found", httpStatus.NOT_FOUND);

export const toHabit = (row: HabitRow): Habit => ({
  id: row.id,
  name: row.name,
  category: row.category as Habit["category"],
  contributesToCareer: row.contributesToCareer,
  trackingMode: row.trackingMode,
  targetValue: row.targetValue,
  unitLabel: row.unitLabel,
  targetTimeBlocks: row.targetTimeBlocks as TimeBlock[],
  scheduledWeekdays: row.scheduledWeekdays,
  weeklyTargetDays: row.weeklyTargetDays,
  isArchived: row.isArchived,
  createdAt: row.createdAt.toISOString(),
});

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const toCheckIn = (row: CheckInRow): CheckIn => ({
  id: row.id,
  habitId: row.habitId,
  localDate: isoDate(row.localDate),
  occurredAt: row.occurredAt.toISOString(),
  valueDelta: row.valueDelta,
  timeBlock: row.timeBlock as TimeBlock | null,
  note: row.note,
});

export const toRollup = (row: RollupRow): Rollup => ({
  habitId: row.habitId,
  localDate: isoDate(row.localDate),
  achievedValue: row.achievedValue,
  targetValueSnapshot: row.targetValueSnapshot,
  completedTimeBlocks: row.completedTimeBlocks as TimeBlock[],
  completionRatio: row.completionRatio,
  status: row.status,
});

// The habit day "now" belongs to, from the user's timezone and cutoff (via the profile facade)
const localDateFor = async (userId: string, at: Date) => resolveLocalDate(at, await profileFacade.getSchedulePreferences(userId));

const create = async (userId: string, input: CreateHabitInput): Promise<Habit> => toHabit(await habitsRepository.create(userId, input));

const list = async (userId: string): Promise<Habit[]> => (await habitsRepository.listActive(userId)).map(toHabit);

const update = async (userId: string, id: string, patch: UpdateHabitInput): Promise<Habit> => {
  const current = await habitsRepository.findOwned(userId, id);
  if (!current) throw notFound();
  // Re-run the create rules on the merged habit so cross-field checks (blocks, weekly goal) still hold
  const { trackingMode: _mode, ...merged } = CreateHabitSchema.parse({ ...toHabit(current), ...patch });
  if (!(await habitsRepository.update(userId, id, merged))) throw notFound();
  return toHabit((await habitsRepository.findOwned(userId, id))!);
};

const archive = async (userId: string, id: string): Promise<void> => {
  if (!(await habitsRepository.archive(userId, id))) throw notFound();
};

const addCheckIn = async (userId: string, habitId: string, input: CreateCheckInInput, at = new Date()): Promise<CheckInResult> => {
  const habit = await habitsRepository.findOwned(userId, habitId);
  if (!habit) throw notFound();
  if (habit.trackingMode === "TIME_BLOCKS" && !input.timeBlock) {
    throw new AppError("timeBlock: A time block is required for this habit", httpStatus.BAD_REQUEST);
  }
  const { checkIn, rollup } = await habitsRepository.addCheckIn(habit, {
    localDate: await localDateFor(userId, at),
    // A binary habit is either done or not: each check-in counts once
    valueDelta: habit.trackingMode === "BINARY" || habit.trackingMode === "TIME_BLOCKS" ? 1 : input.valueDelta,
    timeBlock: input.timeBlock,
    note: input.note,
  });
  const result = { checkIn: toCheckIn(checkIn), rollup: toRollup(rollup) };
  await publish("habit.day_updated", { userId, habitId, localDate: result.rollup.localDate });
  return result;
};

const removeCheckIn = async (userId: string, habitId: string, checkInId: string): Promise<CheckInResult> => {
  const habit = await habitsRepository.findOwned(userId, habitId);
  if (!habit) throw notFound();
  const rollup = await habitsRepository.removeCheckIn(habit, checkInId);
  if (!rollup) throw new AppError("Check-in not found", httpStatus.NOT_FOUND);
  const result = { checkIn: null, rollup: toRollup(rollup) };
  await publish("habit.day_updated", { userId, habitId, localDate: result.rollup.localDate });
  return result;
};

const today = async (userId: string, at = new Date()): Promise<Today> => {
  const localDate = await localDateFor(userId, at);
  const [habits, { checkIns, rollups }] = await Promise.all([habitsRepository.listActive(userId), habitsRepository.dayActivity(userId, localDate)]);
  const weekday = isoWeekday(localDate);
  return {
    localDate,
    habits: habits.map((h) => {
      const rollup = rollups.find((r) => r.habitId === h.id);
      return {
        habit: toHabit(h),
        scheduledToday: h.scheduledWeekdays.includes(weekday),
        rollup: rollup ? toRollup(rollup) : null,
        checkIns: checkIns.filter((c) => c.habitId === h.id).map(toCheckIn),
      };
    }),
  };
};

const matrix = async (userId: string, query: MatrixQuery, at = new Date()): Promise<Matrix> => {
  const prefs = await profileFacade.getSchedulePreferences(userId);
  const today = resolveLocalDate(at, prefs);
  const to = query.to ?? today;
  const from = query.from ?? DateTime.fromISO(to, { zone: "utc" }).minus({ days: MATRIX_MAX_DAYS - 1 }).toISODate()!;
  if (dateRange(from, to).length > MATRIX_MAX_DAYS) {
    throw new AppError(`The matrix covers at most ${MATRIX_MAX_DAYS / 7} weeks`, httpStatus.BAD_REQUEST);
  }

  const [habits, rollups] = await Promise.all([habitsRepository.listActive(userId), habitsRepository.rollupsBetween(userId, from, to)]);
  const rollupDays = rollups.map((r) => ({ habitId: r.habitId, localDate: isoDate(r.localDate), status: r.status, completionRatio: r.completionRatio }));

  return {
    from,
    to,
    today,
    habits: habits.map((h) => ({
      habit: toHabit(h),
      ...computeMatrixRow(
        { id: h.id, scheduledWeekdays: h.scheduledWeekdays, weeklyTargetDays: h.weeklyTargetDays, createdDate: resolveLocalDate(h.createdAt, prefs) },
        rollupDays,
        from,
        to,
        today,
      ),
    })),
  };
};

export const habitsService = { create, list, update, archive, addCheckIn, removeCheckIn, localDateFor, today, matrix };
